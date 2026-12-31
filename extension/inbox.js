// Read only the PR rows already loaded in GitHub's personal Inbox.
(() => {
  'use strict';

  const F = globalThis.Forklight;
  const groups = [
    ['action', 'Needs action', 'attention'],
    ['waiting', 'Waiting', 'clock'],
    ['ready', 'Ready', 'check'],
    ['draft', 'Drafts', 'edit'],
  ];
  const labels = new Map([
    ['needs action', ['action', 'Needs action']],
    ['needs your review', ['action', 'Your review']],
    ["needs your teams' review", ['action', 'Team review']],
    ["needs your team's review", ['action', 'Team review']],
    ['waiting for review or checks', ['waiting', 'Waiting for review or checks']],
    ['waiting for review', ['waiting', 'Waiting for review']],
    ['ready to merge', ['ready', 'Ready to merge']],
    ['your drafts', ['draft', 'Draft']],
    ['drafts', ['draft', 'Draft']],
  ]);
  const clean = (text) => (text || '').replace(/\s+/g, ' ').trim();
  const ignore = 'nav, aside, [role="navigation"], .markdown-body, [data-forklight]';

  function sectionInfo(text) {
    const title = clean(text).toLowerCase().replace(/[’‘]/g, "'").replace(/^(expand|collapse) /, '');
    if (!title || title.length > 120) return null;
    const match = /^(.+?)(?:[\s:(·]*(\d[\d,]*)\+?\)?(?: pull requests?)?)?$/.exec(title);
    const label = match && labels.get(match[1].trim());
    if (!label) return null;
    return { kind: label[0], reason: label[1], count: match[2] ? Number(match[2].replaceAll(',', '')) : null };
  }

  function pullRef(href) {
    if (!href || !/^(?:\/(?!\/)|https:\/\/github\.com\/)/i.test(href)) return null;
    try {
      const url = new URL(href, F.host);
      const match = /^\/([^/]+\/[^/]+)\/pull\/([1-9]\d*)\/?$/.exec(url.pathname);
      if (url.origin !== F.host || !match || !F.slug(match[1])) return null;
      const [, repo, number] = match;
      return { repo, number, href: F.host + '/' + repo + '/pull/' + number, fragment: url.hash };
    } catch {
      return null;
    }
  }

  // A pasted PR tab still identifies the request. Keep the parser for real
  // page links strict so a files or checks link cannot replace a card title.
  function searchRef(term) {
    const tab = /^(?:https:\/\/github\.com)?(\/[^/?#]+\/[^/?#]+\/pull\/[1-9]\d*)\/(?:checks|(?:changes|files|commits)(?:\/[a-f\d]{7,64})?)\/?(?:[?#].*)?$/i.exec(term);
    return pullRef(tab ? tab[1] : term);
  }

  function matchQuery(query) {
    const terms = clean(query).toLowerCase().split(' ').filter(Boolean).map((term) => {
      const ref = searchRef(term);
      if (ref) return (item) => item.repo.toLowerCase() === ref.repo && item.number === ref.number;
      const parts = /^(?:([^/]+\/[^/]+))?#([1-9]\d*)$/.exec(term);
      if (parts && (!parts[1] || F.slug(parts[1]))) {
        return (item) => item.number === parts[2] && (!parts[1] || item.repo.toLowerCase() === parts[1]);
      }
      if (term.startsWith('@') && F.login(term.slice(1))) {
        return (item) => item.author?.toLowerCase() === term.slice(1);
      }
      return (_, text) => text.includes(term);
    });
    return (item) => {
      const text = [item.repo, '#' + item.number, item.title, item.author, item.review, item.reason]
        .join(' ').toLowerCase();
      return terms.every((matches) => matches(item, text));
    };
  }

  const orderOptions = [
    ['github', 'GitHub order'],
    ['newest', 'Newest activity'],
    ['oldest', 'Oldest activity'],
    ['comments', 'Most comments'],
    ['repo', 'Repository A–Z'],
  ];

  function orderCards(cards, order) {
    if (order === 'github') return cards;
    if (order === 'repo') return cards.slice().sort((a, b) =>
      a.repo.localeCompare(b.repo, 'en', { sensitivity: 'base', numeric: true }));
    const value = order === 'comments'
      ? (row) => row.comments === '' ? NaN : Number(row.comments)
      : (row) => row.timestamp;
    // Missing data goes last in either direction. Ties retain GitHub's order.
    return cards.slice().sort((a, b) => {
      const left = value(a), right = value(b);
      const missingA = !Number.isFinite(left), missingB = !Number.isFinite(right);
      if (missingA || missingB) return Number(missingA) - Number(missingB);
      return order === 'oldest' ? left - right : right - left;
    });
  }

  const prLink = 'a[href*="/pull/"]';
  const rowItem = 'li,article,tr,[role="listitem"],[role="row"]';

  // Status controls can have the same names as real Inbox groups. Look
  // for a PR in this row, ignoring comments and links in nested rows.
  function inPullRow(main, node, counted = false) {
    const item = node.closest(rowItem);
    const row = item || node.parentElement;
    if (!row || row === main || !main.contains(row)) return false;
    if (!item && !(row.matches('div') && node.matches('button,[role="button"],[aria-expanded]'))) return false;
    // Articles and counted buttons can introduce whole groups. Only
    // consider them row actions when the title appears first.
    const needsTitleFirst = !item || counted || item.matches('article') ||
      node.closest('h2,h3,h4,summary,[role="heading"]');
    const links = item ? prLink : ':scope > ' + prLink +
      ',:scope > :is(h2,h3,h4,[role="heading"],[data-listview-item-title-container]) ' + prLink;
    let target, followsTitle = false;
    for (const link of row.querySelectorAll(links)) {
      if (link.closest(rowItem) !== item || link.closest(ignore)) continue;
      const ref = pullRef(link.getAttribute('href'));
      if (!ref || ref.fragment) continue;
      // Two distinct pulls make this a group wrapper, even without a count.
      const href = ref.href.toLowerCase();
      if (target && target !== href) return false;
      target = href;
      if (link.compareDocumentPosition(node) & Node.DOCUMENT_POSITION_FOLLOWING) followsTitle = true;
    }
    return Boolean(target) && (!needsTitleFirst || followsTitle);
  }

  function headings(main) {
    const hits = [];
    const group = 'section[aria-label][data-testid^="pulls-inbox-section-"]';
    const candidates = group + ',h2,h3,h4,summary,button,[role="button"],[role="heading"],[aria-expanded]';
    for (const node of main.querySelectorAll(candidates)) {
      if (node.closest(ignore + ', a[href]') || hits.at(-1)?.node.contains(node)) continue;
      // The dashboard puts an expand button, h2, count and info button side by side.
      // Read their named section once, before either button can become a second heading.
      if (node.matches(group)) {
        const name = node.getAttribute('aria-label');
        // The counter can have a sibling description that repeats the number for screen readers.
        const counter = node.querySelector('[data-testid^="pulls-inbox-section-count-"]');
        const count = clean((counter?.querySelector('[data-component="CounterLabel"]') || counter)?.textContent);
        const label = sectionInfo(name + ' ' + count) || sectionInfo(name);
        if (label && !node.querySelector(group)) hits.push({ ...label, node });
        continue;
      }
      if (node.querySelector(prLink)) continue;
      const label = sectionInfo(node.textContent) || sectionInfo(node.getAttribute('aria-label'));
      if (label && !inPullRow(main, node, label.count !== null)) hits.push({ ...label, node });
    }
    return hits;
  }

  // GitHub uses both wrapped sections and sibling heading/list pairs.
  // Do not hide an ancestor that could also contain another group or page controls.
  function blocks(main, head, heads) {
    function safe(node) {
      if (heads.some((other) => other !== head && node.contains(other.node))) return false;
      if (node.matches('main,nav,aside,[role="main"],[role="toolbar"]') ||
          node.querySelector('h1,nav,aside,[role="toolbar"],[data-forklight]')) return false;
      for (const other of node.querySelectorAll('summary,h2,h3,h4,[role="heading"],[aria-expanded]')) {
        if (other.contains(head.node) || head.node.contains(other) || other.querySelector(prLink)) continue;
        if (!other.closest(rowItem) && !inPullRow(main, other)) return false;
      }
      return true;
    }

    const section = head.node.closest('details,section,[role="region"]');
    if (section && main.contains(section) && section !== main && safe(section)) return [section];
    for (let node = head.node; node && node !== main; node = node.parentElement) {
      if (!safe(node)) break;
      if (node.querySelector(prLink) || node.matches('section, details, [role="region"]')) return [node];
      const parts = [node];
      let next = node.nextElementSibling;
      while (head.count !== 0 && next && !next.matches('section,details,h2,h3,h4,summary,[role="heading"]') &&
             next.querySelector(prLink) && safe(next)) {
        parts.push(next);
        next = next.nextElementSibling;
      }
      if (parts.length > 1) return parts;
    }
    return [head.node];
  }

  function findTitles(nodes, hidden) {
    const titles = new Map();
    for (const root of nodes) {
      for (const link of root.querySelectorAll(prLink)) {
        if (link.closest(ignore) || hidden(link)) continue;
        const ref = pullRef(link.getAttribute('href'));
        if (!ref || ref.fragment) continue;
        const title = clean(link.textContent) || clean(link.getAttribute('aria-label'));
        if (!title || title === ref.repo || title === ref.repo + '#' + ref.number) continue;
        const rank = link.closest('h2,h3,h4,[role="heading"],[data-listview-item-title-container]') ? 2 :
          clean(link.textContent) && !/^#?\d+$/.test(title) ? 1 : 0;
        const key = ref.href.toLowerCase();
        if (!titles.has(key) || rank > titles.get(key).rank) titles.set(key, { root, link, ref, rank, title });
      }
    }
    return titles;
  }

  function rowDetails(link, root, ref) {
    let row = link;
    while (row.parentElement && row.parentElement !== root) {
      const parent = row.parentElement;
      if (parent.matches('ul,ol,table,[role="list"]')) break;
      if ([...parent.querySelectorAll(prLink)].some((a) => {
        const other = pullRef(a.getAttribute('href'));
        return other && !other.fragment && other.href !== ref.href;
      })) break;
      row = parent;
      if (row.matches(rowItem)) break;
    }
    const signals = [];
    let comments = '', checks = '', review = '';
    for (const el of row.querySelectorAll('span,div,a,time,relative-time,[aria-label],[title],svg')) {
      if (link.contains(el) || el.contains(link)) continue;
      if (!el.childElementCount || el.matches('a,[aria-label]')) signals.push(clean(el.textContent));
      signals.push(el.getAttribute('aria-label'), el.getAttribute('title'));
      if (el.matches('.octicon-comment,.octicon-comment-discussion')) {
        const value = clean(el.parentElement.textContent);
        if (/^\d+$/.test(value)) comments = value;
      }
      if (el.matches('a[href*="#"]') && /^\d+$/.test(clean(el.textContent)) &&
          /#(?:issuecomment|comments|discussion)/i.test(el.hash)) comments = clean(el.textContent);
    }
    for (const value of signals) {
      if (!value) continue;
      const ratio = /^(\d+)\s*\/\s*(\d+)(?: checks?(?: passing| passed)?)?$/i.exec(value);
      const count = /^(\d+) comments?$/i.exec(value);
      if (ratio) checks = ratio[1] + '/' + ratio[2];
      if (count) comments = count[1];
      if (/^(?:awaiting approval|review required|pending review|approved|changes requested|needs review|reviews? requested|awaiting review|checks? (?:pending|failed)|conflicts?|merge conflicts?|in (?:the )?merge queue|draft)$/i.test(value))
        review = value;
    }
    const time = row.querySelector('relative-time[datetime],time[datetime]') || row.querySelector('relative-time,time');
    const timestamp = Date.parse(time?.getAttribute('datetime') || '');
    const author = [...row.querySelectorAll('a[data-hovercard-type="user"], a.author')]
      .map((el) => F.login(clean(el.textContent).replace(/^@/, ''))).find(Boolean) || '';
    return { checks, comments, review, author, timestamp, updated: clean(time?.textContent) };
  }

  function container(doc, url) {
    if (url.origin !== F.host || !/^\/pulls(?:\/inbox)?\/?$/.test(url.pathname) || url.searchParams.get('q'))
      return null;
    if (url.pathname.includes('/inbox')) {
      const dashboard = doc.querySelector('[data-testid="pulls-dashboard-inbox"]');
      if (dashboard && !dashboard.closest(ignore)) return dashboard;
    }
    return doc.querySelector('main, [role="main"]') || doc.querySelector('react-app[app-name*="pull"]');
  }

  // Keep GitHub's Load more control in its original DOM. Only hide the
  // preceding rows and header, even when the control is inside the list.
  function beforePager(root, titles, hidden) {
    const label = /^load more\b/i;
    for (const control of root.querySelectorAll('button,[role="button"],a[href]')) {
      if (!label.test(clean(control.textContent)) && !label.test(clean(control.getAttribute('aria-label')))) continue;
      if (control.closest(ignore + ', ' + prLink) || hidden(control)) continue;
      const row = control.closest(rowItem);
      if (row && root.contains(row) && row.querySelector(prLink)) continue;
      const afterRows = [...titles.values()].every(({ link }) =>
        link.compareDocumentPosition(control) & Node.DOCUMENT_POSITION_FOLLOWING);
      if (!afterRows) continue;
      const preceding = [];
      for (let node = control; node !== root; node = node.parentElement) {
        for (let prev = node.previousElementSibling; prev; prev = prev.previousElementSibling) preceding.push(prev);
      }
      return preceding;
    }
    return null;
  }

  function clearMarks(node) {
    node.removeAttribute('data-fl-inbox-source');
    node.removeAttribute('data-fl-inbox-more');
  }

  function read(main, url) {
    // GitHub can reuse just a row or header in a new section. Remove our
    // markers before reading the site's own visibility, even on copies.
    // update() reapplies them synchronously, before paint.
    main.querySelectorAll('[data-fl-inbox-source],[data-fl-inbox-more]').forEach(clearMarks);
    if (!url.pathname.includes('/inbox') && ![...main.querySelectorAll('h1,h2,[role="heading"]')]
      .some((el) => /^inbox$/i.test(clean(el.textContent)))) return null;
    const heads = headings(main);
    if (!heads.length) return null;
    // Check individual rows and their ancestors for native visibility changes.
    const cache = new Map();
    function hidden(el) {
      if (!el || el === main) return false;
      if (cache.has(el)) return cache.get(el);
      const hide = el.hidden || el.classList.contains('d-none') ||
        el.getAttribute('aria-hidden') === 'true' || el.style.display === 'none' ||
        getComputedStyle(el).display === 'none' ||
        hidden(el.parentElement);
      cache.set(el, hide);
      return hide;
    }
    const sources = new Set(), cards = new Map(), pages = [];
    let anchor, partial = false;
    for (const head of heads) {
      const parts = blocks(main, head, heads);
      const titles = findTitles(parts, hidden);
      for (const [key, { root, link, ref, title }] of titles) {
        const prior = cards.get(key);
        if (prior && (prior.kind === 'action' || head.kind !== 'action')) continue;
        cards.set(key, { ...ref, title, kind: head.kind, reason: head.reason, ...rowDetails(link, root, ref) });
      }
      const more = head.count !== null && titles.size < head.count;
      const before = more && titles.size && parts.length === 1 && beforePager(parts[0], titles, hidden);
      if (before) pages.push({ root: parts[0], kind: head.kind, reason: head.reason, loaded: titles.size, total: head.count });
      else if (more) partial = true;
      if (titles.size || head.count === 0) {
        anchor ??= parts[0];
        for (const node of before || parts) sources.add(node);
      }
    }
    if (!cards.size) return null;
    return { anchor, sources, cards: [...cards.values()], pages, partial };
  }

  // Keep observing the page when a native filter removes the last card.
  // Text, hidden and href changes can bring back a row without inserting one.
  function observe(refresh) {
    const observer = new MutationObserver((records) => {
      if (records.some((m) => {
        if (m.type === 'childList')
          return [...m.addedNodes, ...m.removedNodes].some((node) => node.nodeType === 3);
        if (m.attributeName === 'class' || m.attributeName === 'style')
          return m.target.closest('[data-fl-inbox-source]') || m.target.matches(prLink) || m.target.querySelector(prLink);
        return true;
      })) refresh();
    });
    let observed;
    return (main) => {
      if (observed === main) return;
      observer.disconnect();
      observed = main;
      if (main) observer.observe(main, {
        subtree: true, childList: true, characterData: true,
        attributeFilter: ['href', 'hidden', 'aria-label', 'aria-hidden', 'aria-expanded', 'title', 'datetime', 'open', 'class', 'style'],
      });
    };
  }

  // Keep each choice local until its write completes. A failed save should
  // not reset the current page on an unrelated GitHub render.
  function layoutChoices(write, reload) {
    const edits = new Map();
    async function save(key, value) {
      const choice = { value };
      edits.set(key, choice);
      try {
        await write({ [key]: value });
      } catch {
        choice.failed = true;
        if (edits.get(key) === choice) console.warn('Forklight could not remember the Inbox view.');
        return;
      }
      // Older saves can finish after the user has clicked again.
      if (edits.get(key) !== choice) return;
      edits.delete(key);
      reload(); // A write equal to the stored value produces no change event.
    }
    function changed(changes) {
      for (const [key, choice] of edits) {
        if (choice.failed && Object.hasOwn(changes, key)) edits.delete(key);
      }
    }
    const get = (key, prefs) => edits.get(key)?.value ?? prefs[key];
    return { save, get, changed, reset: () => edits.clear() };
  }

  function create(unit, save) {
    const { el, icon } = globalThis.ForklightUI;
    const { box, host } = unit;
    let sources = new Set(), pages = [], rows = [], active = '', repository = '', signature = '', cardsMode = true;
    let loaded = false;
    const search = el('input', {
      type: 'search', 'aria-label': 'Filter pull requests', placeholder: 'Title, repository, #number or @author',
      spellcheck: 'false', autocomplete: 'off', input: draw, keydown: browse,
      title: 'Use ↑ and ↓ to browse matches. Esc clears the filters.',
      'aria-keyshortcuts': 'ArrowDown ArrowUp Escape',
      'aria-description': 'Use the arrow keys to browse pull requests and Escape to clear filters.',
    });
    function browse(event) {
      const fromSearch = event.target === search;
      if (fromSearch) event.stopPropagation();
      if (!cardsMode || event.isComposing || event.defaultPrevented ||
          event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return;
      if (!fromSearch && !event.target.matches('.inbox-title')) return;

      if (event.key === 'Escape') {
        if (fromSearch && !(active || repository || search.value)) return;
        event.preventDefault();
        event.stopPropagation();
        // Holding Escape on a title must not clear the query after focus returns.
        if (event.repeat) return;
        if (fromSearch) reset();
        else search.focus();
        return;
      }
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
      const links = [...results.querySelectorAll('.inbox-title')];
      if (!links.length) return;
      const down = event.key === 'ArrowDown';
      const destination = fromSearch
        ? (down ? links[0] : links.at(-1))
        : links[links.indexOf(event.target) + (down ? 1 : -1)];
      event.preventDefault();
      event.stopPropagation();
      (destination || search).focus();
    }
    function reset() {
      active = '';
      repository = '';
      search.value = '';
      draw();
      search.focus();
    }
    const clear = el('button', {
      type: 'button', class: 'inbox-clear', 'aria-label': 'Clear filters',
      title: 'Clear filters (Esc)', click: reset,
    }, icon('close', 14), el('span', {}, 'Clear filters'));
    const view = el('button', {
      type: 'button', class: 'inbox-view',
      click: (event) => {
        if (!event.isTrusted) return;
        cardsMode = !cardsMode;
        show();
        save('inboxCards', cardsMode);
      },
    });
    const sort = el('select', {
      class: 'inbox-sort', 'aria-label': 'Sort pull requests', title: 'Sort within each group', change: draw,
    }, ...orderOptions.map(([value, label]) => el('option', { value }, label)));
    const compact = el('button', {
      type: 'button', class: 'inbox-compact', 'aria-label': 'Compact rows',
      click: (event) => {
        if (!event.isTrusted) return;
        const enabled = !surface.hasAttribute('data-compact');
        setCompact(enabled);
        save('inboxCompact', enabled);
      },
    });
    const query = el('div', { class: 'inbox-query' },
      el('label', { class: 'search' }, icon('search'), search), clear);
    const controls = el('div', { class: 'inbox-controls' }, query, sort, compact, view);
    const repoName = el('span', {});
    const repoFilter = el('button', {
      type: 'button', class: 'inbox-repo-filter', 'aria-label': 'Clear repository',
      click: () => { repository = ''; draw(); search.focus(); },
    }, icon('repo', 14), repoName, icon('close', 13));
    const tabs = el('div', { class: 'inbox-tabs', role: 'group', 'aria-label': 'Filter by status' });
    const results = el('div', { class: 'inbox-results', keydown: browse });
    const message = el('p', { class: 'inbox-message', role: 'status' });
    const partial = el('p', { class: 'inbox-note', role: 'status' },
      'Some sections are only partly loaded. Use GitHub view to expand them.');
    const buttons = new Map();
    for (const [kind, label, glyph] of groups) {
      if (kind === 'draft') continue;
      const count = el('span', { class: 'inbox-count' });
      const button = el('button', {
        class: 'inbox-filter ' + kind, type: 'button', title: 'Show ' + label + ' only. Click again to see all.',
        click: () => { active = active === kind ? '' : kind; draw(); },
      }, icon(glyph, 17), label, count);
      tabs.append(button);
      buttons.set(kind, { button, count });
    }
    const surface = el('div', { class: 'inbox-surface' }, repoFilter, tabs, partial, message, results);
    box.append(controls, surface);

    function card(item) {
      const meta = el('div', { class: 'inbox-meta' },
        icon('repo', 14), el('button', {
          type: 'button', class: 'inbox-repo',
          'aria-pressed': Boolean(repository), title: repository ? 'Clear repository filter' : 'Show only ' + item.repo,
          click: () => {
            repository = repository ? '' : item.repo;
            draw();
            (repository ? repoFilter : search).focus();
          },
        }, item.repo),
        el('span', { class: 'inbox-number' }, '#' + item.number));
      if (item.author) meta.append(el('span', { class: 'inbox-author' }, '@' + item.author));
      if (item.updated) meta.append(el('span', { class: 'inbox-time' }, item.updated));
      const status = el('div', { class: 'inbox-status' },
        el('span', { class: 'inbox-review' }, item.review || item.reason));
      if (item.checks) status.append(el('span', { title: 'Checks', 'aria-label': 'Checks ' + item.checks, class: 'inbox-checks' },
        icon('checks', 14), item.checks));
      if (item.comments) status.append(el('span', { title: 'Comments', 'aria-label': item.comments + ' comments', class: 'inbox-comments' },
        icon('changes', 14), item.comments));
      const link = el('a', {
        href: item.href, class: 'inbox-title', 'aria-keyshortcuts': 'ArrowDown ArrowUp Escape',
      }, item.title);
      return el('article', { 'data-fl-card': '', class: 'inbox-card' }, meta, link, status);
    }

    function showPagers() {
      for (const { root, kind, reason } of pages) {
        const on = cardsMode && loaded;
        root.toggleAttribute('data-fl-inbox-source', Boolean(on && active && active !== kind));
        if (on) root.setAttribute('data-fl-inbox-more', pages.length > 1 ? reason : '');
        else root.removeAttribute('data-fl-inbox-more');
      }
    }

    function draw() {
      showPagers();
      clear.hidden = !cardsMode || !(search.value || active || repository);
      repoFilter.hidden = !repository;
      repoFilter.title = repository ? 'Clear repository filter for ' + repository : 'Clear repository';
      repoFilter.setAttribute('aria-label', repoFilter.title);
      repoName.textContent = repository;
      const matchesQuery = matchQuery(search.value);
      const visible = rows.filter((item) =>
        (!repository || item.repo.toLowerCase() === repository.toLowerCase()) && matchesQuery(item));
      const sections = [];
      for (const [kind, label, glyph] of groups) {
        const matches = visible.filter((item) => item.kind === kind);
        // Several GitHub review queues share a single Needs action tab.
        const page = kind !== 'action' && !repository && !search.value &&
          pages.find((p) => p.kind === kind && p.loaded === matches.length);
        const control = buttons.get(kind);
        if (control) {
          control.button.setAttribute('aria-pressed', active === kind);
          control.count.textContent = page ? page.loaded + ' / ' + page.total : matches.length;
        }
        if (!matches.length || (active && active !== kind)) continue;
        sections.push(el('section', { class: 'inbox-section ' + kind },
          el('h2', {}, icon(glyph), label, el('span', {}, page ? page.loaded + ' of ' + page.total + ' loaded' : matches.length)),
          el('div', { class: 'inbox-grid' }, ...orderCards(matches, sort.value).map(card))));
      }
      results.replaceChildren(...sections);
      message.hidden = sections.length > 0;
      message.textContent = message.hidden ? '' : 'No matching pull requests in this view.';
      if (!message.hidden) {
        message.append(el('button', { type: 'button', class: 'reset', click: reset }, 'Show all'));
      }
    }

    function setCompact(enabled) {
      if (compact.getAttribute('aria-pressed') === String(enabled)) return;
      surface.toggleAttribute('data-compact', enabled);
      compact.replaceChildren(icon(enabled ? 'check' : 'compact', 15), el('span', {}, 'Compact'));
      compact.setAttribute('aria-pressed', String(enabled));
      compact.title = enabled ? 'Switch back to full cards' : 'Show compact rows';
    }

    function show() {
      for (const node of sources) node.toggleAttribute('data-fl-inbox-source', cardsMode && loaded);
      showPagers();
      surface.hidden = !cardsMode;
      query.hidden = !cardsMode;
      compact.hidden = !cardsMode;
      sort.hidden = !cardsMode;
      clear.hidden = !cardsMode || !(search.value || active || repository);
      view.replaceChildren(icon(cardsMode ? 'list' : 'cards', 15), cardsMode ? 'GitHub view' : 'Cards');
    }

    // Leave the native list visible if the extension stylesheet cannot be loaded.
    const sheet = box.getRootNode().querySelector('link');
    sheet.addEventListener('load', () => {
      if (host.isConnected) { loaded = true; show(); }
    }, { once: true });

    function update(data, cards, compactRows) {
      // Replacing the first group can move the entire shadow host.
      const focus = box.getRootNode().activeElement;
      const focusedCard = focus?.closest('[data-fl-card]')?.querySelector('.inbox-title')?.href;
      const rect = focusedCard && focus.matches(':focus-visible') && focus.getBoundingClientRect();
      const wasVisible = rect && rect.bottom > 0 && rect.top < innerHeight;
      for (const node of sources) if (!data.sources.has(node)) clearMarks(node);
      for (const { root } of pages) if (!data.pages.some((p) => p.root === root)) clearMarks(root);
      sources = data.sources;
      pages = data.pages;
      if (host.nextElementSibling !== data.anchor) data.anchor.before(host);
      partial.hidden = !data.partial;
      cardsMode = cards;
      setCompact(compactRows);
      const nextSignature = JSON.stringify([data.cards, pages.map(({ kind, loaded, total }) => [kind, loaded, total])]);
      if (nextSignature !== signature) {
        rows = data.cards;
        signature = nextSignature;
        draw();
      }
      show();
      if (focus && focus !== box.getRootNode().activeElement) {
        const link = [...results.querySelectorAll('.inbox-title')].find((a) => a.href === focusedCard);
        const field = focus.matches('.inbox-repo') ? link?.closest('article').querySelector('.inbox-repo') : link;
        const target = focus.isConnected ? focus : field;
        (cardsMode ? target || search : view).focus({ preventScroll: !wasVisible });
      }
    }

    function destroy() {
      for (const node of sources) clearMarks(node);
      for (const { root } of pages) clearMarks(root);
      document.querySelectorAll('[data-fl-inbox-source],[data-fl-inbox-more]').forEach(clearMarks);
      pages = [];
      sources.clear();
      host.remove();
    }

    return { box, host, update, destroy };
  }

  const api = { container, observe, read, create, sectionInfo, pullRef, matchQuery, orderCards, layoutChoices };
  globalThis.ForklightInbox = api;
  if (typeof module === 'object') module.exports = api;
})();
