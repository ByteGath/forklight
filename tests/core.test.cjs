'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('../extension/core.js');
const inbox = require('../extension/inbox.js');

test('Inbox search accepts exact PR references and author handles without substring collisions', () => {
  const items = [
    { repo: 'alice/kit', number: '1', author: 'River', title: 'Add dark mode', review: 'Approved' },
    { repo: 'bob/kit', number: '1', author: 'river-dev', title: 'Use a dark theme' },
    { repo: 'alice/kit', number: '123', author: 'alice', title: 'Compare with #1 by @river' },
  ];
  const search = (q) => items.filter(inbox.matchQuery(q));
  assert.deepEqual(search('#1'), items.slice(0, 2));
  assert.deepEqual(search('  ALICE/kit#1  '), [items[0]]);
  assert.deepEqual(search('@RiVeR'), [items[0]]);
  assert.deepEqual(search('kit #1 @river-dev'), [items[1]]);
  assert.deepEqual(search('dark approved'), [items[0]]);
  assert.deepEqual(search('https://github.com/Alice/kit/pull/123?tab=review#comment'), [items[2]]);
  assert.deepEqual(search('https://example.org/alice/kit/pull/123'), []);
  assert.deepEqual(search(''), items);
});

test('Inbox search accepts PR tabs without treating their links as titles', () => {
  const item = { repo: 'river/atlas', number: '12', title: 'Restore the zoom level' };
  const base = 'https://github.com/River/Atlas/pull/12';
  for (const path of ['/files#diff-aaa', '/changes/', '/checks?check_run_id=2', '/commits',
    '/commits/abcdef0', '/files/' + 'd'.repeat(40), '/changes/abcdef0?view=split']) {
    assert.ok(inbox.matchQuery(base + path + ' zoom')(item), path);
    assert.equal(inbox.pullRef(base + path), null);
    assert.equal(inbox.matchQuery(base + path)({ ...item, number: '123' }), false);
  }
  for (const invalid of [base + '/files/unknown', base + '/settings', base + '/checks/fake',
    '//github.com/river/atlas/pull/12/files', 'https://github.com.example.org/river/atlas/pull/12/files']) {
    assert.equal(inbox.matchQuery(invalid)(item), false);
  }
});

test('Inbox sorting leaves ties in place, keeps unknown data last and never mutates the source', () => {
  const cards = [
    { repo: 'org/maps', comments: '1', timestamp: 300 },
    { repo: 'org/audio', comments: '', timestamp: NaN },
    { repo: 'org/maps', comments: '10', timestamp: 100 },
    { repo: 'org/maps', comments: '0', timestamp: 300 },
  ];
  const before = cards.slice();
  for (const [mode, positions] of [
    ['comments', [2, 0, 3, 1]],
    ['newest', [0, 3, 2, 1]],
    ['oldest', [2, 0, 3, 1]],
    ['repo', [1, 0, 2, 3]],
    ['github', [0, 1, 2, 3]],
  ]) {
    assert.deepEqual(inbox.orderCards(cards, mode), positions.map((i) => before[i]));
    assert.deepEqual(cards, before);
  }
});

test('Inbox recognizes GitHub groups and keeps drafts out of ready', () => {
  for (const [title, kind, count] of [
    ['Needs your review 3', 'action', 3],
    ['Needs your teams’ review0', 'action', 0],
    ['Collapse Needs action (1)', 'action', 1],
    ['Your drafts', 'draft', null],
    ['Waiting for review or checks 5', 'waiting', 5],
    ['Ready to merge 2', 'ready', 2],
  ]) {
    const label = inbox.sectionInfo(title);
    assert.equal(label.kind, kind);
    assert.equal(label.count, count);
  }
  assert.equal(inbox.sectionInfo('Ready to merge all branches'), null);
  assert.equal(inbox.sectionInfo('Unrecognized section'), null);
});

test('Inbox links stay on canonical GitHub pull request pages', () => {
  const expected = 'https://github.com/river/atlas/pull/12';
  assert.equal(inbox.pullRef('/river/atlas/pull/12?tab=files').href, expected);
  assert.equal(inbox.pullRef(expected + '/').href, expected);
  assert.equal(inbox.pullRef(expected + '#discussion_r1').fragment, '#discussion_r1');
  for (const bad of [
    'https://example.org/river/atlas/pull/12',
    '//github.com/river/atlas/pull/12',
    '/river/atlas/issues/12',
    '/river/atlas/pull/12/files',
    '/river/atlas/pull/0',
    'javascript:void(0)',
    '/river/bad%2Fname/pull/12',
  ]) assert.equal(inbox.pullRef(bad), null);
});

test('upstream links only point to the expected public GitHub origin and author', () => {
  const url = new URL(core.contributions('octokit/rest.js', 'octocat'));
  assert.equal(url.origin, 'https://github.com');
  assert.equal(url.pathname, '/octokit/rest.js/pulls');
  assert.equal(url.searchParams.get('q'), 'is:pr author:octocat');
  for (const invalid of ['//evil.com/repo', 'a/b/../settings', 'owner/name#x', 'https://example.com/a/b']) {
    assert.throws(() => core.contributions(invalid, 'octocat'));
  }
  assert.throws(() => core.contributions('octokit/rest.js', 'octocat is:closed'));
});

