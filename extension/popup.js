(async () => {
  'use strict';
  const F = globalThis.Forklight;
  const panel = globalThis.ForklightPanel(document.querySelector('main'), { popup: true });
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  let info;
  if (tab?.id) {
    try {
      info = await chrome.tabs.sendMessage(tab.id, { type: 'forklight:context' });
    } catch {
      // A non-GitHub tab, a protected route or a tab open before installation.
    }
  }
  const where = {
    active: info?.active === true,
    account: F.login(info?.account),
    repository: F.slug(info?.repository),
    parent: F.slug(info?.parent),
  };
  const dark = info?.dark ?? matchMedia('(prefers-color-scheme: dark)').matches;
  async function update() {
    // A missing content script does not imply a signed-out GitHub session.
    const state = where.active
      ? await F.state(where.account)
      : { prefs: F.parsePrefs(await chrome.storage.local.get(Object.keys(F.defaults))), pins: [] };
    panel.draw({ where, dark, ...state });
  }
  chrome.storage.onChanged.addListener((_, area) => {
    if (area === 'local') update();
  });
  await update();
})();
