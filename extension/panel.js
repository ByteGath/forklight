(() => {
  'use strict';

  const F = globalThis.Forklight;
  const { el, icon, button, appearance } = globalThis.ForklightUI;

  function panel(box, { popup = false, dismiss } = {}) {
    let settings = false;
    let current;
    const go = (href, attrs, ...children) =>
      el(
        'a',
        {
          href: href.startsWith('/') ? F.host + href : href,
          ...(popup ? { target: '_blank', rel: 'noopener noreferrer' } : {}),
          ...attrs,
        },
        ...children
      );

    function section(label, ...children) {
      return el('section', {}, el('h2', {}, label), ...children);
    }

    function nav(where, pins) {
      const { account, repository, active } = where;
      const links = el('div', { class: 'quick' });
      const profile = account ? '/' + account : '';
      const linksForUser = [
        ['repo', 'Repos', account ? profile + '?tab=repositories' : '/repositories'],
        ['issue', 'Issues', '/issues'],
        ['star', 'Stars', account ? profile + '?tab=stars' : '/stars'],
        ['bell', 'Inbox', '/notifications'],
      ];
      for (const [glyph, title, href] of linksForUser) {
        links.append(go(href, {}, icon(glyph, 18), title));
      }
      const identity = account
        ? go(
            profile,
            { class: 'identity' },
            el('strong', { class: 'avatar' }, account[0].toUpperCase()),
            el('div', {}, el('span', { class: 'muted' }, 'Signed in as'), el('b', {}, '@' + account)),
            icon('arrow')
          )
        : go(
            active ? '/login' : '/',
            { class: 'notice' },
            active ? 'Sign in on GitHub' : 'Open GitHub to use Forklight',
            icon('arrow')
          );

      const pinned = new Set(pins.map((s) => s.toLowerCase()));
      function pinRow(repo) {
        const on = pinned.has(repo.toLowerCase());
        const action = button(
          (on ? 'Unpin ' : 'Pin ') + repo,
          'pin',
          () => {
            F.setPin(account, repo, !on).catch(warn);
          },
          'small pin'
        );
        action.setAttribute('aria-pressed', on);
        return el(
          'div',
          { class: 'item' },
          go('/' + repo, { title: repo }, icon('repo'), el('span', {}, repo)),
          action
        );
      }
      const list = el('div', { class: 'pins' });
      if (pins.length) {
        list.append(...pins.map(pinRow));
      } else {
        list.append(
          el(
            'p',
            { class: 'hint' },
            icon('pin'),
            'Use the pin on a repository to keep it here on this browser.'
          )
        );
      }
      const views = F.filters.map(([key, label, glyph]) =>
        go(F.pullsUrl(key), { class: 'view ' + key }, icon(glyph), label, icon('arrow', 14))
      );
      return [
        identity,
        ...(account ? [links] : []),
        ...(repository
          ? [
              section(
                'This repository',
                pinRow(repository),
                where.parent
                  ? go(
                      F.contributions(where.parent, repository.split('/')[0]),
                      { class: 'view' },
                      icon('pr'),
                      'Upstream pull requests',
                      icon('arrow', 14)
                    )
                  : null
              ),
            ]
          : []),
        ...(active ? [section('Pinned repositories', list)] : []),
        ...(account
          ? [
              section(
                'Your pull requests',
                ...views,
                go(
                  '/pulls?q=is%3Apr+is%3Aopen+review-requested%3A%40me',
                  { class: 'view' },
                  icon('issue'),
                  'Waiting for your review',
                  icon('arrow', 14)
                )
              ),
            ]
          : [
              section(
                'Explore GitHub',
                go('/trending', { class: 'view' }, icon('star'), 'Trending repositories', icon('arrow', 14)),
                go('/topics', { class: 'view' }, icon('repo'), 'Topics', icon('arrow', 14))
              ),
            ]),
      ];
    }

    function warn() {
      const status = box.querySelector('[role=status]');
      if (status) status.textContent = 'Could not save. Reopen this page and try again.';
    }

    function preferences(prefs) {
      const save = (key, value) => chrome.storage.local.set({ [key]: value }).catch(warn);
      const toggle = (key, label) =>
        el(
          'button',
          {
            type: 'button',
            class: 'switch-row',
            role: 'switch',
            'aria-checked': prefs[key],
            'data-key': key,
            click: () => save(key, !prefs[key]),
          },
          label,
          el('span', { class: 'toggle' })
        );

      const startView = el(
        'select',
        { 'data-key': 'startView', change: (event) => save('startView', event.target.value) },
        ...F.repoViews.map(([value, name]) => el('option', { value }, name))
      );
      startView.value = prefs.startView;
      const skins = el('div', { class: 'choices' });
      for (const [key, name] of [
        ['native', 'GitHub'],
        ['oled', 'OLED'],
        ['glass', 'Glass'],
      ]) {
        skins.append(
          el(
            'button',
            {
              type: 'button',
              class: 'option',
              'data-key': key,
              'aria-pressed': prefs.skin === key,
              click: () => save('skin', key),
            },
            el('span', { class: 'sample ' + key }, el('i'), el('i'), el('i')),
            name
          )
        );
      }
      const palettes = el('div', { class: 'choices swatches' });
      for (const [key, [light, dark]] of Object.entries(F.accents)) {
        const name = key[0].toUpperCase() + key.slice(1);
        const pick = el(
          'button',
          {
            type: 'button',
            title: name,
            'aria-label': name + ' accent',
            'data-key': key,
            'aria-pressed': prefs.accent === key,
            click: () => save('accent', key),
          },
          prefs.accent === key ? icon('check', 19) : null
        );
        pick.style.setProperty('--sample', box.dataset.mode === 'dark' ? dark : light);
        palettes.append(pick);
      }
      return [
        toggle('enabled', 'Enable Forklight'),
        section('Appearance', skins, palettes),
        section(
          'On GitHub',
          toggle('navigation', 'Navigation drawer'),
          toggle('identity', 'Account name in header'),
          toggle('repositories', 'Filters & pins on repo lists'),
          el('label', { class: 'switch-row' }, 'Start on', startView),
          toggle('cards', 'Repository cards'),
          toggle('pulls', 'Pull request filters')
        ),
        el('p', { class: 'hint' }, 'Pins stay in this browser. Reset keeps your pins.'),
        el(
          'button',
          {
            type: 'button',
            class: 'quiet',
            'data-key': 'reset',
            click: () => chrome.storage.local.remove(F.preferenceKeys).catch(warn),
          },
          'Reset settings'
        ),
      ];
    }

    function draw(view, focus = false) {
      current = view;
      const { prefs, pins, where, dark } = view;
      if (!prefs.enabled && popup) settings = true;
      appearance(box, prefs, prefs.skin === 'oled' || dark);
      const root = box.getRootNode();
      const key = root.activeElement?.dataset?.key;
      const scroll = box.querySelector('.body')?.scrollTop || 0;
      const switchPage = () => {
        settings = !settings;
        draw(current, true);
      };
      const head = el(
        'header',
        {},
        settings && prefs.enabled
          ? button('Back to navigation', 'back', switchPage)
          : el('span', { class: 'mark' }, icon('logo', 22)),
        el('h1', {}, settings ? 'Settings' : 'Forklight'),
        !settings ? button('Settings', 'settings', switchPage) : null,
        dismiss ? button('Close Forklight', 'close', dismiss) : null
      );
      const body = el(
        'div',
        { class: 'body' },
        ...(settings ? preferences(prefs) : nav(where, pins)),
        el('span', { role: 'status', class: 'error' })
      );
      const foot = el(
        'footer',
        {},
        el('span', {}, 'Forklight ' + chrome.runtime.getManifest().version),
        el('span', {}, prefs.navigation && prefs.enabled ? 'Alt + Shift + G' : 'This device')
      );
      box.replaceChildren(head, body, foot);
      if (focus) {
        head.querySelector('button')?.focus();
      } else {
        if (key)
          [...body.querySelectorAll('[data-key]')]
            .find((n) => n.dataset.key === key)
            ?.focus({ preventScroll: true });
        body.scrollTop = scroll;
      }
    }

    return { draw };
  }

  globalThis.ForklightPanel = panel;
})();
