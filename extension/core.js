(() => {
  'use strict';

  const host = 'https://github.com';
  const accents = {
    mint: ['#08745f', '#59e0b0'],
    sky: ['#0969da', '#77baff'],
    iris: ['#7149ca', '#b8a1ff'],
    rose: ['#b62b67', '#ff92b5'],
    amber: ['#915300', '#ffc267'],
  };
  const defaults = {
    enabled: true,
    navigation: true,
    identity: true,
    repositories: true,
    startView: 'all',
    cards: true,
    pulls: true,
    inboxCards: true,
    inboxCompact: false,
    skin: 'native',
    accent: 'mint',
  };
  const themes = ['native', 'oled', 'glass'];
  const repoViews = [
    ['all', 'All', null, 'Every repository on this page'],
    ['public', 'Public', 'globe', 'Public repositories excluding forks'],
    ['private', 'Private', 'lock', 'Private repositories, including private forks'],
    ['fork', 'Forks', 'fork', 'All forks, including private forks'],
    ['original', 'Originals', 'repo', 'All repositories that are not forks, including private projects'],
  ];
  const preferenceKeys = [...Object.keys(defaults), 'originalsFirst'];
  const filters = [
    ['open', 'Open', 'pr', 'is:open'],
    ['waiting', 'Awaiting review', 'clock', 'is:open draft:false review:none'],
    ['changes', 'Changes requested', 'changes', 'is:open review:changes_requested'],
    ['approved', 'Approved', 'check', 'is:open review:approved'],
    ['merged', 'Merged', 'merge', 'is:merged'],
    ['closed', 'Closed unmerged', 'closed', 'is:closed is:unmerged'],
  ];

  function login(value) {
    return typeof value === 'string' && /^[a-z0-9][a-z0-9_-]{0,99}$/i.test(value) ? value : '';
  }

  function slug(value) {
    if (typeof value !== 'string') return '';
    const parts = value.split('/');
    return parts.length === 2 &&
      login(parts[0]) &&
      /^[a-z0-9._-]{1,100}$/i.test(parts[1]) &&
      !['.', '..'].includes(parts[1])
      ? value
      : '';
  }

  function safePage(url) {
    return (
      url.origin === host &&
      !/^\/(login|sessions?|settings|account|signup|password_reset|auth|logout)(\/|$)/i.test(url.pathname) &&
      !/\/(settings|installations)(\/|$)/i.test(url.pathname)
    );
  }

  function context(doc, url) {
    if (!safePage(url)) return { account: '', repository: '', active: false };
    const meta = (name) => doc.head.querySelector('meta[name="' + name + '"]')?.content;
    const account = login(meta('user-login'));
    const nwo = slug(meta('octolytics-dimension-repository_nwo'));
    const path = url.pathname.split('/').slice(1, 3).join('/');
    const repository = path.toLowerCase() === nwo.toLowerCase() ? nwo : '';
    const parent =
      repository && meta('octolytics-dimension-repository_is_fork') === 'true'
        ? slug(meta('octolytics-dimension-repository_network_root_nwo'))
        : '';
    return { account, repository, parent, active: true };
  }

  function contributions(repo, owner) {
    if (!slug(repo) || !login(owner)) throw new Error('Invalid contribution filter');
    const q = 'is:pr author:' + owner;
    return host + '/' + repo + '/pulls?' + new URLSearchParams({ q });
  }

  function pullsUrl(key, repo = '') {
    const filter = filters.find(([id]) => id === key);
    if (!filter || (repo && !slug(repo))) throw new Error('Invalid pull request view');
    const prefix = repo ? '/' + repo + '/pulls' : '/pulls';
    const query = ['is:pr', repo ? '' : 'author:@me', filter[3]].filter(Boolean).join(' ');
    return host + prefix + '?' + new URLSearchParams({ q: query });
  }

  function parsePrefs(raw) {
    const prefs = { ...defaults };
    for (const key of Object.keys(defaults)) {
      const value = raw[key];
      if (typeof defaults[key] === 'boolean' && typeof value === 'boolean') prefs[key] = value;
    }
    if (repoViews.some(([key]) => key === raw.startView)) prefs.startView = raw.startView;
    else if (raw.originalsFirst === true) prefs.startView = 'original';
    if (themes.includes(raw.skin)) prefs.skin = raw.skin;
    if (typeof raw.accent === 'string' && Object.hasOwn(accents, raw.accent)) prefs.accent = raw.accent;
    return prefs;
  }

  // One key per pin lets two open tabs update different repos without a read / modify / write race.
  const pinPrefix = (account) => 'pin:' + (login(account).toLowerCase() || '@signed-out') + '/';
  function pinKey(account, repo) {
    if (!slug(repo)) throw new Error('Invalid repository');
    return pinPrefix(account) + repo.toLowerCase();
  }
  function parsePins(raw, account) {
    const prefix = pinPrefix(account);
    return Object.keys(raw)
      .filter((k) => k.startsWith(prefix) && slug(raw[k]) && k === pinKey(account, raw[k]))
      .map((k) => raw[k])
      .sort((a, b) => a.localeCompare(b));
  }
  async function state(account) {
    const raw = await chrome.storage.local.get(null);
    return { prefs: parsePrefs(raw), pins: parsePins(raw, account) };
  }
  function setPin(account, repo, on) {
    const key = pinKey(account, repo);
    return on ? chrome.storage.local.set({ [key]: repo }) : chrome.storage.local.remove(key);
  }

  const api = {
    host,
    accents,
    defaults,
    preferenceKeys,
    repoViews,
    themes,
    filters,
    login,
    slug,
    context,
    safePage,
    pullsUrl,
    contributions,
    parsePrefs,
    parsePins,
    pinKey,
    state,
    setPin,
  };
  globalThis.Forklight = api;
  if (typeof module === 'object') module.exports = api;
})();
