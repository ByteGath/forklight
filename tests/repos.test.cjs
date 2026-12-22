'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const repos = require('../extension/repos.js');

test('exposes API on globalThis and module.exports', () => {
  assert.equal(globalThis.ForklightRepos, repos);
  assert.equal(typeof repos.findList, 'function');
  assert.equal(typeof repos.matches, 'function');
  assert.equal(typeof repos.parseRepoSlug, 'function');
});

test('parseRepoSlug accepts valid relative and https://github.com repo paths', () => {
  assert.equal(repos.parseRepoSlug('/octocat/Spoon-Knife'), 'octocat/Spoon-Knife');
  assert.equal(repos.parseRepoSlug('/octokit/webhooks.js/'), 'octokit/webhooks.js');
  assert.equal(repos.parseRepoSlug('https://github.com/octocat/Hello-World'), 'octocat/Hello-World');
  assert.equal(repos.parseRepoSlug('https://github.com:443/octocat/Hello-World'), 'octocat/Hello-World');
  assert.equal(repos.parseRepoSlug(' /org_1/.github '), 'org_1/.github');
});

test('parseRepoSlug rejects invalid, reserved, query, credential, port, and non-https URLs', () => {
  const bad = [
    '',
    '#',
    '#anchor',
    '//github.com/a/b',
    'octocat/repo',
    '/octocat',
    '/octocat/repo/forks',
    '/octocat/repo/issues/1',
    '/octocat?tab=repositories',
    '/octocat/repo#readme',
    '/issues/123',
    '/orgs/octokit',
    '/settings/profile',
    '/topics/js',
    '/./repo',
    '/owner/..',
    '/owner/bad name',
    'http://github.com/octocat/repo',
    'https://www.github.com/octocat/repo',
    'https://evil.example/octocat/repo',
    'https://user:pass@github.com/octocat/repo',
    'https://github.com:8443/octocat/repo',
    'https://github.com/octocat/repo?foo=1',
    'https://github.com/octocat/repo#top',
    null,
    undefined,
    42,
  ];
  for (const input of bad) {
    assert.equal(repos.parseRepoSlug(input), null, `expected null for ${String(input)}`);
  }
});

test('matches filters by type and pinned flag', () => {
  const original = {
    slug: 'octocat/Hello-World',
    name: 'Hello-World',
    description: 'First repo',
    fork: false,
    parent: null,
    archived: false,
    visibility: 'public',
    language: 'JavaScript',
  };
  const combo = {
    slug: 'octocat/linguist',
    name: 'linguist',
    description: 'Language Savant',
    fork: true,
    parent: 'github-linguist/linguist',
    archived: true,
    visibility: 'private',
    language: 'Ruby',
  };

  assert.equal(repos.matches(original, { type: 'all', query: '', pinned: false }), true);
  assert.equal(repos.matches(original, { type: 'original', query: '', pinned: false }), true);
  assert.equal(repos.matches(original, { type: 'fork', query: '', pinned: false }), false);
  assert.equal(repos.matches(original, { type: 'archived', query: '', pinned: false }), false);
  assert.equal(repos.matches(original, { type: 'private', query: '', pinned: false }), false);
  assert.equal(repos.matches(original, { type: 'pinned', query: '', pinned: false }), false);
  assert.equal(repos.matches(original, { type: 'pinned', query: '', pinned: true }), true);

  assert.equal(repos.matches(combo, { type: 'original', query: '', pinned: true }), false);
  assert.equal(repos.matches(combo, { type: 'fork', query: '', pinned: false }), true);
  assert.equal(repos.matches(combo, { type: 'archived', query: '', pinned: false }), true);
  assert.equal(repos.matches(combo, { type: 'private', query: '', pinned: false }), true);
  assert.equal(repos.matches(combo, { type: 'pinned', query: '', pinned: true }), true);
  assert.equal(repos.matches(combo, { type: 'pinned', query: '', pinned: false }), false);

  assert.equal(repos.matches(original, { type: 'unknown' }), false);
  assert.equal(repos.matches(original, {}), true);
  assert.equal(repos.matches(null, { type: 'all' }), false);
});

test('Public excludes forks and requires public visibility even with a search applied', () => {
  const rows = [
    { name: 'short film', visibility: 'public', fork: false },
    { name: 'film library', visibility: 'public', fork: true },
    { name: 'film draft', visibility: 'private', fork: false },
    { name: 'film fork', visibility: 'private', fork: true },
    { name: 'film tools', visibility: 'internal', fork: false },
    { name: 'film unknown', fork: false },
    { name: 'public', visibility: 'public', fork: true },
  ];
  const names = (type) => rows.filter((row) => repos.matches(row, { type, query: 'film' })).map((r) => r.name);
  assert.deepEqual(names('original'), ['short film', 'film draft', 'film tools', 'film unknown']);
  assert.deepEqual(names('fork'), ['film library', 'film fork']);
  assert.deepEqual(names('public'), ['short film']);
  assert.deepEqual(names('private'), ['film draft', 'film fork']);
  assert.deepEqual(names('internal'), ['film tools']);
  assert.equal(names('all').length, 6);
});

test('matches searches name, parent, slug, description, and language', () => {
  const row = {
    slug: 'octocat/linguist',
    name: 'linguist',
    description: 'Language Savant helper',
    fork: true,
    parent: 'github-linguist/linguist',
    archived: false,
    visibility: 'public',
    language: 'Ruby',
  };

  assert.equal(repos.matches(row, { type: 'all', query: '  LINGUIST  ' }), true);
  assert.equal(repos.matches(row, { type: 'all', query: 'github-linguist' }), true);
  assert.equal(repos.matches(row, { type: 'all', query: 'octocat/linguist' }), true);
  assert.equal(repos.matches(row, { type: 'all', query: 'savant' }), true);
  assert.equal(repos.matches(row, { type: 'all', query: 'ruby' }), true);
  assert.equal(repos.matches(row, { type: 'all', query: 'github-linguist ruby' }), true);
  assert.equal(repos.matches(row, { type: 'all', query: 'linguistlanguage' }), false);
  assert.equal(repos.matches(row, { type: 'all', query: 'python' }), false);
  assert.equal(repos.matches(row, { type: 'fork', query: 'ruby' }), true);
  assert.equal(repos.matches(row, { type: 'original', query: 'ruby' }), false);
});
