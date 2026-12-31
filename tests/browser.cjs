'use strict';

// Playwright intercepts every page request. These tests never log in to GitHub.
const { chromium } = require('playwright');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

const here = 'https://github.com';
const profile = here + '/river?tab=repositories';
const extension = process.env.FORKLIGHT_DIR || path.resolve(__dirname, '../extension');
const source =
  '<li class="public source" itemprop="owns"><h3><a href="/river/cinema" itemprop="name codeRepository">cinema</a></h3>' +
  '<p itemprop="description">See the fork at <a href="/other/movie">other/movie</a></p>' +
  '<span itemprop="programmingLanguage">Python</span><button id="star">Star</button></li>';
const fork =
  '<li class="public fork" itemprop="owns"><h3><a href="/river/atlas" itemprop="name codeRepository">atlas</a></h3>' +
  '<span>Forked from <a href="/world/atlas">world/atlas</a></span></li>';
const archived =
  '<li class="private archived"><h3><a href="/river/vault">vault</a> ' +
  '<span class="Label">Private archive</span></h3></li>';
const classic = '<div id="user-repositories-list"><ul>' + source + fork + archived + '</ul></div>';
const modern =
  '<react-app app-name="org-repos-list"><script type="application/json" data-target="react-app.embeddedData">' +
  '{"payload":{"orgReposPageRoute":{"repositories":[{"owner":"world","name":"patch","isFork":true,"type":"Public"}]}}}</script>' +
  '<div data-listview-repos-list="true"><ul data-listview-component="items-list">' +
  '<li><div data-listview-item-title-container="true"><h3><a href="/world/patch">patch</a></h3></div>' +
  '<div class="repos-list-description">mapping library</div></li></ul></div></react-app>';
const mixed =
  '<div id="user-repositories-list"><ul>' +
  '<li class="private fork" itemprop="owns"><h3><a href="/river/secret-fork" itemprop="name codeRepository">secret-fork</a></h3>' +
  '<span>Forked from <a href="/world/secret-base">world/secret-base</a></span><span class="Label">Private fork</span></li>' +
  '<li itemprop="owns"><h3><a href="/river/unmarked-repo" itemprop="name codeRepository">unmarked-repo</a></h3>' +
  '<p itemprop="description">No visibility marker</p></li>' +
  '<li class="internal" itemprop="owns"><h3><a href="/river/internal-tool" itemprop="name codeRepository">internal-tool</a></h3>' +
  '<span class="Label">Internal</span><p itemprop="description">Team utility</p></li>' +
  '<li itemprop="owns"><h3><a href="/river/badge-public" itemprop="name codeRepository">badge-public</a></h3>' +
  '<span data-listview-item-visibility-label="true">Public</span><p itemprop="description">Open helper</p></li>' +
  '<li itemprop="owns"><h3><a href="/river/decoy-repo" itemprop="name codeRepository">decoy-repo</a></h3>' +
  '<p itemprop="description">Public <span class="Label">Public</span> notes</p>' +
  '<a href="/topics/public" class="topic-tag"><span class="Label">Public</span></a></li>' +
  '</ul></div>';
const pulls =
  '<header><h1 data-testid="header-title">Pull requests</h1></header>' +
  '<div data-hpc><ul data-listview-component="items-list"><li><h3>' +
  '<a href="/river/atlas/pull/4">Example change</a></h3></li></ul></div>';
const inboxGroups =
  '<div data-hpc id="inbox-groups">' +
  '<section aria-labelledby="inbox-needs-action">' +
  '<h2 id="inbox-needs-action"><button type="button" aria-expanded="true">Needs action <span>1</span></button></h2>' +
  '<ul><li><h3><a href="/river/atlas/pull/12">Fix tile cache eviction</a></h3>' +
  '<div class="meta"><span>river/atlas</span><span>Changes requested</span><span>2/3 checks passing</span>' +
  '<a data-hovercard-type="user" href="/river"><span aria-hidden="true"></span></a><a class="author" href="/river">River</a>' +
  '<a href="/river/atlas/pull/12#issuecomment-101">2 comments</a>' +
  '<a href="/river/atlas/pull/12#comments">Comments</a></div></li></ul></section>' +
  '<section aria-labelledby="inbox-waiting">' +
  '<h2 id="inbox-waiting"><button type="button" aria-expanded="true">Waiting for review or checks <span>2</span></button></h2>' +
  '<ul><li><h3><a href="/river/cinema/pull/18">Add keyboard seek shortcut</a></h3>' +
  '<div class="meta"><span>river/cinema</span><span>Review required</span><span>1/2 checks passing</span>' +
  '<a href="/river/cinema/pull/18#discussion_r202">1 comment</a>' +
  '<a href="/river/cinema/pull/18#comments">Comments</a></div></li>' +
  '<li><h3><a href="/world/patch/pull/7">Normalize route headers</a></h3>' +
  '<div class="meta"><span>world/patch</span><span>Pending review</span><span>0/1 checks passing</span>' +
  '<a href="/world/patch/pull/7#issuecomment-303">3 comments</a></div></li></ul></section>' +
  '<section aria-labelledby="inbox-ready">' +
  '<h2 id="inbox-ready"><button type="button" aria-expanded="true">Ready to merge <span>1</span></button></h2>' +
  '<ul><li><h3><a href="/river/atlas/pull/15">Document cache limits</a></h3>' +
  '<a href="/river/atlas/pull/15">Document cache limits</a>' +
  '<div class="meta"><span>river/atlas</span>' +
  '<a href="/river/atlas/pull/15#pullrequestreview-404">Approved</a>' +
  '<span>3/3 checks passing</span></div></li></ul></section>' +
  '<section aria-labelledby="inbox-draft">' +
  '<h2 id="inbox-draft"><button type="button" aria-expanded="false">Drafts <span>0</span></button></h2>' +
  '<ul></ul></section>' +
  '</div>';
const inboxPage =
  '<header><h1>Inbox</h1><button id="inbox-repo-filter" type="button">Repository: All</button></header>' +
  inboxGroups;
const deferredInbox = (mode) =>
  '<header><h1>Inbox</h1><button id="inbox-repo-filter" type="button">Repository: All</button></header>' +
  '<div data-hpc id="inbox-groups">' +
  '<section aria-labelledby="inbox-needs-action">' +
  '<h2 id="inbox-needs-action"><button type="button" aria-expanded="true">Needs action <span>1</span></button></h2>' +
  '<ul>' +
  '<li hidden><h3><a href="/river/atlas/pull/21">Hidden placeholder pull</a></h3></li>' +
  '<li><h3>' +
  (mode === 'href'
    ? '<a href="/world/patch/issues/23">Normalize deferred route</a>'
    : '<a href="/river/cinema/pull/22"> </a>') +
  '</h3><div class="meta"><span>' +
  (mode === 'href' ? 'world/patch' : 'river/cinema') +
  '</span><span>Review required</span><span>1/1 checks passing</span></div></li>' +
  '</ul></section></div>';
const forkMeta =
  '<meta name="octolytics-dimension-repository_nwo" content="river/atlas">' +
  '<meta name="octolytics-dimension-repository_is_fork" content="true">' +
  '<meta name="octolytics-dimension-repository_network_root_nwo" content="world/atlas">';
const fixture = (url) => {
  const parsed = new URL(url);
  const pathname = parsed.pathname;
  const account = pathname === '/anonymous' ? '' : 'river';
  const repos =
    pathname === '/orgs/world/repositories'
      ? modern
      : parsed.searchParams.get('fixture') === 'mixed'
        ? mixed
        : classic;
  const body =
    pathname === '/pulls' || pathname === '/pulls/inbox'
      ? parsed.searchParams.get('fixture') === 'inbox-text'
        ? deferredInbox('text')
        : parsed.searchParams.get('fixture') === 'inbox-href'
          ? deferredInbox('href')
          : inboxPage
      : pathname.endsWith('/pulls')
        ? pulls
        : pathname === '/river/atlas'
          ? '<article class="markdown-body">' + classic + '</article>'
          : repos;
  return (
    '<!doctype html><html data-color-mode="dark" data-dark-theme="dark"><head>' +
    '<meta name="user-login" content="' +
    account +
    '">' +
    (pathname.startsWith('/river/atlas')
      ? forkMeta
      : pathname.startsWith('/river/settings-helper')
        ? '<meta name="octolytics-dimension-repository_nwo" content="river/settings-helper">'
        : '') +
    '<style>body{margin:0;background:#0d1117;color:white;font:14px sans-serif}main{padding:12px}' +
    'header{display:flex;justify-content:flex-end;padding:8px}ul{padding:0;list-style:none}' +
    'li{display:flex!important;flex-wrap:wrap}a{color:#75beff}h3{margin:0;width:100%}</style></head>' +
    '<body><header class="AppHeader"><div class="AppHeader-globalBar-end"></div></header>' +
    '<main>' +
    body +
    '</main></body></html>'
  );
};