test('exposes API on globalThis and module.exports', () => {
  assert.equal(globalThis.Forklight, core);
  assert.equal(typeof core.login, 'function');
  assert.equal(typeof core.slug, 'function');
  assert.equal(typeof core.safePage, 'function');
  assert.equal(typeof core.parsePrefs, 'function');
  assert.equal(typeof core.pinKey, 'function');
  assert.equal(typeof core.parsePins, 'function');
  assert.equal(typeof core.pullsUrl, 'function');
});

test('login accepts valid GitHub handles and rejects invalid values', () => {
  assert.equal(core.login('octocat'), 'octocat');
  assert.equal(core.login('a'), 'a');
  assert.equal(core.login('Org_1-test'), 'Org_1-test');
  assert.equal(core.login('guest'), 'guest');
  assert.equal(core.login('a'.repeat(100)), 'a'.repeat(100));

  for (const bad of ['', '-lead', '_lead', 'has space', 'a/b', 'a.b', 'a'.repeat(101), null, undefined, 42]) {
    assert.equal(core.login(bad), '', `expected empty string for ${String(bad)}`);
  }
});

test('slug accepts valid owner/repo slugs and rejects invalid values', () => {
  assert.equal(core.slug('octocat/Hello-World'), 'octocat/Hello-World');
  assert.equal(core.slug('org_1/repo.js'), 'org_1/repo.js');
  assert.equal(core.slug('org/.github'), 'org/.github');
  assert.equal(core.slug('o/' + 'r'.repeat(100)), 'o/' + 'r'.repeat(100));

  const bad = [
    '',
    'octocat',
    'octocat/repo/extra',
    '/repo',
    'octocat/',
    'octocat/.',
    'octocat/..',
    '-bad/repo',
    'octocat/bad name',
    'o/' + 'r'.repeat(101),
    null,
    undefined,
    42,
  ];
  for (const value of bad) {
    assert.equal(core.slug(value), '', `expected empty string for ${String(value)}`);
  }
});

test('safePage allows standard GitHub pages and blocks protected paths and other origins', () => {
  const allowed = [
    'https://github.com/',
    'https://github.com/octocat',
    'https://github.com/octocat/Hello-World',
    'https://github.com/pulls',
    'https://github.com/octocat/settings-helper',
    'https://github.com/session-helper/example',
  ];
  for (const url of allowed) {
    assert.equal(core.safePage(new URL(url)), true, `expected safe: ${url}`);
  }

  const blocked = [
    'http://github.com/octocat',
    'https://gist.github.com/octocat',
    'https://evil.example/octocat',
    'https://github.com/login',
    'https://github.com/login/device',
    'https://github.com/session',
    'https://github.com/session?return_to=%2F',
    'https://github.com/session/check',
    'https://github.com/sessions/two-factor',
    'https://github.com/settings',
    'https://github.com/settings/profile',
    'https://github.com/SETTINGS/tokens',
    'https://github.com/account/billing',
    'https://github.com/signup',
    'https://github.com/password_reset',
    'https://github.com/auth/callback',
    'https://github.com/logout',
    'https://github.com/octocat/Hello-World/settings',
    'https://github.com/octocat/Hello-World/settings/actions',
    'https://github.com/apps/my-app/installations',
    'https://github.com/apps/my-app/installations/123',
  ];
  for (const url of blocked) {
    assert.equal(core.safePage(new URL(url)), false, `expected blocked: ${url}`);
  }
});

test('parsePrefs validates types, enums, and own accent keys without mutating defaults', () => {
  const baseline = core.parsePrefs({});
  assert.deepEqual(baseline, core.defaults);
  assert.notEqual(baseline, core.defaults);
  assert.equal(baseline.inboxCompact, false);
  assert.equal(core.parsePrefs({ inboxCompact: true }).inboxCompact, true);
  assert.ok(core.preferenceKeys.includes('inboxCompact'));

  assert.deepEqual(
    core.parsePrefs({
      enabled: false,
      navigation: false,
      originalsFirst: true,
      skin: 'oled',
      accent: 'iris',
      unknownKey: 'ignored',
    }),
    {
      ...core.defaults,
      enabled: false,
      navigation: false,
      startView: 'original',
      skin: 'oled',
      accent: 'iris',
    }
  );

  assert.deepEqual(
    core.parsePrefs({
      enabled: 'false',
      pulls: 0,
      inboxCompact: 'true',
      skin: 'neon',
      accent: 'toString',
    }),
    core.defaults
  );
  assert.deepEqual(core.parsePrefs({ accent: 'constructor' }), core.defaults);
  assert.equal(core.parsePrefs({ startView: 'pinned' }).startView, 'all');
  assert.equal(core.parsePrefs({ startView: 'constructor' }).startView, 'all');
  for (const startView of ['all', 'public', 'private', 'fork', 'original']) {
    assert.equal(core.parsePrefs({ originalsFirst: true, startView }).startView, startView);
  }
});

