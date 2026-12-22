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
  const body = pathname.endsWith('/pulls')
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
    await group('Archived').click();
    await names(['vault']);
    await selected('Archived');
    await bar.getByRole('searchbox').fill('nothing matches');
    await names([]);
    await bar.getByRole('button', { name: 'Clear' }).click();
    await names(['cinema', 'atlas', 'vault']);
    await selected('All');
    await bar.getByRole('searchbox').fill('python cinema');
    await names(['cinema']);
    await totals({ All: 1, Originals: 1, Forks: 0, Public: 1, Pinned: 0, Private: 0, Archived: 0 });
    await bar.getByRole('button', { name: 'Clear' }).click();
    await names(['cinema', 'atlas', 'vault']);
    await group('Public').click();
    await bar.getByRole('searchbox').fill('vault');
    await names([]);
    await totals({ All: 1, Originals: 1, Forks: 0, Public: 0, Pinned: 0, Private: 1, Archived: 1 });
    await group('Private').click();
    await names(['vault']);
    await bar.getByRole('button', { name: 'Clear' }).click();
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
    await group('All').click();
    await names(allMixed);
    await bar.getByRole('searchbox').fill('public');
    await names(['badge-public', 'decoy-repo']);
    await totals({ All: 2, Originals: 2, Forks: 0, Public: 1, Private: 0, Pinned: 0 });
    await group('Public').click();
    await names(['badge-public']);
    await group('Originals').click();
    await names(['badge-public', 'decoy-repo']);
    await bar.getByRole('button', { name: 'Clear' }).click();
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