test('unpacked extension on GitHub pages', { timeout: 85000 }, async (t) => {
  const options = {
    channel: 'chromium',
    headless: true,
    viewport: { width: 1220, height: 840 },
    colorScheme: 'dark',
    args: ['--disable-extensions-except=' + extension, '--load-extension=' + extension],
  };
  if (process.env.FORKLIGHT_BROWSER) {
    options.executablePath = process.env.FORKLIGHT_BROWSER;
    delete options.channel;
  }
  const browser = await chromium.launchPersistentContext('', options);
  t.after(() => browser.close());
  const page = browser.pages()[0];
  page.setDefaultTimeout(5500);
  const extras = [],
    errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('console', (msg) => {
    if (msg.text().includes('Forklight could not')) errors.push(msg.text());
  });
  await browser.route(/^https?:/, (route) => {
    const r = route.request();
    if (r.isNavigationRequest()) return route.fulfill({ contentType: 'text/html', body: fixture(r.url()) });
    if (!r.url().endsWith('/favicon.ico')) extras.push(r.url());
    return route.fulfill({ status: 204 });
  });
  const bar = page.locator('[data-forklight="repo-bar"]');
  const trigger = page.locator('[data-forklight="launcher"] button');
  const inbox = page.locator('[data-forklight="inbox"]');
  const allInbox = [
    '/river/atlas/pull/12',
    '/river/cinema/pull/18',
    '/world/patch/pull/7',
    '/river/atlas/pull/15',
  ];
  const inboxCards = async (want, ordered = false) =>
    page.waitForFunction(({expected, ordered}) => {
      const host = document.querySelector('[data-forklight="inbox"]');
      if (host && getComputedStyle(host).visibility === 'hidden') return false;
      const got = [...(host?.shadowRoot?.querySelectorAll('[data-fl-card]') || [])]
        .filter((el) => !el.hidden && !el.closest('[hidden]') && el.getClientRects().length > 0)
        .map((el) => {
          const href = el.querySelector('a[href]')?.getAttribute('href') || '';
          return href ? new URL(href, location.origin).pathname : '';
        });
      return got.length === expected.length && expected.every((p, i) => ordered ? got[i] === p : got.includes(p));
    }, { expected: want, ordered });
  const count = async (n) =>
    page.waitForFunction(
      (v) => document.querySelectorAll('li[data-fl-row]:not([data-fl-hidden])').length === v,
      n
    );
  const group = (name) => bar.getByRole('button', { name: new RegExp('^' + name) });
  const names = async (expected) =>
    page.waitForFunction((want) => {
      const got = [...document.querySelectorAll('li[data-fl-row]:not([data-fl-hidden])')].map((li) =>
        li.querySelector('h3 a[href]')?.textContent.trim()
      );
      return got.length === want.length && got.every((name, i) => name === want[i]);
    }, expected);
  const selected = async (name) => {
    await group(name).waitFor({ state: 'visible' });
    const active = await bar
      .locator('.tab[aria-pressed="true"]')
      .evaluateAll((els) => els.map((el) => el.textContent.trim()));
    assert.equal(active.length, 1);
    assert.ok(active[0].startsWith(name), `expected ${name} tab selected, got ${active[0]}`);
  };
  const totals = async (expected) => {
    for (const [name, n] of Object.entries(expected)) {
      const total = group(name).locator('.total');
      await total.waitFor({ state: 'visible' });
      assert.equal(await total.textContent(), String(n), `expected ${name} count ${n}`);
    }
  };
  const pin = page.locator('[data-forklight="row-actions"] .pin').first();
  const settle = async () => page.waitForTimeout(230);
  await page.goto(profile);
  await trigger.waitFor({ state: 'visible' });
  const base = await page.locator('[data-forklight="launcher"] link').getAttribute('href');
  const openPopup = async () => {
    const p = await browser.newPage();
    p.setDefaultTimeout(5000);
    p.on('pageerror', (e) => errors.push(e.message));
    return p;
  };
  let popup = await openPopup();
  await page.bringToFront();
  const showPopup = async () => {
    await page.bringToFront();
    await popup.goto(new URL('popup.html', base).href);
    await popup.locator('h1').waitFor();
  };

  await t.test('uses page-local filters and keeps native actions', async () => {
    assert.equal(await trigger.innerText(), '@river');
    await names(['cinema', 'atlas', 'vault']);
    await selected('All');
    const order = await bar.locator('.tabs .tab').evaluateAll((tabs) => tabs.map((b) => b.textContent.replace(/\d+$/, '')));
    assert.deepEqual(order, ['All', 'Public', 'Private', 'Forks', 'Originals']);
    await totals({ All: 3, Public: 1, Private: 1, Forks: 1, Originals: 2, Pinned: 0, Archived: 1 });
    assert.equal(await page.locator('li[data-fl-row="fork"]').count(), 1);
    await page.locator('#star').click();
    await group('Forks').click();
    await names(['atlas']);
    await selected('Forks');
    assert.equal(await page.locator('li:visible').count(), 1);
    const link = await page.getByRole('link', { name: 'Upstream PRs' }).getAttribute('href');
    assert.equal(
      decodeURIComponent(link).replaceAll('+', ' '),
      here + '/world/atlas/pulls?q=is:pr author:river'
    );
    await group('Originals').click();
    await names(['cinema', 'vault']);
    await selected('Originals');
    await group('Public').click();
    await names(['cinema']);
    await selected('Public');
    await group('Private').click();
    await names(['vault']);
    await selected('Private');
    const search = bar.getByRole('searchbox');
    const clearSearch = bar.getByRole('button', { name: /^Clear/ });
    const showAll = bar.getByRole('button', { name: 'Show all', exact: true });
    const assertFocused = async (locator) =>
      assert.ok(await locator.evaluate((el) => el.matches(':focus') && el.getRootNode().activeElement === el));
    await group('Archived').click();
    await names(['vault']);
    await selected('Archived');
    await search.fill('nothing matches');
    await names([]);
    await clearSearch.click();
    assert.equal(await search.inputValue(), '');
    await assertFocused(search);
    await names(['vault']);
    await selected('Archived');
    await showAll.click();
    await names(['cinema', 'atlas', 'vault']);
    await selected('All');
    await search.fill('python cinema');
    await names(['cinema']);
    await totals({ All: 1, Originals: 1, Forks: 0, Public: 1, Pinned: 0, Private: 0, Archived: 0 });
    await clearSearch.click();
    assert.equal(await search.inputValue(), '');
    await assertFocused(search);
    await names(['cinema', 'atlas', 'vault']);
    await selected('All');
    await group('Public').click();
    await search.fill('vault');
    await names([]);
    await totals({ All: 1, Originals: 1, Forks: 0, Public: 0, Pinned: 0, Private: 1, Archived: 1 });
    await clearSearch.click();
    assert.equal(await search.inputValue(), '');
    await assertFocused(search);
    await names(['cinema']);
    await selected('Public');
    // Keep counts unchanged so the second click lands on Show all.
    await search.fill('cinema');
    await clearSearch.dblclick();
    await assertFocused(search);
    await selected('Public');
    await names(['cinema']);
    await search.fill('vault');
    await names([]);
    await search.press('Escape');
    assert.equal(await search.inputValue(), '');
    await assertFocused(search);
    await names(['cinema']);
    await selected('Public');
    await search.fill('vault');
    await group('Private').click();
    assert.equal(await search.inputValue(), 'vault');
    await names(['vault']);
    await selected('Private');
    await clearSearch.click();
    assert.equal(await search.inputValue(), '');
    await assertFocused(search);
    await names(['vault']);
    await selected('Private');
    await showAll.click();
    await names(['cinema', 'atlas', 'vault']);
    await selected('All');
  });

  await t.test('persists a pin and isolates it across accounts and reloads', async () => {
    await pin.click();
    await page.getByRole('button', { name: 'Unpin river/cinema' }).waitFor();
    await page.reload();
    await group('Pinned').click();
    await count(1);
    await page.evaluate(() => {
      document.querySelector('meta[name="user-login"]').content = 'brook';
    });
    await trigger.getByText('@brook').waitFor();
    await group('Pinned').click();
    await count(0);
    await page.reload();
    await page.getByRole('button', { name: 'Unpin river/cinema' }).waitFor();
  });

  await t.test('drawer hotkey, Escape and popup links', async () => {
    await page.keyboard.press('Alt+Shift+g');
    await page.locator('[aria-expanded="true"].trigger').waitFor();
    await page.keyboard.press('Escape');
    await page.locator('[aria-expanded="false"].trigger').waitFor();
    await showPopup();
    await popup.getByText('@river').waitFor();
    assert.equal(await popup.getByText('river/cinema').count(), 1);
    const changes = popup.getByRole('link', { name: 'Changes requested' });
    const pr = await changes.getAttribute('href');
    assert.equal(new URL(pr).searchParams.get('q'), 'is:pr author:@me is:open review:changes_requested');
    assert.equal(await changes.getAttribute('target'), '_blank');
    assert.equal(await changes.getAttribute('rel'), 'noopener noreferrer');
    const popupUrl = popup.url();
    const [opened] = await Promise.all([
      browser.waitForEvent('page', { timeout: 5000 }),
      changes.click(),
    ]);
    try {
      await opened.waitForURL((url) => url.protocol === 'https:', { timeout: 5000 });
      const openedUrl = new URL(opened.url());
      assert.equal(openedUrl.origin, here);
      assert.equal(openedUrl.pathname, '/pulls');
      assert.equal(openedUrl.searchParams.get('q'), 'is:pr author:@me is:open review:changes_requested');
      assert.equal(popup.url(), popupUrl);
    } finally {
      await opened.close();
    }
  });

  await t.test('responds to list replacement and navigation without duplicating controls', async () => {
    await group('Public').click();
    await names(['cinema']);
    await selected('Public');
    await page.evaluate((html) => {
      document.querySelector('#user-repositories-list').outerHTML = html;
      document.dispatchEvent(new Event('turbo:render'));
    }, classic);
    await settle();
    await names(['cinema']);
    await selected('Public');
    await totals({ All: 3, Originals: 2, Forks: 1, Public: 1, Private: 1, Archived: 1 });
    assert.equal(await bar.count(), 1);
    assert.equal(await page.locator('[data-forklight="row-actions"]').count(), 3);
    await page.evaluate(() => {
      history.pushState(null, '', '/settings/profile');
      document.dispatchEvent(new Event('turbo:load'));
    });
    await settle();
    assert.equal(await page.locator('[data-forklight]').count(), 0);
    assert.equal(await page.locator('li:visible').count(), 3);
    await page.goto(profile);
  });

  await t.test('preserves Public on same-profile paging and resets on profile or login change', async () => {
    await page.goto(profile);
    const search = bar.getByRole('searchbox');
    await group('Public').click();
    await names(['cinema']);
    await selected('Public');
    await search.fill('vault');
    await names([]);

    await page.evaluate(() => {
      document.dispatchEvent(new Event('turbo:before-cache'));
      history.pushState(null, '', '/river?tab=repositories&page=2');
      document.dispatchEvent(new Event('turbo:load'));
    });
    await settle();
    await selected('Public');
    assert.equal(await search.inputValue(), '');
    await names(['cinema']);

    await search.fill('temp-repo-filter-query');
    await showPopup();
    const stored = await popup.evaluate(() => chrome.storage.local.get(null));
    assert.equal(stored.startView, undefined);
    assert.ok(!JSON.stringify(stored).includes('temp-repo-filter-query'));

    await page.evaluate(() => {
      history.pushState(null, '', '/brook?tab=repositories');
      document.dispatchEvent(new Event('turbo:load'));
    });
    await settle();
    await selected('All');
    assert.equal(await search.inputValue(), '');
    await names(['cinema', 'atlas', 'vault']);

    await group('Public').click();
    await search.fill('vault');
    await names([]);
    await page.evaluate(() => {
      document.querySelector('meta[name="user-login"]').content = 'brook';
    });
    await trigger.getByText('@brook').waitFor();
    await selected('All');
    assert.equal(await search.inputValue(), '');
    await names(['cinema', 'atlas', 'vault']);

    await page.goto(profile);
    await showPopup();
    await popup.getByRole('button', { name: 'Settings' }).click();
    await popup.getByRole('combobox', { name: 'Start on' }).selectOption('original');
    await names(['cinema', 'vault']);
    await selected('Originals');

    await group('Public').click();
    await search.fill('vault');
    await names([]);
    await page.evaluate(() => {
      history.pushState(null, '', '/brook?tab=repositories');
      document.dispatchEvent(new Event('turbo:load'));
    });
    await settle();
    await selected('Originals');
    assert.equal(await search.inputValue(), '');
    await names(['cinema', 'vault']);

    await group('Public').click();
    await search.fill('vault');
    await names([]);
    await page.evaluate(() => {
      document.querySelector('meta[name="user-login"]').content = 'brook';
    });
    await trigger.getByText('@brook').waitFor();
    await selected('Originals');
    assert.equal(await search.inputValue(), '');
    await names(['cinema', 'vault']);

    await popup.getByRole('button', { name: 'Reset settings' }).click();
    await names(['cinema', 'atlas', 'vault']);
    await selected('All');
    await page.goto(profile);
  });

  await t.test('settings propagate and disabling restores the original page', async () => {
    await showPopup();
    await popup.getByRole('button', { name: 'Settings' }).click();
    await popup.getByRole('button', { name: 'Glass' }).click();
    await page.locator('html[data-fl-skin="glass"]').waitFor();
    await popup.getByRole('button', { name: 'Iris accent' }).click();
    await page.waitForFunction(
      () => document.documentElement.style.getPropertyValue('--fl-site-accent') === '#b8a1ff'
    );
    const start = popup.getByRole('combobox', { name: 'Start on' });
    await start.selectOption('original');
    await names(['cinema', 'vault']);
    await selected('Originals');
    await start.selectOption('public');
    await names(['cinema']);
    await selected('Public');
    await page.reload();
    await names(['cinema']);
    await selected('Public');
    await popup.getByRole('switch', { name: 'Enable Forklight' }).click();
    await page.waitForFunction(() => !document.querySelector('[data-forklight]'));
    assert.equal(await page.locator('li:visible').count(), 3);
    assert.equal(await page.locator('[data-fl-skin],[data-fl-row],[data-fl-hidden]').count(), 0);
    await popup.close();
    popup = await openPopup();
    await showPopup();
    assert.equal(await popup.locator('h1').innerText(), 'Settings');
    assert.equal(await popup.getByRole('button', { name: 'Back to navigation' }).count(), 0);
    const enable = popup.getByRole('switch', { name: 'Enable Forklight' });
    assert.equal(await enable.getAttribute('aria-checked'), 'false');
    await enable.click();
    await page.waitForFunction(() => Boolean(document.querySelector('[data-forklight="launcher"]')));
    await names(['cinema']);
    await selected('Public');
    assert.equal(await popup.getByRole('combobox', { name: 'Start on' }).inputValue(), 'public');
    await popup.getByRole('button', { name: 'Reset settings' }).click();
    await names(['cinema', 'atlas', 'vault']);
    await selected('All');
    await page.getByRole('button', { name: 'Unpin river/cinema' }).waitFor();
  });

  await t.test('finds organization rows and stays within a narrow viewport', async () => {
    await page.setViewportSize({ width: 372, height: 785 });
    await page.goto(here + '/orgs/world/repositories');
    await group('Forks').click();
    await names(['patch']);
    await selected('Forks');
    await totals({ All: 1, Originals: 0, Forks: 1, Public: 0, Pinned: 0 });
    await group('Public').click();
    await names([]);
    await selected('Public');
    await group('Originals').click();
    await names([]);
    await selected('Originals');
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 372);
  });

  await t.test('keeps the view when an organization sorts in place', async () => {
    await page.goto(here + '/orgs/world/repositories');
    await group('Forks').click();
    const search = bar.getByRole('searchbox');
    await search.fill('absent');
    await names([]);
    await settle();
    await page.evaluate(() => history.replaceState(null, '', '?sort=updated'));
    await names(['patch']);
    assert.equal(await search.inputValue(), '');
    await selected('Forks');
    await search.fill('patch');
    await page.evaluate(() => history.pushState(null, '', '#repositories'));
    await settle();
    assert.equal(await search.inputValue(), 'patch');
    await selected('Forks');
    await page.evaluate(() => history.pushState(null, '', '/orgs/another/repositories'));
    await settle();
    await selected('All');
    assert.equal(await search.inputValue(), '');
  });

  await t.test('rechecks organization metadata without a navigation', async () => {
    await page.goto(here + '/orgs/world/repositories');
    await group('Public').click();
    const data = page.locator('script[data-target="react-app.embeddedData"]');
    await data.evaluate((el) => {
      const json = JSON.parse(el.textContent);
      json.payload.orgReposPageRoute.repositories[0].isFork = false;
      el.textContent = JSON.stringify(json);
    });
    await names(['patch']);
    await data.evaluate((el) => { el.firstChild.data = el.textContent.replace('Public', 'Private'); });
    await names([]);
    await totals({ Public: 0, Private: 1, Forks: 0, Originals: 1 });
  });

  await t.test('scopes PR filters and leaves repository readmes alone', async () => {
    await page.goto(here + '/river/atlas/pulls');
    const pr = page.locator('[data-forklight="pull-bar"]');
    const a = pr.getByRole('link', { name: 'Approved' });
    await a.waitFor();
    assert.equal(new URL(await a.getAttribute('href')).pathname, '/river/atlas/pulls');
    assert.equal(await page.locator('header [data-forklight="pull-bar"]').count(), 0);
    assert.equal(await bar.count(), 0);
    await page.goto(here + '/river/atlas');
    await trigger.waitFor();
    assert.equal(await bar.count(), 0);
    await showPopup();
    assert.equal(
      new URL(await popup.getByText('Upstream pull requests').getAttribute('href')).pathname,
      '/world/atlas/pulls'
    );
  });

  await t.test('keeps settings in sync across GitHub tabs without remembering a private search', async () => {
    await page.goto(profile);
    await page.setViewportSize({ width: 1100, height: 742 });
    await bar.getByRole('searchbox').fill('example-not-for-storage');
    await showPopup();
    const stored = await popup.evaluate(() => chrome.storage.local.get(null));
    assert.ok(!JSON.stringify(stored).includes('example-not-for-storage'));
    await popup.getByRole('button', { name: 'Settings' }).click();
    await popup.getByRole('button', { name: 'OLED' }).click();
    await page.locator('html[data-fl-skin="oled"]').waitFor();
    await popup.getByRole('switch', { name: 'Filters & pins on repo lists' }).click();
    await bar.waitFor({ state: 'detached' });
    assert.equal(await page.locator('li:visible').count(), 3);
    await popup.getByRole('button', { name: 'Reset settings' }).click();
    await count(3);
    await bar.getByRole('searchbox').focus();
    await page.keyboard.press('Alt+Shift+g');
    assert.equal(await trigger.getAttribute('aria-expanded'), 'false');
    await page.goto(here + '/anonymous?tab=repositories');
    await trigger.waitFor();
    assert.equal(await trigger.innerText(), 'Forklight');
    await group('Pinned').click();
    await count(0);
    await group('All').click();
    await page.getByRole('button', { name: 'Pin river/atlas' }).click();
    await page.getByRole('button', { name: 'Unpin river/atlas' }).waitFor();
    await showPopup();
    await popup.getByText('Sign in on GitHub').waitFor();
    assert.equal(await popup.getByText('river/atlas').count(), 1);
  });

  await t.test('keeps private, internal, unmarked and misleading items out of public views', async () => {
    await page.setViewportSize({ width: 1220, height: 840 });
    await page.goto(profile + '&fixture=mixed');
    const allMixed = ['secret-fork', 'unmarked-repo', 'internal-tool', 'badge-public', 'decoy-repo'];
    await names(allMixed);
    await selected('All');
    await totals({ All: 5, Originals: 4, Forks: 1, Public: 1, Private: 1, Internal: 1, Pinned: 0 });
    assert.equal(await group('Archived').isVisible(), false);
    await group('Originals').click();
    await names(allMixed.slice(1));
    await selected('Originals');
    await group('Forks').click();
    await names(['secret-fork']);
    await selected('Forks');
    await group('Public').click();
    await names(['badge-public']);
    await selected('Public');
    await group('Private').click();
    await names(['secret-fork']);
    await selected('Private');
    await group('Internal').click();
    await names(['internal-tool']);
    const search = bar.getByRole('searchbox');
    const assertFocused = async (locator) =>
      assert.ok(await locator.evaluate((el) => el.matches(':focus') && el.getRootNode().activeElement === el));
    await group('All').click();
    await names(allMixed);
    await search.fill('public');
    await names(['badge-public', 'decoy-repo']);
    await totals({ All: 2, Originals: 2, Forks: 0, Public: 1, Private: 0, Pinned: 0 });
    await group('Public').click();
    await names(['badge-public']);
    await bar.getByRole('button', { name: /^Clear/ }).click();
    assert.equal(await search.inputValue(), '');
    await assertFocused(search);
    await names(['badge-public']);
    await selected('Public');
    await search.fill('public');
    await group('Originals').click();
    await names(['badge-public', 'decoy-repo']);
    await bar.getByRole('button', { name: /^Clear/ }).click();
    assert.equal(await search.inputValue(), '');
    await assertFocused(search);
    await names(allMixed.slice(1));
    await selected('Originals');
    await bar.getByRole('button', { name: 'Show all', exact: true }).click();
    await names(allMixed);
    await selected('All');
    await page.getByRole('button', { name: 'Pin river/secret-fork' }).click();
    await page.getByRole('button', { name: 'Unpin river/secret-fork' }).waitFor();
    await group('Pinned').click();
    await names(['secret-fork']);
    await selected('Pinned');
    await page.getByRole('button', { name: 'Unpin river/secret-fork' }).click();
    await names([]);
  });

  await t.test('refreshes visibility when a row changes in place', async () => {
    await page.goto(profile + '&fixture=mixed');
    await group('Public').click();
    await names(['badge-public']);
    const badge = page.locator('[data-listview-item-visibility-label]');
    await badge.evaluate((el) => { el.textContent = 'Private'; });
    await names([]);
    await totals({ Public: 0, Originals: 4, Private: 2 });
    await badge.evaluate((el) => { el.firstChild.data = 'Public template'; });
    await names(['badge-public']);
    await badge.evaluate((el) => el.closest('li').classList.add('private'));
    await names([]);
    await group('Private').click();
    await names(['secret-fork', 'badge-public']);
    await badge.evaluate((el) => el.closest('li').classList.remove('private'));
    await names(['secret-fork']);
    await totals({ Public: 1, Originals: 4, Private: 1 });
    await group('Public').click();
    await names(['badge-public']);
    await badge.evaluate((el) => { el.textContent = 'Public fork archived'; });
    await names([]);
    await totals({ Public: 0, Archived: 1, Forks: 2, Originals: 3 });
    await group('Forks').click();
    await names(['secret-fork', 'badge-public']);
  });

  await t.test('renders personal PR inbox as grouped cards with safe controls', async () => {
    await page.setViewportSize({ width: 1220, height: 840 });
    await page.goto(here + '/pulls/inbox');
    await inbox.waitFor({ state: 'visible' });
    assert.equal(await inbox.count(), 1);
    assert.equal(await inbox.evaluate((el) => el.shadowRoot?.mode === 'open'), true);
    await inboxCards(allInbox);
    assert.equal(await page.locator('#inbox-groups li:visible').count(), 0);
    await inbox.getByRole('button', { name: /^Needs action\D*1\b/ }).waitFor({ state: 'visible' });
    await inbox.getByRole('button', { name: /^Waiting\D*2\b/ }).waitFor({ state: 'visible' });
    await inbox.getByRole('button', { name: /^Ready\D*1\b/ }).waitFor({ state: 'visible' });

    const cardLinks = await inbox.locator('[data-fl-card]').evaluateAll((cards) =>
      cards.map((card) => {
        const link = card.querySelector('a[href]');
        return link ? { href: link.getAttribute('href'), text: link.textContent.trim() } : null;
      })
    );
    const paths = cardLinks.map((entry) => {
      assert.ok(entry?.href && entry.text, 'expected card to contain a titled link');
      assert.ok(!/^\/\/|^\s*javascript:/i.test(entry.href), `unsafe card href: ${entry.href}`);
      const parsed = new URL(entry.href, here);
      assert.equal(parsed.protocol, 'https:');
      assert.equal(parsed.origin, here);
      assert.match(parsed.pathname, /^\/[^/]+\/[^/]+\/pull\/\d+$/);
      assert.equal(parsed.hash, '');
      return parsed.pathname;
    });
    assert.equal(new Set(paths).size, allInbox.length);
    assert.deepEqual([...paths].sort(), [...allInbox].sort());
    const needs = inbox.getByRole('button', { name: /^Needs action/ });
    await needs.click();
    await inboxCards(['/river/atlas/pull/12']);
    const actionCard = await inbox.locator('[data-fl-card]').innerText();
    assert.match(actionCard, /Changes requested/);
    assert.match(actionCard, /2\/3/);
    await needs.click();
    await inboxCards(allInbox);

    const rawLinks = await inbox.locator('a[href]').evaluateAll((els) =>
      els.map((el) => el.getAttribute('href'))
    );
    assert.ok(rawLinks.length >= allInbox.length);
    for (const raw of rawLinks) {
      assert.ok(raw && !/^\/\/|^\s*javascript:/i.test(raw), `unsafe href: ${raw}`);
      const parsed = new URL(raw, here);
      assert.equal(parsed.protocol, 'https:');
      assert.equal(parsed.origin, here);
    }

    const search = inbox.getByRole('searchbox', { name: 'Filter pull requests' });
    await search.fill('eviction');
    await inboxCards(['/river/atlas/pull/12']);
    await search.fill('world/patch');
    await inboxCards(['/world/patch/pull/7']);
    await search.fill('river/atlas#12');
    await inboxCards(['/river/atlas/pull/12']);
    await search.fill('@river');
    await inboxCards(['/river/atlas/pull/12']);
    await search.fill('https://github.com/river/atlas/pull/15#discussion_r7');
    await inboxCards(['/river/atlas/pull/15']);
    await inbox.getByRole('button', { name: 'Clear filters' }).click();
    await inboxCards(allInbox);
    await inbox.getByRole('button', { name: /^Waiting/ }).click();
    await search.fill('#18');
    await inboxCards(['/river/cinema/pull/18']);
    await search.press('Escape');
    await inboxCards(allInbox);
    assert.equal(await search.inputValue(), '');
    assert.ok(await search.evaluate((el) => el.matches(':focus')));
    await search.fill('no-such-pr');
    await inboxCards([]);
    await search.fill('');
    await inboxCards(allInbox);

    await page.locator('#inbox-repo-filter').evaluate((el) => {
      el.addEventListener('click', () => { el.dataset.clicked = 'true'; }, { once: true });
    });
    await page.locator('#inbox-repo-filter').click();
    assert.equal(await page.locator('#inbox-repo-filter').getAttribute('data-clicked'), 'true');

    await inbox.getByRole('button', { name: 'GitHub view' }).click();
    await inboxCards([]);
    assert.equal(await page.locator('#inbox-groups li:visible').count(), 4);
    await inbox.getByRole('button', { name: 'Cards' }).click();
    await inboxCards(allInbox);
    assert.equal(await page.locator('#inbox-groups li:visible').count(), 0);

    await page.evaluate((html) => {
      document.querySelector('#inbox-groups').outerHTML = html;
      document.dispatchEvent(new Event('turbo:render'));
    }, inboxGroups);
    await settle();
    assert.equal(await inbox.count(), 1);
    await inboxCards(allInbox);
    assert.equal(await page.locator('#inbox-groups li:visible').count(), 0);
    await inbox.getByRole('button', { name: /^Needs action\D*1\b/ }).waitFor({ state: 'visible' });
    await inbox.getByRole('button', { name: /^Waiting\D*2\b/ }).waitFor({ state: 'visible' });
    await inbox.getByRole('button', { name: /^Ready\D*1\b/ }).waitFor({ state: 'visible' });

    await page.goto(here + '/pulls');
    await inbox.waitFor({ state: 'visible' });
    assert.equal(await inbox.count(), 1);
    await inboxCards(allInbox);

    await page.setViewportSize({ width: 372, height: 785 });
    await inboxCards(allInbox);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 372);
    const overflow = await inbox.locator('[data-fl-card]').evaluateAll((cards) =>
      cards.filter((card) => {
        const rect = card.getBoundingClientRect();
        return rect.left < 0 || rect.right > window.innerWidth + 1;
      }).length
    );
    assert.equal(overflow, 0);

    await showPopup();
    await popup.getByRole('button', { name: 'Settings' }).click();
    await popup.getByRole('switch', { name: 'Pull request filters' }).click();
    await inbox.waitFor({ state: 'detached' });
    assert.equal(await page.locator('#inbox-groups li:visible').count(), 4);
    await popup.getByRole('button', { name: 'Reset settings' }).click();
    await inbox.waitFor({ state: 'visible' });

    await page.goto(here + '/river/atlas/pulls');
    await page.locator('[data-forklight="pull-bar"]').waitFor({ state: 'visible' });
    assert.equal(await inbox.count(), 0);
    await page.goto(here + '/river/atlas');
    await trigger.waitFor();
    assert.equal(await inbox.count(), 0);
    await page.goto(profile);
    await bar.waitFor();
    assert.equal(await inbox.count(), 0);
    await page.setViewportSize({ width: 1220, height: 840 });
  });

  await t.test('follows native Inbox filtering, in-place updates and view changes', async () => {
    await page.goto(here + '/pulls/inbox');
    const inbox = page.locator('[data-forklight="inbox"]');
    const card = inbox.locator('[data-fl-card]');
    await inbox.waitFor();
    const row = page.locator('#inbox-waiting + ul li').first();
    await row.evaluate((el) => {
      el.querySelector('h3 a').href = '/river/cinema/pull/44';
      el.querySelector('h3 a').textContent = 'Restore playhead position';
      el.querySelector('.meta span:nth-child(3)').firstChild.data = '2/2 checks passing';
    });
    const updated = inbox.locator('a[href$="/pull/44"]');
    await updated.waitFor();
    assert.equal(await updated.textContent(), 'Restore playhead position');
    const text = await card.filter({ hasText: 'Restore playhead' }).innerText();
    assert.match(text, /2\/2/);
    assert.match(text, /Review required/);
    await row.evaluate((el) => { el.hidden = true; });
    await updated.waitFor({ state: 'detached' });
    await inbox.getByRole('button', { name: /^Waiting\D*1\b/ }).waitFor();
    await row.evaluate((el) => { el.hidden = false; });
    await updated.waitFor();
    await row.evaluate((el) => el.setAttribute('aria-hidden', 'true'));
    await updated.waitFor({ state: 'detached' });
    await row.evaluate((el) => el.removeAttribute('aria-hidden'));
    await updated.waitFor();
    await inbox.evaluate((el) => el.remove());
    await updated.waitFor();
    await inbox.getByRole('button', { name: 'GitHub view' }).evaluate((el) => el.click());
    await settle();
    assert.equal(await card.count(), 4);
    await inbox.getByRole('button', { name: 'GitHub view' }).click();
    await settle();
    await page.reload();
    await inbox.getByRole('button', { name: 'Cards' }).waitFor();
    assert.equal(await page.locator('#inbox-groups li:visible').count(), 4);
    await inbox.getByRole('button', { name: 'Cards' }).click();
    await settle();
  });

  await t.test('reads each dashboard section once when its chevron, heading and info button are siblings', async () => {
    await page.goto(here + '/pulls/inbox');
    await inboxCards(allInbox);
    const section = (id, label, count, body = '') =>
      `<section aria-label="${label}" data-testid="pulls-inbox-section-${id}">
         <div>
           <button aria-label="${body ? 'Collapse' : 'Expand'} ${label}" aria-expanded="${Boolean(body)}"
             aria-controls="pulls-inbox-section-body-${id}"></button>
           <span role="tooltip" aria-hidden="true">Collapse</span>
           <h2 id="pulls-inbox-section-${id}">${label}</h2>
           <span data-testid="pulls-inbox-section-count-${id}">
             <span aria-hidden="true" data-component="CounterLabel">${count}</span>
             <span class="visually-hidden">${count} pull requests in this section</span>
           </span>
           <button aria-haspopup="true" aria-expanded="false" aria-label="About this section"></button>
         </div>
         ${body ? `<div id="pulls-inbox-section-body-${id}" data-testid="pulls-inbox-section-body-${id}">${body}</div>` : ''}
       </section>`;
    const links = Array.from({ length: 5 }, (_, i) => '/river/atlas/pull/' + (101 + i));
    const waiting = links.map((href, i) =>
      `<div role="listitem"><a href="${href}">Fix ${i + 1}</a><span>Awaiting approval</span><span>6/6</span></div>`
    ).join('');
    const markup = section('review-requested', 'Needs your review', 0) +
      section('team-review-requested', "Needs your teams' review", 0) +
      section('your-drafts', 'Your drafts', 0) +
      section('waiting-for-review', 'Waiting for review or checks', 5, waiting) +
      section('needs-action', 'Needs action', 0) + section('ready-to-merge', 'Ready to merge', 0);
    await page.locator('#inbox-groups').evaluate((root, html) => {
      root.dataset.testid = 'pulls-dashboard-inbox';
      root.innerHTML = '<div>' + html + '</div>';
    }, markup);

    await inboxCards(links, true);
    assert.equal(await inbox.count(), 1);
    assert.equal(await inbox.locator('.inbox-section.waiting [data-fl-card]').count(), 5);
    assert.equal(await page.locator('#inbox-groups section[aria-label]:visible').count(), 0);
    assert.equal(await page.locator('#inbox-repo-filter').isVisible(), true);
    assert.equal(await inbox.getByText(/partly loaded/).isVisible(), false);

    const count = (id) => page.locator(`[data-testid="pulls-inbox-section-count-${id}"] [data-component="CounterLabel"]`);
    await count('review-requested').evaluate((el) => { el.textContent = '2'; });
    await inbox.getByText(/partly loaded/).waitFor();
    const collapsed = page.locator('[data-testid="pulls-inbox-section-review-requested"]');
    assert.equal(await collapsed.isVisible(), true);
    await count('review-requested').evaluate((el) => { el.textContent = '0'; });
    await collapsed.waitFor({ state: 'hidden' });
    await count('waiting-for-review').evaluate((el) => { el.textContent = '6'; });
    await inbox.getByText(/partly loaded/).waitFor();
    await inbox.getByRole('button', { name: 'GitHub view' }).click();
    await inboxCards([]);
    assert.equal(await page.locator('#inbox-groups section[aria-label]:visible').count(), 6);
    assert.equal(await page.getByRole('button', { name: 'Collapse Waiting for review or checks' }).isVisible(), true);
    await inbox.getByRole('button', { name: 'Cards' }).click();
    await inboxCards(links, true);
  });

  await t.test('keeps GitHub pagination available past the first ten Waiting cards', async () => {
    await page.goto(here + '/pulls/inbox');
    await inboxCards(allInbox);
    const links = Array.from({ length: 12 }, (_, i) => '/river/atlas/pull/' + (101 + i));
    await page.locator('#inbox-groups').evaluate((root, urls) => {
      root.dataset.testid = 'pulls-dashboard-inbox';
      root.innerHTML = `
        <section aria-label="Waiting for review or checks" data-testid="pulls-inbox-section-waiting-for-review">
          <div>
            <button aria-expanded="true" aria-label="Collapse Waiting for review or checks"></button>
            <h2>Waiting for review or checks</h2>
            <span data-testid="pulls-inbox-section-count-waiting-for-review">
              <span data-component="CounterLabel">12</span><span>12 pull requests in this section</span>
            </span>
          </div>
          <div data-testid="pulls-inbox-section-body-waiting-for-review">
            <ul></ul><button type="button" id="more"><span>Load more</span></button>
          </div>
        </section>`;
      const list = root.querySelector('ul');
      const append = (href) => {
        const li = document.createElement('li');
        li.innerHTML = '<h3><a href="' + href + '">Change ' + href.split('/').pop() + '</a></h3>' +
          '<button type="button">More actions</button>';
        list.append(li);
      };
      urls.slice(0, 10).forEach(append);
      const more = root.querySelector('#more');
      more.addEventListener('click', (e) => {
        if (!e.isTrusted) return;
        more.disabled = true;
        setTimeout(() => {
          urls.slice(10).forEach(append);
          more.remove();
        }, 50);
      });
    }, links);
    await inboxCards(links.slice(0, 10), true);
    const more = page.locator('#more');
    assert.ok(await more.isVisible(), 'the native control must survive switching to cards');
    assert.equal(await page.locator('#inbox-groups li:visible').count(), 0);
    await inbox.getByText(/10 of 12 loaded/).waitFor();
    await inbox.getByRole('button', { name: /^Waiting\D*10 \/ 12$/ }).waitFor();
    const compact = inbox.getByRole('button', { name: 'Compact rows' });
    if (await compact.getAttribute('aria-pressed') !== 'true') await compact.click();
    await inbox.getByRole('button', { name: /^Waiting/ }).click();
    const search = inbox.getByRole('searchbox');
    await search.fill('#112');
    await inboxCards([]);
    await more.click();
    await inboxCards(links.slice(-1));
    assert.equal(await search.inputValue(), '#112');
    assert.equal(await compact.getAttribute('aria-pressed'), 'true');
    await search.fill('');
    await inboxCards(links, true);
    await inbox.getByRole('button', { name: /^Waiting\D*12\b/ }).waitFor();
    assert.equal(await inbox.locator('.inbox-note:visible').count(), 0);
    assert.equal(await page.locator('#inbox-groups li:visible').count(), 0);
    await inbox.getByRole('button', { name: 'GitHub view' }).click();
    assert.equal(await page.locator('#inbox-groups li:visible').count(), 12);
    await inbox.getByRole('button', { name: 'Cards', exact: true }).click();
    await compact.click();
    await settle();
  });

  await t.test('keeps each native Load more with its group across filters and re-renders', async () => {
    await page.goto(here + '/pulls/inbox');
    await inboxCards(allInbox);
    const section = (title, start) => `<section aria-label="${title}" data-testid="pulls-inbox-section-${start}">
      <div><h2>${title}</h2><span data-testid="pulls-inbox-section-count-${start}">3</span></div>
      <div role="list">
        <div role="listitem"><a href="/river/atlas/pull/${start}">Load more</a><button>Load more</button></div>
        <div role="listitem"><button id="more-${start}" aria-label="Load more"></button></div>
      </div>
    </section>`;
    await page.locator('#inbox-groups').evaluate((root, html) => {
      root.dataset.testid = 'pulls-dashboard-inbox';
      root.innerHTML = html;
      root.addEventListener('click', (e) => {
        if (!e.isTrusted || !e.target.id.startsWith('more-')) return;
        const footer = e.target.parentElement;
        const list = footer.parentElement;
        const id = Number(e.target.id.slice(5)) + list.childElementCount - 1;
        footer.insertAdjacentHTML('beforebegin', '<div role="listitem"><a href="/river/atlas/pull/' + id + '">Next ' + id + '</a></div>');
        if (list.childElementCount === 4) footer.remove();
        list.replaceWith(list.cloneNode(true));
      });
    }, section('Waiting for review or checks', 21) + section('Ready to merge', 31));
    const links = (...ids) => ids.map((n) => '/river/atlas/pull/' + n);
    await inboxCards(links(21, 31));
    const waiting = page.locator('#more-21'), ready = page.locator('#more-31');
    assert.ok(await waiting.isVisible() && await ready.isVisible());
    const native = page.locator('#inbox-groups > section[aria-label]');
    assert.equal(await native.locator('button:visible').count(), 2);
    await page.addStyleTag({ content: '.filtered-out { display: none }' });
    const first = native.first().locator('[role="listitem"]').first();
    await first.evaluate((row) => row.classList.add('filtered-out'));
    await inboxCards(links(31));
    await first.evaluate((row) => row.classList.remove('filtered-out'));
    await inboxCards(links(21, 31));
    await inbox.getByRole('button', { name: /^Waiting/ }).click();
    await ready.waitFor({ state: 'hidden' });
    await waiting.click();
    await inboxCards(links(21, 22), true);
    await inbox.getByText('2 of 3 loaded').waitFor();
    await inbox.getByRole('button', { name: 'GitHub view' }).click();
    assert.equal(await native.locator('a:visible').count(), 3);
    assert.ok(await ready.isVisible());
    await inbox.getByRole('button', { name: 'Cards', exact: true }).click();
    await waiting.click();
    await inboxCards(links(21, 22, 23), true);
    assert.equal(await waiting.count(), 0);
    await inbox.getByRole('button', { name: /^Waiting/ }).click();
    await ready.waitFor();
    await inboxCards(links(21, 22, 23, 31), true);
    assert.equal(await native.locator('a:visible').count(), 0);
    await inbox.getByRole('button', { name: 'GitHub view' }).click();
    assert.equal(await native.locator('a:visible').count(), 4);
    await inbox.getByRole('button', { name: 'Cards', exact: true }).click();
    await inboxCards(links(21, 22, 23, 31), true);

    // Even if only the header is reused, it must not inherit a stale mask.
    await native.last().evaluate((section) => {
      const fresh = document.createElement('section');
      fresh.setAttribute('aria-label', section.getAttribute('aria-label'));
      fresh.dataset.testid = section.dataset.testid;
      fresh.appendChild(section.firstElementChild.cloneNode(true));
      section.replaceWith(fresh);
    });
    await inboxCards(links(21, 22, 23), true);
    await native.last().getByRole('heading', { name: 'Ready to merge' }).waitFor();
    await native.last().evaluate((node, html) => { node.outerHTML = html; }, section('Ready to merge', 31));
    await inboxCards(links(21, 22, 23, 31), true);

    // A page update can copy the hidden header before dropping the last row.
    await page.locator('#inbox-groups').evaluate((root) => {
      const copy = root.querySelector('section[aria-label="Ready to merge"]').cloneNode(true);
      copy.querySelector('[role="list"]').remove();
      copy.querySelector('h2').innerHTML = '<button aria-expanded="false">Expand Ready to merge</button>';
      root.replaceChildren(copy);
    });
    await inbox.waitFor({ state: 'detached' });
    await page.getByRole('button', { name: 'Expand Ready to merge' }).waitFor();
    assert.equal(await page.locator('[data-fl-inbox-source],[data-fl-inbox-more]').count(), 0);
  });

  await t.test('handles flat Inbox sections while preserving unfamiliar content', async () => {
    await page.goto(here + '/pulls/inbox');
    const inbox = page.locator('[data-forklight="inbox"]');
    await inbox.waitFor();
    await page.locator('#inbox-groups').evaluate((root) => {
      root.innerHTML = '<h2>Needs your teams’ review 1</h2><ul><li>' +
        '<a href="/river/atlas/pull/55">#55</a><h3><a href="/river/atlas/pull/55">Review 3/5 floors</a></h3>' +
        '<span>5/5</span><span>Awaiting approval</span></li></ul>' +
        '<h2>Waiting for review or checks 1</h2><ul><li><a href="/river/atlas/pull/77">Keep waiting</a></li></ul>' +
        '<section><summary aria-expanded="false">Ready to merge 3</summary></section>' +
        '<section id="other"><h2>Other queue</h2><a href="/river/cinema/pull/88">Unrelated PR</a></section>';
    });
    const cards = inbox.locator('[data-fl-card]');
    await inbox.getByRole('link', { name: 'Review 3/5 floors' }).waitFor();
    assert.equal(await cards.count(), 2);
    assert.match(await cards.first().innerText(), /5\/5/);
    assert.equal(await page.locator('#other').isVisible(), true);
    assert.equal(await page.locator('#inbox-groups summary').isVisible(), true);
    assert.equal(await inbox.getByText(/partly loaded/).isVisible(), true);
    await inbox.getByRole('button', { name: /^Ready/ }).click();
    assert.equal(await cards.count(), 0);
    await inbox.getByRole('button', { name: 'Show all' }).click();
    assert.equal(await cards.count(), 2);
    await page.goto(here + '/pulls?q=is%3Apr');
    await settle();
    assert.equal(await inbox.count(), 0);
    assert.equal(await page.locator('#inbox-groups li:visible').count(), 4);
  });

  await t.test('recovers after GitHub hides and restores every Inbox row', async () => {
    await page.goto(here + '/pulls/inbox');
    await inboxCards(allInbox);
    const toggleRows = (hidden) => page.locator('#inbox-groups li').evaluateAll((rows, value) => {
      for (const row of rows) row.hidden = value;
    }, hidden);
    await toggleRows(true);
    await inboxCards([]);
    assert.ok(await page.locator('#inbox-repo-filter').isVisible());
    await toggleRows(false);
    await inboxCards(allInbox);
    assert.equal(await inbox.count(), 1);
    assert.equal(await page.locator('#inbox-groups li:visible').count(), 0);
    const row = page.locator('#inbox-waiting + ul li').first();
    await row.evaluate((el) => {
      el.querySelector('h3').style.display = 'inline';
      el.style.display = 'none';
    });
    await inboxCards(allInbox.filter((ref) => !ref.endsWith('/18')));
    await row.evaluate((el) => { el.style.display = ''; });
    await inboxCards(allInbox);
    await page.locator('#inbox-needs-action').evaluate((heading) => {
      const style = document.createElement('style');
      style.textContent = '.d-none{display:none!important}';
      document.head.append(style);
      heading.closest('section').classList.add('d-none');
    });
    await inboxCards(allInbox.slice(1));
    await page.locator('#inbox-needs-action').evaluate((heading) => {
      heading.closest('section').classList.remove('d-none');
    });
    await inboxCards(allInbox);
  });

  await t.test('waits for the Inbox heading on the shared dashboard route', async () => {
    await page.goto(here + '/pulls');
    await inboxCards(allInbox);
    const heading = page.locator('main h1');
    await heading.evaluate((el) => { el.firstChild.data = 'Saved view'; });
    await inbox.waitFor({ state: 'detached' });
    await heading.evaluate((el) => { el.firstChild.data = 'Inbox'; });
    await inboxCards(allInbox);
  });

  await t.test('keeps row controls out of Inbox headings and preserves unknown queues', async () => {
    await page.goto(here + '/pulls/inbox');
    await inboxCards(allInbox);
    await page.locator('#inbox-groups').evaluate((root) => {
      root.innerHTML = '<ul><li><h2>Waiting for review or checks 2</h2><ul>' +
        '<li><a href="/river/atlas/pull/51">Set the page size</a>' +
        '<button aria-expanded="false">Ready to merge</button>' +
        '<ul><li><a href="/river/atlas/pull/51#issuecomment-1">A comment</a>' +
        '<button aria-expanded="false">More actions</button></li></ul></li>' +
        '<li><a href="/river/atlas/pull/52">Queue another export</a><h4>Needs action</h4></li>' +
        '</ul></li></ul>' +
        '<section><h2>Ready to merge 2</h2>' +
        '<div><h3><a href="/river/atlas/pull/53">Show notes</a></h3><time>Yesterday</time><button>Needs action</button></div>' +
        '<div><a href="/river/atlas/pull/54">Create a copy</a></div></section>' +
        '<article><button>Needs action 1</button><div><a href="/river/atlas/pull/56">Check filters</a></div></article>' +
        '<section id="other"><h2>Other queue</h2><article><a href="/river/atlas/pull/55">Unrelated</a>' +
        '<button aria-label="Ready to merge"></button></article></section>';
    });
    const waiting = ['/river/atlas/pull/51', '/river/atlas/pull/52'];
    const ready = ['/river/atlas/pull/53', '/river/atlas/pull/54'];
    await inboxCards([...waiting, ...ready, '/river/atlas/pull/56']);
    await inbox.getByRole('button', { name: /^Waiting/ }).click();
    await inboxCards(waiting);
    await inbox.getByRole('button', { name: /^Ready/ }).click();
    await inboxCards(ready);
    assert.equal(await page.locator('#other').isVisible(), true);
    await inbox.getByRole('button', { name: 'GitHub view' }).click();
    assert.equal(await page.locator('#inbox-groups a:visible').count(), 7);
    await inbox.getByRole('button', { name: 'Cards', exact: true }).click();
  });

  await t.test('keeps uncounted group buttons when a list item wraps several pulls', async () => {
    await page.goto(here + '/pulls/inbox');
    await inboxCards(allInbox);
    await page.locator('#inbox-groups').evaluate((root) => {
      root.innerHTML = '<ul><li><button aria-expanded="true">Ready to merge</button>' +
        '<div><a href="/river/atlas/pull/71">Export layer</a></div>' +
        '<div><a href="/river/atlas/pull/74">Import notes</a></div></li></ul>';
    });
    await inboxCards(['/river/atlas/pull/71', '/river/atlas/pull/74']);
    await inbox.getByRole('button', { name: /^Ready\D*2\b/ }).waitFor();
  });

  await t.test('does not combine adjacent sections headed by plain buttons', async () => {
    await page.goto(here + '/pulls/inbox');
    await inboxCards(allInbox);
    await page.locator('#inbox-groups').evaluate((root) => {
      root.innerHTML = '<section>' +
        '<button>Needs action 1</button><ul><li><a href="/river/atlas/pull/72">Repair index</a></li></ul>' +
        '<button>Ready to merge 1</button><ul><li><a href="/river/atlas/pull/73">Update notes</a></li></ul>' +
        '</section>';
    });
    await inboxCards(['/river/atlas/pull/72', '/river/atlas/pull/73']);
    await inbox.getByRole('button', { name: /^Ready/ }).click();
    await inboxCards(['/river/atlas/pull/73']);
  });

  await t.test('recognizes an initially empty Inbox filled without adding elements', async () => {
    for (const mode of ['text', 'href']) {
      await page.goto(here + '/pulls/inbox?fixture=inbox-' + mode);
      await trigger.waitFor();
      await settle();
      await inboxCards([]);
      const link = page.locator('#inbox-groups li:not([hidden]) h3 a');
      assert.ok(await page.locator('#inbox-groups li:not([hidden])').isVisible());
      const href = mode === 'text' ? '/river/cinema/pull/22' : '/world/patch/pull/23';
      await link.evaluate((el, { mode, href }) => {
        if (mode === 'text') el.firstChild.data = 'Restore deferred preview';
        else el.setAttribute('href', href);
      }, { mode, href });
      await inboxCards([href]);
      assert.equal(await inbox.count(), 1);
      assert.equal(await page.locator('#inbox-groups li:visible').count(), 0);
      assert.equal(await inbox.getByRole('searchbox').inputValue(), '');
    }
  });

  await t.test('keeps the focused PR or search field while the Inbox changes', async () => {
    await page.goto(here + '/pulls/inbox');
    await inboxCards(allInbox);
    const title = inbox.getByRole('link', { name: 'Fix tile cache eviction' });
    const assertFocused = async (locator) =>
      assert.ok(await locator.evaluate((el) => el.matches(':focus') && el.getRootNode().activeElement === el));
    await title.focus();
    await page.locator('#inbox-needs-action + ul li .meta span:nth-child(3)').evaluate((el) => {
      el.firstChild.data = '3/4 checks passing';
    });
    await inbox.getByText('3/4').waitFor();
    await assertFocused(title);
    await page.locator('#inbox-waiting + ul li').first().evaluate((el) => {
      el.querySelector('h3 a').firstChild.data = 'Add frame step shortcut';
      el.querySelector('.meta span:nth-child(2)').firstChild.data = 'Awaiting approval';
    });
    await inbox.getByRole('link', { name: 'Add frame step shortcut' }).waitFor();
    await inbox.getByText('Awaiting approval').waitFor();
    await assertFocused(title);
    const waiting = inbox.getByRole('link', { name: 'Add frame step shortcut' });
    const lead = page.locator('#inbox-needs-action + ul li');
    await waiting.focus();
    await lead.evaluate((el) => { el.hidden = true; });
    await inboxCards(allInbox.slice(1));
    await assertFocused(waiting);
    const search = inbox.getByRole('searchbox', { name: 'Filter pull requests' });
    await search.fill('route');
    await lead.evaluate((el) => {
      el.hidden = false;
      el.querySelector('.meta span:nth-child(3)').firstChild.data = '2/4 checks passing';
    });
    await page.locator('section[aria-labelledby="inbox-needs-action"]').waitFor({ state: 'hidden' });
    await assertFocused(search);
    await inboxCards(['/world/patch/pull/7']);
    await page.locator('#inbox-waiting + ul li').nth(1).evaluate((el) => {
      el.querySelector('h3 a').firstChild.data = 'Normalize route cache headers';
      el.querySelector('.meta span:nth-child(3)').firstChild.data = '1/1 checks passing';
    });
    await inbox.getByRole('link', { name: 'Normalize route cache headers' }).waitFor();
    await inbox.getByText('1/1').waitFor();
    await assertFocused(search);
    assert.equal(await search.inputValue(), 'route');
  });

  await t.test('sorts Inbox cards inside groups and filters by exact repository locally', async () => {
    await page.setViewportSize({ width: 1220, height: 840 });
    await page.goto(here + '/pulls/inbox');
    await inboxCards(allInbox);
    const [na, w18, w7, r15] = allInbox;
    const w9 = '/river/atlas-docs/pull/9';
    const githubOrder = [na, w18, w7, w9, r15];
    const order = (want) => inboxCards(want, true);

    await page.evaluate(() => {
      const list = document.querySelector('#inbox-waiting + ul');
      const [first, second] = list.querySelectorAll('li');
      first.querySelector('.meta').insertAdjacentHTML('beforeend', '<relative-time datetime="2026-01-01T12:00:00Z">3 days ago</relative-time>');
      second.querySelector('.meta').insertAdjacentHTML('beforeend', '<relative-time datetime="2026-01-03T12:00:00Z">1 day ago</relative-time>');
      list.insertAdjacentHTML('beforeend', '<li><h3><a href="/river/atlas-docs/pull/9">Audit route cache</a></h3>' +
        '<div class="meta"><span>river/atlas-docs</span><span>Review required</span><span>1/1 checks passing</span>' +
        '<a href="/river/atlas-docs/pull/9#issuecomment-909">1 comment</a><time datetime="2026-01-02T12:00:00Z">2 days ago</time></div></li>');
      document.querySelector('#inbox-waiting span').textContent = '3';
    });
    const sort = inbox.getByRole('combobox', { name: 'Sort pull requests' });
    const search = inbox.getByRole('searchbox', { name: 'Filter pull requests' });
    const needs = inbox.getByRole('button', { name: /^Needs action/ });
    const clearRepo = inbox.getByRole('button', { name: 'Clear repository' });
    const clearFilters = inbox.getByRole('button', { name: 'Clear filters' });
    const repoBtn = inbox.locator('[data-fl-card] button.inbox-repo').first();
    await sort.waitFor({ state: 'visible' });
    assert.equal(await sort.inputValue(), 'github');
    await order(githubOrder);
    await showPopup();
    const storedBefore = await popup.evaluate(() => chrome.storage.local.get(null));

    const repoOrder = [na, w9, w18, w7, r15];
    for (const [mode, want] of [
      ['comments', [na, w7, w18, w9, r15]], ['repo', repoOrder],
      ['newest', [na, w7, w9, w18, r15]], ['oldest', [na, w18, w9, w7, r15]], ['github', githubOrder],
    ]) {
      await sort.selectOption(mode);
      await order(want);
    }

    await sort.selectOption('newest');
    await inbox.getByRole('button', { name: 'river/cinema', exact: true }).click();
    await order([w18]);
    assert.equal(await clearRepo.getAttribute('aria-label'), 'Clear repository filter for river/cinema');
    assert.ok(await clearRepo.evaluate((el) => el.matches(':focus')));
    await page.evaluate(() => {
      const list = document.querySelector('#inbox-waiting + ul');
      list.insertAdjacentHTML('beforeend', '<li><h3><a href="/river/cinema/pull/19">Add a seek preview</a></h3>' +
        '<div class="meta"><time datetime="2026-01-02T18:00:00Z">2 days ago</time></div></li>');
      document.querySelector('#inbox-waiting span').textContent = '4';
    });
    const w19 = '/river/cinema/pull/19';
    await order([w19, w18]);
    await page.evaluate(() => {
      document.querySelector('#inbox-waiting + ul relative-time').setAttribute('datetime', '2026-01-04T11:00:00Z');
    });
    await order([w18, w19]);
    await page.evaluate(() => {
      document.querySelector('#inbox-waiting + ul li:last-child').remove();
      document.querySelector('#inbox-waiting span').textContent = '3';
    });
    await order([w18]);
    await clearRepo.click();
    await sort.selectOption('repo');
    await order(repoOrder);
    await search.fill('cache');
    await order([na, w9, r15]);
    await needs.click();
    assert.equal((await repoBtn.textContent()).trim(), 'river/atlas');
    await repoBtn.click();
    assert.equal(await needs.getAttribute('aria-pressed'), 'true');
    assert.equal(await search.inputValue(), 'cache');
    await clearRepo.waitFor({ state: 'visible' });
    await showPopup();
    assert.deepEqual(await popup.evaluate(() => chrome.storage.local.get(null)), storedBefore);
    await needs.click();
    await order([na, r15]);
    await clearRepo.click();
    await clearRepo.waitFor({ state: 'hidden' });
    assert.equal(await search.inputValue(), 'cache');
    await order([na, w9, r15]);
    await repoBtn.click();
    await needs.click();
    await clearRepo.click();
    await clearRepo.waitFor({ state: 'hidden' });
    assert.equal(await needs.getAttribute('aria-pressed'), 'true');
    assert.equal(await search.inputValue(), 'cache');
    await needs.click();
    for (const resetBy of [() => clearFilters.click(), () => search.press('Escape')]) {
      await search.fill('cache');
      await needs.click();
      await repoBtn.click();
      await resetBy();
      await clearRepo.waitFor({ state: 'hidden' });
      assert.equal(await needs.getAttribute('aria-pressed'), 'false');
      assert.equal(await search.inputValue(), '');
      assert.equal(await sort.inputValue(), 'repo');
      await order(repoOrder);
    }

    await page.setViewportSize({ width: 372, height: 785 });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 372);
    assert.ok(await sort.evaluate((el) => { const r = el.getBoundingClientRect(); return r.left >= 0 && r.right <= window.innerWidth + 1; }));
    await showPopup();
    await popup.getByRole('button', { name: 'Settings' }).click();
    await popup.getByRole('switch', { name: 'Pull request filters' }).click();
    await inbox.waitFor({ state: 'detached' });
    assert.equal(await page.locator('#inbox-groups li:visible').count(), 5);
    await popup.getByRole('button', { name: 'Reset settings' }).click();
    await inbox.waitFor({ state: 'visible' });
    assert.equal(await sort.inputValue(), 'github');
    await clearRepo.waitFor({ state: 'hidden' });
    await order(githubOrder);
    assert.deepEqual(extras, []);
    await page.setViewportSize({ width: 1220, height: 840 });
  });

  await t.test('toggles compact PR inbox rows and persists across reloads', async () => {
    await page.setViewportSize({ width: 1220, height: 840 });
    await page.goto(here + '/pulls/inbox');
    await inboxCards(allInbox);
    const compact = inbox.getByRole('button', { name: 'Compact rows', exact: true });
    const waiting = inbox.getByRole('button', { name: /^Waiting/ });
    const search = inbox.getByRole('searchbox', { name: 'Filter pull requests' });
    const sort = inbox.getByRole('combobox', { name: 'Sort pull requests' });
    const waitPressed = (v) => inbox.locator(`.inbox-compact[aria-pressed="${v}"]`).waitFor();
    const waitOrder = (want) => inboxCards(want, true);
    const boxes = () => inbox.locator('[data-fl-card]:visible').evaluateAll((els) =>
      els.map((el) => el.getBoundingClientRect().toJSON()));
    const controls = async () => [await waiting.getAttribute('aria-pressed'), await search.inputValue(), await sort.inputValue()];

    await compact.waitFor({ state: 'visible' });
    assert.equal(await compact.getAttribute('aria-pressed'), 'false');
    await showPopup();
    const storedBefore = await popup.evaluate(() => chrome.storage.local.get(null));
    assert.ok(storedBefore.inboxCompact === undefined || storedBefore.inboxCompact === false);
    const waitingComments = ['/world/patch/pull/7', '/river/cinema/pull/18'];
    await waiting.click(); await search.fill('review'); await sort.selectOption('comments');
    await waitOrder(waitingComments);
    const normal = await boxes();
    await compact.click(); await waitPressed('true');
    const dense = await boxes();
    assert.ok(normal.length === 2 && dense.length === 2 && dense[0].height < normal[0].height && dense[1].top >= dense[0].bottom - 1);
    assert.deepEqual(await controls(), ['true', 'review', 'comments']);
    await waitOrder(waitingComments);
    await showPopup();
    assert.deepEqual(await popup.evaluate(() => chrome.storage.local.get(null)), { ...storedBefore, inboxCompact: true });

    await inbox.getByRole('button', { name: 'river/cinema', exact: true }).click();
    await waitOrder([waitingComments[1]]);
    await compact.press('Space');
    await waitPressed('false');
    await waitOrder([waitingComments[1]]);
    assert.deepEqual(await controls(), ['true', 'review', 'comments']);
    await popup.waitForFunction(async () => (await chrome.storage.local.get('inboxCompact')).inboxCompact === false);
    await compact.press('Enter');
    await waitPressed('true');
    await popup.waitForFunction(async () => (await chrome.storage.local.get('inboxCompact')).inboxCompact === true);
    await page.reload();
    await inboxCards(allInbox); await waitPressed('true');
    const reloaded = await boxes();
    assert.ok(reloaded.length === 4 && reloaded[1].height < normal[1].height && reloaded[2].top >= reloaded[1].bottom - 1);
    assert.deepEqual(await controls(), ['false', '', 'github']);
    await page.setViewportSize({ width: 372, height: 785 });
    await inboxCards(allInbox); await compact.waitFor({ state: 'visible' });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 372);
    assert.equal(await inbox.locator('[data-fl-card]').evaluateAll((els) => els.filter((el) => { const r = el.getBoundingClientRect(); return r.left < 0 || r.right > window.innerWidth + 1; }).length), 0);
    assert.ok(await compact.evaluate((el) => { const r = el.getBoundingClientRect(); return r.left >= 0 && r.right <= window.innerWidth + 1; }));
    await inbox.getByRole('button', { name: 'GitHub view' }).click();
    await inboxCards([]); assert.equal(await compact.count(), 0); assert.equal(await page.locator('#inbox-groups li:visible').count(), 4);
    await inbox.getByRole('button', { name: 'Cards' }).click();
    await inboxCards(allInbox); assert.equal(await page.locator('#inbox-groups li:visible').count(), 0); await waitPressed('true');

    await showPopup();
    await popup.getByRole('button', { name: 'Settings' }).click();
    await popup.getByRole('button', { name: 'Reset settings' }).click();
    await waitPressed('false'); await waitOrder(allInbox);
    assert.deepEqual(await controls(), ['false', '', 'github']);
    const { inboxCompact: after, ...restAfter } = await popup.evaluate(() => chrome.storage.local.get(null));
    const { inboxCompact: _before, ...restBefore } = storedBefore;
    assert.ok(after === undefined || after === false);
    assert.deepEqual(restAfter, restBefore);
    await page.setViewportSize({ width: 1220, height: 840 });
  });

  await t.test('supports keyboard browsing in PR inbox Cards mode', async () => {
    await page.setViewportSize({ width: 1220, height: 840 });
    await page.goto(here + '/pulls/inbox');
    await inboxCards(allInbox, true);
    const navigations = [];
    const onRequest = (req) => {
      if (req.isNavigationRequest() && req.frame() === page.mainFrame()) navigations.push(new URL(req.url()).pathname);
    };
    const search = inbox.getByRole('searchbox', { name: 'Filter pull requests' });
    const sort = inbox.getByRole('combobox', { name: 'Sort pull requests' });
    const focused = () => inbox.evaluate((host) => {
      const el = host.shadowRoot?.activeElement;
      if (!el?.matches(':focus')) return null;
      return el.matches('a.inbox-title') ? new URL(el.getAttribute('href'), location.origin).pathname
        : el.getAttribute('aria-label') === 'Filter pull requests' ? 'search' : el.tagName;
    });
    const composing = (key) => inbox.evaluate((host, k) => host.shadowRoot.activeElement.dispatchEvent(
      new KeyboardEvent('keydown', { key: k, bubbles: true, composed: true, cancelable: true, isComposing: true })
    ), key);
    page.on('request', onRequest);
    try {
      await search.fill('cache');
      await inboxCards(['/river/atlas/pull/12', '/river/atlas/pull/15'], true);
      for (const key of ['Control+ArrowDown', 'Shift+ArrowUp']) await page.keyboard.press(key);
      await composing('ArrowDown');
      assert.equal(await focused(), 'search');
      await page.keyboard.press('ArrowDown');
      assert.equal(await focused(), '/river/atlas/pull/12');
      for (const key of ['Shift+ArrowDown', 'Control+ArrowUp']) await page.keyboard.press(key);
      await composing('ArrowUp');
      assert.equal(await focused(), '/river/atlas/pull/12');
      await page.keyboard.press('ArrowDown'); assert.equal(await focused(), '/river/atlas/pull/15');
      await page.keyboard.press('ArrowUp'); assert.equal(await focused(), '/river/atlas/pull/12');
      await page.keyboard.down('Escape');
      await page.keyboard.down('Escape');
      await page.keyboard.up('Escape');
      assert.equal(await focused(), 'search');
      assert.equal(await search.inputValue(), 'cache');
      await page.keyboard.press('ArrowUp'); assert.equal(await focused(), '/river/atlas/pull/15');
      await page.keyboard.press('Escape');
      await page.keyboard.press('Escape');
      assert.equal(await search.inputValue(), '');
      await inbox.getByRole('button', { name: /^Waiting/ }).click();
      await search.fill(''); await sort.selectOption('comments');
      await inboxCards(['/world/patch/pull/7', '/river/cinema/pull/18'], true);
      await search.focus();
      await page.keyboard.press('ArrowDown'); assert.equal(await focused(), '/world/patch/pull/7');
      await page.keyboard.press('ArrowDown'); assert.equal(await focused(), '/river/cinema/pull/18');
      await search.fill(here + '/world/patch/pull/7/files#diff-aaa');
      await inboxCards(['/world/patch/pull/7'], true);
      await page.keyboard.press('ArrowDown'); assert.equal(await focused(), '/world/patch/pull/7');
      assert.deepEqual(navigations, []);
      await Promise.all([page.waitForURL(here + '/world/patch/pull/7'), page.keyboard.press('Enter')]);
      assert.deepEqual(navigations, ['/world/patch/pull/7']);
    } finally { page.off('request', onRequest); }
  });

  await t.test('keeps keyboard focus visible when GitHub reorders or removes a result', async () => {
    await page.setViewportSize({ width: 430, height: 400 });
    await page.goto(here + '/pulls/inbox');
    await inboxCards(allInbox);
    await inbox.getByRole('button', { name: /^Waiting/ }).click();
    const search = inbox.getByRole('searchbox');
    const inView = (locator) => locator.evaluate((el) => {
      const rect = el.getBoundingClientRect();
      return el.matches(':focus') && rect.top >= 0 && rect.bottom <= innerHeight;
    });
    await search.press('ArrowDown');
    const target = inbox.getByRole('link', { name: 'Add keyboard seek shortcut' });
    assert.ok(await inView(target));
    const inserted = await page.locator('#inbox-waiting + ul').evaluate((list) => {
      const paths = Array.from({ length: 9 }, (_, i) => '/river/cinema/pull/' + (30 + i));
      list.insertAdjacentHTML('afterbegin', paths.map((path) =>
        '<li><h3><a href="' + path + '">Update timeline</a></h3></li>').join(''));
      return paths;
    });
    await inboxCards([...inserted, ...allInbox.slice(1, 3)], true);
    assert.ok(await inView(target));
    await page.locator('#inbox-waiting + ul li').nth(inserted.length).evaluate((li) => li.remove());
    await inboxCards([...inserted, allInbox[2]], true);
    assert.ok(await inView(search));
    await page.setViewportSize({ width: 1220, height: 840 });
  });

  await t.test('does not activate on login pages or unrelated sites', async () => {
    for (const url of [
      here + '/login',
      here + '/login?return_to=%2Friver',
      here + '/session?return_to=%2F',
      here + '/sessions/two-factor',
      here + '/auth',
      here + '/logout',
      here + '/settings',
      here + '/settings/tokens',
      here + '/river/project/settings',
      here + '/river/project/settings?tab=help',
      here + '/river/project/settings/options',
      'https://example.org/river',
    ]) {
      await page.goto(url);
      await settle();
      assert.equal(await page.locator('[data-forklight]').count(), 0);
      if ([here + '/settings/tokens', here + '/session?return_to=%2F', 'https://example.org/river'].includes(url)) {
        await showPopup();
        await popup.getByText('Open GitHub to use Forklight').waitFor();
        assert.equal(await popup.getByText('river/atlas').count(), 0);
        assert.equal(await popup.getByText('Pinned repositories').count(), 0);
      }
    }
    await page.goto(here + '/river/settings-helper/pulls');
    await trigger.waitFor();
    const a = page.locator('[data-forklight="pull-bar"]').getByRole('link', { name: 'Approved' });
    await a.waitFor();
    assert.equal(new URL(await a.getAttribute('href')).pathname, '/river/settings-helper/pulls');
    assert.deepEqual(extras, []);
    assert.deepEqual(errors, []);
  });
});
