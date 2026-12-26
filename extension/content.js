(() => {
  'use strict';

  const F = globalThis.Forklight;
  const R = globalThis.ForklightRepos;
  const { el, icon, button, mount, appearance } = globalThis.ForklightUI;
  const html = document.documentElement;
  const scheme = matchMedia('(prefers-color-scheme: dark)');
  const pageContext = () => F.context(document, new URL(location.href));
  const pageAddress = () => location.href.split('#', 1)[0];
  const isDark = () => {
    const mode = html.dataset.colorMode;
    const dark = mode === 'dark' || (mode !== 'light' && scheme.matches);
    const theme = dark ? html.dataset.darkTheme : html.dataset.lightTheme;
    return theme ? theme.startsWith('dark') : dark;
  };

  let view,
    launcher,
    drawer,
    listBar,
    pullBar,
    inbox,
    previousURL,
    timer,
    revision = 0;
  let storageDirty = true;
  let pageFilter = null;
  const mounts = new Set();
  const board = globalThis.ForklightInbox;
  const watchInbox = board.observe(schedule);
  const layout = board.layoutChoices((patch) => chrome.storage.local.set(patch), reloadStorage);

  function reloadStorage() {
    storageDirty = true;
    refresh();
  }

  function paint(box) {
    appearance(box, view.prefs, view.prefs.skin === 'oled' || view.dark);
  }

  function owns(node) {
    return node.nodeType === 1 && node.hasAttribute('data-forklight');
  }

  function dispose() {
    watchInbox(null);
    inbox?.destroy();
    inbox = null;
    listBar?.visibility.disconnect();
    if (drawer?.dialog.open) drawer.dialog.close();
    for (const host of mounts) host.remove();
    mounts.clear();
    document.querySelectorAll('[data-fl-row],[data-fl-hidden]').forEach((row) => {
      delete row.dataset.flRow;
      delete row.dataset.flHidden;
    });
    delete html.dataset.flSkin;
    delete html.dataset.flTone;
    delete html.dataset.flNativeDark;
    delete html.dataset.flCards;
    html.style.removeProperty('--fl-site-accent');
    launcher = drawer = listBar = pullBar = null;
  }

  function create(kind, mode) {
    const unit = mount(kind, mode);
    paint(unit.box);
    mounts.add(unit.host);
    return unit;
  }

  function togglePanel() {
    if (!view?.prefs.enabled || !view.prefs.navigation || !pageContext().active) return;
    if (drawer?.dialog.open) {
      drawer.dialog.close();
      return;
    }
    if (!drawer?.host.isConnected) {
      const { host, box } = create('panel', 'closed');
      const dialog = el('dialog', { class: 'drawer', 'aria-label': 'Forklight' });
      box.before(dialog);
      dialog.append(box);
      const dismiss = () => dialog.close();
      const panel = globalThis.ForklightPanel(box, { dismiss });
      dialog.addEventListener('click', (e) => {
        if (e.target === dialog || e.target.closest('a')) dismiss();
      });
      dialog.addEventListener('close', () => launcher?.control.setAttribute('aria-expanded', 'false'));
      document.body.append(host);
      drawer = { host, dialog, panel };
    }
    drawer.panel.draw(view);
    drawer.view = view;
    drawer.dialog.showModal();
    launcher?.control.setAttribute('aria-expanded', 'true');
  }

  function addLauncher() {
    if (!view.prefs.navigation) return;
    const bar = [
      ...document.querySelectorAll(
        '.AppHeader-globalBar-end, header [data-testid="top-nav-right"], .Header .Header-item--full, header[data-marketing-header] [class*="topRow"]'
      ),
    ].find((item) => item.getClientRects().length);
    if (!launcher?.host.isConnected || launcher.host.parentNode !== (bar || document.body)) {
      launcher?.host.remove();
      const { host, box } = create('launcher');
      const control = el(
        'button',
        {
          type: 'button',
          class: 'trigger',
          'aria-label': 'Open Forklight',
          'aria-haspopup': 'dialog',
          'aria-expanded': false,
          click: togglePanel,
        },
        icon('logo', 19),
        el('span')
      );
      box.append(control);
      if (bar) bar.prepend(host);
      else {
        host.setAttribute('data-floating', '');
        document.body.append(host);
      }
      launcher = { host, box, control };
    }
    const name = view.prefs.identity && view.where.account ? '@' + view.where.account : 'Forklight';
    paint(launcher.box);
    launcher.control.title = name + ' · Open Forklight (Alt + Shift + G)';
    launcher.control.querySelector('span').textContent = name;
  }

  const hasPin = (slug) => view.pins.some((s) => s.toLowerCase() === slug.toLowerCase());

  function addRowControls(row) {
    const heading = row.element.querySelector('h3');
    if (!heading || !F.slug(row.slug)) return;
    const { host, box } = create('row-actions');
    const pin = button(
      'Pin ' + row.slug,
      'pin',
      (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (view.where.account !== pageContext().account || !e.isTrusted) return;
        F.setPin(view.where.account, row.slug, !hasPin(row.slug)).catch(() => {
          pin.title = 'Could not save the pin. Reload this page and try again.';
        });
      },
      'small pin'
    );
    if (row.fork) {
      box.append(
        el(
          'span',
          { class: 'fork-label', title: row.parent ? 'Forked from ' + row.parent : 'Fork' },
          icon('fork', 13),
          'Fork'
        )
      );
      if (F.slug(row.parent)) {
        const author = row.slug.split('/')[0];
        box.append(
          el(
            'a',
            {
              class: 'contributions',
              href: F.contributions(row.parent, author),
              title: 'Pull requests by ' + author + ' in ' + row.parent,
            },
            icon('pr', 14),
            'Upstream PRs'
          )
        );
      }
    }
    box.append(pin);
    heading.append(host);
    return { host, box, pin };
  }

  const otherViews = [
    ['pinned', 'Pinned', 'pin'],
    ['archived', 'Archived', 'archive'],
    ['internal', 'Internal', 'building'],
  ];

  // Keep the selected view while GitHub pages through the same profile.
  // Search text belongs to one page and never goes into extension storage.
  function listScope(address) {
    if (!address) return '';
    const url = new URL(address);
    const path = url.pathname.replace(/\/$/, '').toLowerCase();
    if (/^\/orgs\/[^/]+\/repositories$/.test(path)) return path;
    return /^\/[^/]+$/.test(path) && url.searchParams.get('tab') === 'repositories' ? path : '';
  }

  function selectView(type) {
    pageFilter = type;
    listBar.type = type;
    filterRows();
  }

  function createRepoBar(container, previous) {
    const { host, box } = create('repo-bar');
    const tabs = el('div', { class: 'tabs', role: 'group', 'aria-label': 'Repository filters' });
    const extras = el('div', { class: 'extra-filters', role: 'group', 'aria-label': 'Other filters' });
    const search = el('input', {
      type: 'search',
      placeholder: 'Filter this page…',
      'aria-label': 'Filter repositories on this page',
      autocomplete: 'off',
      spellcheck: 'false',
      input: filterRows,
      keydown: (e) => {
        e.stopPropagation();
        if (e.key === 'Escape' && search.value) {
          e.preventDefault();
          search.value = '';
          filterRows();
        }
      },
    });
    const summary = el('span', { class: 'summary', 'aria-live': 'polite' });
    const reset = el(
      'button',
      {
        type: 'button',
        class: 'reset',
        click: (event) => {
          if (search.value) {
            search.value = '';
            filterRows();
          } else if (event.detail < 2) {
            // Ignore the second click if Clear search just became Show all.
            selectView('all');
          }
          search.focus();
        },
      }
    );
    const options = new Map();
    function addFilter(parent, [type, text, glyph, title]) {
      const control = el(
        'button',
        {
          class: 'tab',
          type: 'button',
          title,
          click: () => selectView(type),
        },
        glyph ? icon(glyph, 15) : null,
        text,
        el('span', { class: 'total' })
      );
      options.set(type, control);
      parent.append(control);
    }
    for (const view of F.repoViews) addFilter(tabs, view);
    for (const view of otherViews) addFilter(extras, view);
    const bar = el('div', { class: 'bar' }, tabs, el('label', { class: 'search' }, icon('search'), search));
    box.append(bar, el('div', { class: 'result' }, summary, reset, extras));
    container.before(host);
    previous?.visibility.disconnect();
    if (previous) search.value = previous.search.value;
    return {
      host,
      box,
      container,
      visibility: R.observeVisibility(container, schedule),
      search,
      summary,
      reset,
      options,
      rows: [],
      type: previous?.type ?? pageFilter ?? view.prefs.startView,
    };
  }

  function filterRows() {
    if (!listBar) return;
    const { options, rows, type, summary, reset, search } = listBar;
    const query = search.value.trim();
    let count = 0;
    for (const row of rows) {
      const pinned = hasPin(row.slug);
      const show = R.matches(row, { type, query, pinned });
      row.element.toggleAttribute('data-fl-hidden', !show);
      if (show) count++;
      if (row.actions) {
        paint(row.actions.box);
        const b = row.actions.pin;
        b.setAttribute('aria-pressed', String(pinned));
        b.title = (pinned ? 'Unpin ' : 'Pin ') + row.slug;
        b.setAttribute('aria-label', b.title);
      }
    }
    for (const [key, control] of options) {
      const n = rows.filter((r) => R.matches(r, { type: key, query, pinned: hasPin(r.slug) })).length;
      control.hidden =
        (key === 'archived' || key === 'internal') &&
        key !== type &&
        !rows.some((r) => R.matches(r, { type: key }));
      control.setAttribute('aria-pressed', String(key === type));
      control.querySelector('.total').textContent = n;
    }
    const scope = type === 'public' ? 'Excludes forks' : type === 'original' ? 'All non-forks' : '';
    const total = count ? count + ' of ' + rows.length + ' on this page' : 'No matches on this page';
    summary.textContent = scope ? total + ' · ' + scope : total;
    reset.hidden = type === 'all' && !search.value;
    reset.textContent = search.value ? 'Clear search' : 'Show all';
    reset.title = search.value ? 'Clear the search text (Esc)' : 'Include private repositories and forks';
  }

  function removeList() {
    listBar?.visibility.disconnect();
    listBar?.host.remove();
    for (const row of listBar?.rows || []) {
      row.actions?.host.remove();
      row.element.removeAttribute('data-fl-row');
      row.element.removeAttribute('data-fl-hidden');
    }
    listBar = null;
  }

  function updateRepos() {
    const data = R.findList(document);
    if (!data) return removeList();
    const previous = new Map((listBar?.rows || []).map((r) => [r.element, r]));
    if (!listBar?.host.isConnected || data.container !== listBar.container) {
      listBar?.host.remove();
      listBar = createRepoBar(data.container, listBar);
    }
    paint(listBar.box);
    listBar.rows = data.rows;
    for (const row of data.rows) {
      const old = previous.get(row.element);
      previous.delete(row.element);
      row.element.dataset.flRow = row.fork ? 'fork' : 'original';
      if (
        old?.actions?.host.isConnected &&
        old.slug === row.slug &&
        old.fork === row.fork &&
        old.parent === row.parent
      ) {
        row.actions = old.actions;
      } else {
        old?.actions?.host.remove();
        row.actions = addRowControls(row);
      }
    }
    for (const row of previous.values()) {
      row.actions?.host.remove();
      row.element.removeAttribute('data-fl-row');
      row.element.removeAttribute('data-fl-hidden');
    }
    filterRows();
  }

  function updatePulls() {
    const { repository, account } = view.where;
    const url = new URL(location.href);
    const main = account && !repository ? board.container(document, url) : null;
    watchInbox(main);
    const data = main && board.read(main, url);
    if (data) {
      pullBar?.host.remove();
      pullBar = null;
      if (!inbox) inbox = board.create(create('inbox'), layout.save);
      paint(inbox.box);
      inbox.update(data, layout.get('inboxCards', view.prefs), layout.get('inboxCompact', view.prefs));
      return;
    }
    inbox?.destroy();
    inbox = null;
    const scope = repository ? '/' + repository + '/pulls' : '/pulls';
    if (
      location.pathname.replace(/\/$/, '').toLowerCase() !== scope.toLowerCase() ||
      (!repository && !account)
    )
      return;
    const list = document.querySelector('main [data-listview-component="items-list"]');
    const target =
      list?.closest('[data-hpc]') ||
      list?.parentElement ||
      document.querySelector(
        'main .js-issues-results,main .js-navigation-container,main [data-component="PageLayout.Content"] > div'
      );
    if (!target || target.closest('.markdown-body,aside')) return;
    if (pullBar?.host.isConnected && pullBar.target === target) {
      paint(pullBar.box);
      return;
    }
    pullBar?.host.remove();
    const { host, box } = create('pull-bar');
    const links = el('div', { class: 'tabs' });
    const q = new URLSearchParams(location.search).get('q');
    for (const [key, label, glyph] of F.filters) {
      const href = F.pullsUrl(key, repository);
      const active = q ? q === new URL(href).searchParams.get('q') : key === 'open';
      links.append(
        el('a', { href, class: 'tab ' + key, 'aria-current': active ? 'page' : null }, icon(glyph, 15), label)
      );
    }
    box.append(
      el(
        'nav',
        { class: 'bar', 'aria-label': repository ? 'Pull requests in this repository' : 'My pull requests' },
        links
      )
    );
    target.before(host);
    pullBar = { host, box, target };
  }

  function render() {
    if (!view?.where.active || !view.prefs.enabled || !document.body) return;
    const { prefs, dark } = view;
    html.dataset.flSkin = prefs.skin;
    html.toggleAttribute('data-fl-native-dark', dark);
    html.toggleAttribute('data-fl-cards', prefs.cards && prefs.repositories);
    html.dataset.flTone = prefs.skin === 'oled' || dark ? 'dark' : 'light';
    html.style.setProperty(
      '--fl-site-accent',
      F.accents[prefs.accent][html.dataset.flTone === 'dark' ? 1 : 0]
    );
    for (const host of mounts) if (!host.isConnected) mounts.delete(host);
    addLauncher();
    if (
      prefs.repositories &&
      (listBar || /^\/(?:orgs\/[^/]+\/repositories|[^/]+)\/?$/.test(location.pathname))
    )
      updateRepos();
    if (prefs.pulls) updatePulls();
    else {
      watchInbox(null);
      inbox?.destroy();
      inbox = null;
    }
    if (drawer?.dialog.open && drawer.view !== view) {
      drawer.panel.draw(view);
      drawer.view = view;
    }
  }

  async function refresh() {
    const request = ++revision;
    const where = pageContext();
    const url = pageAddress();
    if (!where.active) {
      layout.reset();
      pageFilter = null;
      dispose();
      view = null;
      previousURL = url;
      return;
    }
    try {
      const state =
        !storageDirty && view?.where.account === where.account
          ? { prefs: view.prefs, pins: view.pins }
          : await F.state(where.account);
      if (request !== revision || url !== pageAddress()) return;
      const newPage = previousURL !== url || where.account !== view?.where.account;
      if (newPage || !state.prefs.enabled || !state.prefs.pulls) layout.reset();
      const changed =
        newPage ||
        where.repository !== view?.where.repository ||
        !state.prefs.enabled ||
        (!state.prefs.navigation && view?.prefs.navigation);
      if (pageFilter && (
        !state.prefs.enabled || !state.prefs.repositories ||
        state.prefs.startView !== view?.prefs.startView ||
        where.account !== view?.where.account ||
        (url !== previousURL && (!listScope(url) || listScope(url) !== listScope(previousURL)))
      )) pageFilter = null;
      if (changed) dispose();
      if (listBar && state.prefs.startView !== view?.prefs.startView) {
        listBar.type = state.prefs.startView;
      }
      if (!state.prefs.repositories && listBar) removeList();
      if (!state.prefs.pulls && pullBar) {
        pullBar.host.remove();
        pullBar = null;
      }
      previousURL = url;
      const dark = isDark();
      if (storageDirty || changed || dark !== view?.dark || where.parent !== view?.where.parent) {
        view = { ...state, where, dark };
        storageDirty = false;
      }
      render();
    } catch (error) {
      dispose();
      if (chrome.runtime?.id) console.warn('Forklight could not render this page.', error.name);
    }
  }

  function schedule() {
    // Continuous page activity must not postpone a pending update indefinitely.
    if (timer) return;
    timer = setTimeout(() => {
      timer = null;
      refresh();
    }, 100);
  }

  const observer = new MutationObserver((records) => {
    if (
      (inbox && !inbox.host.isConnected) ||
      records.some((r) =>
        r.type === 'attributes'
          ? r.target === html ||
            r.target.matches('meta[name="user-login"],meta[name^="octolytics-dimension-repository_"]')
          : [...r.addedNodes, ...r.removedNodes].some((n) => n.nodeType === 1 && !owns(n))
      )
    )
      schedule();
  });
  observer.observe(html, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['data-color-mode', 'data-dark-theme', 'data-light-theme', 'content'],
  });
  document.addEventListener('turbo:before-cache', dispose);
  for (const event of ['turbo:load', 'turbo:render', 'turbo:frame-load', 'pjax:end'])
    document.addEventListener(event, schedule);
  window.addEventListener('popstate', schedule);
  // pushState and replaceState may sort the same rows without a Turbo render.
  window.navigation?.addEventListener('currententrychange', schedule);
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) layout.reset();
    storageDirty = true;
    schedule();
  });
  scheme.addEventListener('change', schedule);
  document.addEventListener('keydown', (e) => {
    if (
      e.altKey &&
      e.shiftKey &&
      !e.ctrlKey &&
      !e.metaKey &&
      e.code === 'KeyG' &&
      !e.repeat &&
      !e.target?.closest?.('textarea,input,select,[contenteditable="true"]') &&
      view?.prefs.enabled &&
      view.prefs.navigation
    ) {
      e.preventDefault();
      togglePanel();
    }
  });
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local') {
      layout.changed(changes);
      reloadStorage();
    }
  });
  chrome.runtime.onMessage.addListener((msg, sender, reply) => {
    if (sender.id === chrome.runtime.id && msg?.type === 'forklight:context')
      reply({ ...pageContext(), dark: isDark() });
  });
  refresh();
})();