test('pinKey and parsePins isolate accounts, normalize case, sort, and ignore invalid entries', () => {
  assert.equal(core.pinKey('OctoCat', 'OctoCat/Hello-World'), core.pinKey('octocat', 'octocat/hello-world'));
  assert.throws(() => core.pinKey('octocat', 'not-a-slug'));
  assert.throws(() => core.pinKey('octocat', 'octocat/..'));

  const aliceA = core.pinKey('alice', 'octocat/alpha');
  const aliceB = core.pinKey('alice', 'octocat/Beta');
  const bobA = core.pinKey('bob', 'octocat/gamma');
  const raw = {
    [aliceB]: 'octocat/Beta',
    [aliceA]: 'octocat/alpha',
    [bobA]: 'octocat/gamma',
    [core.pinKey('alice', 'octocat/wrong')]: 'octocat/other',
    [core.pinKey('alice', 'octocat/invalid')]: 'invalid',
    unrelated: 'octocat/noise',
  };

  assert.deepEqual(core.parsePins(raw, 'Alice'), ['octocat/alpha', 'octocat/Beta']);
  assert.deepEqual(core.parsePins(raw, 'bob'), ['octocat/gamma']);
  assert.deepEqual(core.parsePins(raw, 'charlie'), []);
});

test('signed-out pin namespace does not collide with the real account guest', () => {
  const signedOutKey = core.pinKey('', 'octocat/Hello-World');
  const guestKey = core.pinKey('guest', 'octocat/Hello-World');
  assert.notEqual(signedOutKey, guestKey);
  assert.notEqual(core.pinKey(undefined, 'octocat/Hello-World'), core.pinKey('Guest', 'octocat/Hello-World'));

  const raw = {
    [core.pinKey('', 'octocat/signed-out-repo')]: 'octocat/signed-out-repo',
    [core.pinKey('guest', 'octocat/guest-repo')]: 'octocat/guest-repo',
  };
  assert.deepEqual(core.parsePins(raw, ''), ['octocat/signed-out-repo']);
  assert.deepEqual(core.parsePins(raw, 'guest'), ['octocat/guest-repo']);
});

test('pullsUrl builds global and repo-scoped filter URLs and rejects invalid inputs', () => {
  for (const [id, , , queryPart] of core.filters) {
    const globalUrl = new URL(core.pullsUrl(id));
    assert.equal(globalUrl.origin, core.host);
    assert.equal(globalUrl.pathname, '/pulls');
    assert.equal(globalUrl.searchParams.get('q'), `is:pr author:@me ${queryPart}`);

    const repoUrl = new URL(core.pullsUrl(id, 'octocat/Hello-World'));
    assert.equal(repoUrl.origin, core.host);
    assert.equal(repoUrl.pathname, '/octocat/Hello-World/pulls');
    assert.equal(repoUrl.searchParams.get('q'), `is:pr ${queryPart}`);
  }

  assert.throws(() => core.pullsUrl('missing'));
  assert.throws(() => core.pullsUrl('open', 'invalid-repo'));
});

test('inbox layout stays local during writes and ignores superseded saves', async () => {
  const writes = [];
  const prefs = { inboxCards: true, inboxCompact: false };
  let loads = 0;
  const choices = inbox.layoutChoices(
    (patch) => new Promise((resolve) => writes.push({ patch, resolve })),
    () => loads++
  );
  const first = choices.save('inboxCompact', true);
  assert.equal(choices.get('inboxCompact', prefs), true);
  const latest = choices.save('inboxCompact', false);
  const view = choices.save('inboxCards', false);
  assert.deepEqual(writes.map((w) => w.patch), [{ inboxCompact: true }, { inboxCompact: false }, { inboxCards: false }]);
  choices.changed({ inboxCompact: { newValue: true } });
  writes[0].resolve();
  await first;
  assert.equal(choices.get('inboxCompact', { inboxCompact: true }), false);
  assert.equal(choices.get('inboxCards', prefs), false);
  assert.equal(loads, 0);
  writes[1].resolve();
  writes[2].resolve();
  await Promise.all([latest, view]);
  assert.equal(loads, 2);
  assert.equal(choices.get('inboxCompact', { inboxCompact: true }), true);
});

test('a failed Inbox save lasts for this page until that preference changes', async (t) => {
  const warn = t.mock.method(console, 'warn', () => {});
  const prefs = { inboxCards: true, inboxCompact: false };
  const choices = inbox.layoutChoices(() => Promise.reject(new Error('quota')), assert.fail);
  await choices.save('inboxCards', false);
  choices.changed({ skin: { newValue: 'oled' } });
  assert.equal(choices.get('inboxCards', prefs), false);
  assert.equal(warn.mock.callCount(), 1);
  choices.changed({ inboxCards: {} });
  assert.equal(choices.get('inboxCards', prefs), true);
  await choices.save('inboxCompact', true);
  choices.reset();
  assert.equal(choices.get('inboxCompact', prefs), false);
});
