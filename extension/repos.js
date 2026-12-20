((root) => {
  'use strict';

  const EXCLUDED =
    'nav, header, footer, aside, [role="navigation"], [role="banner"], [role="contentinfo"], ' +
    '#readme, .readme, .markdown-body, .file-navigation, [data-testid="file-tree"], ' +
    '.react-directory-row, [data-testid="issues-list"], [data-testid="pull-requests-list"], .js-issue-row';
  const RESERVED_OWNERS = new Set(
    (
      'about account apps collections contact customer-stories dashboard discussions enterprise events explore ' +
      'features issues join login logout marketplace new notifications organizations orgs packages pricing ' +
      'projects pulls readme search security sessions settings signup site sponsors stars team topics trending users watching'
    ).split(' ')
  );
  const CONTAINER_SPECS = [
    [
      '#user-repositories-list, [data-listview-repos-list="true"], react-app[app-name="org-repos-list"] [data-listview-component="items-list"], react-app[app-name="user-repos-list"] [data-listview-component="items-list"], react-app[app-name="repos-list"] [data-listview-component="items-list"], #org-repositories, [data-autosearch-results-container="org-repositories"], [data-testid="org-repositories"]',
      [
        '[data-listview-item-title-container="true"] h3 a[href]',
        'h3 a[itemprop~="codeRepository"]',
        'h3 a[data-hovercard-type="repository"]',
        'h3 a[href]',
      ],
    ],
    ['[data-autosearch-results-container="user-repositories-list"]', ['h3 a[itemprop~="codeRepository"]']],
  ];
  const ROW_SEL =
    '[data-listview-component="items-list"] > li, ul > li, li[itemprop~="owns"], [data-testid="repository-list-item"]';
  const DESC_SEL =
    'p[itemprop~="description"], .repos-list-description, [data-testid="repository-description"], .repo-description';
  const LANG_SELS = [
    '[itemprop~="programmingLanguage"]',
    '[class*="PrimaryLanguageName"]',
    '[data-testid="language-name"]',
    '[class*="LanguageLabelContainer"]',
  ];
  const BADGE_SEL = '[data-listview-item-visibility-label="true"], .Label, [data-component="Label"]';
  const TOPIC_SEL = '.topic-tag, [data-testid$="-topic-link"], [class*="TopicsList"]';
  const SLUG_RE = /^[A-Za-z0-9._-]+$/;
  const TYPE_CHECKS = {
    all: () => true,
    original: (r) => !r.fork,
    fork: (r) => Boolean(r.fork),
    archived: (r) => Boolean(r.archived),
    private: (r) => Boolean(r.private),
    pinned: (_, p) => Boolean(p),
  };

  const clean = (s) => (typeof s === 'string' ? s.replace(/\s+/g, ' ').trim() : '');
  const pick = (el, sels) => sels.map((s) => el.querySelector(s)).find(Boolean) || null;
  const isTopic = (el) =>
    Boolean(el.closest(TOPIC_SEL) || /TopicLabel/i.test(el.getAttribute('class') || ''));

  function parseRepoSlug(rawHref) {
    if (typeof rawHref !== 'string') return null;
    const href = rawHref.trim();
    if (!href || href[0] === '#' || href.startsWith('//')) return null;
    let path = href;
    if (/^[a-z][a-z0-9+.-]*:/i.test(href)) {
      let url;
      try {
        url = new URL(href);
      } catch {
        return null;
      }
      if (
        url.protocol !== 'https:' ||
        url.hostname !== 'github.com' ||
        url.username ||
        url.password ||
        url.port ||
        url.search ||
        url.hash
      )
        return null;
      path = url.pathname;
    } else if (!href.startsWith('/') || href.includes('?') || href.includes('#')) {
      return null;
    }
    const parts = path.replace(/^\/+|\/+$/g, '').split('/');
    if (parts.length !== 2) return null;
    const [owner, repo] = parts;
    if (
      /^\.\.?$/.test(owner) ||
      /^\.\.?$/.test(repo) ||
      RESERVED_OWNERS.has(owner.toLowerCase()) ||
      !SLUG_RE.test(owner) ||
      !SLUG_RE.test(repo)
    )
      return null;
    return `${owner}/${repo}`;
  }

  function extractParent(row, titleAnchor, slug, descEl) {
    const lowerSlug = slug.toLowerCase();
    for (const a of row.querySelectorAll('a[href]')) {
      if (a === titleAnchor || descEl?.contains(a) || a.closest('[role="tooltip"]') || isTopic(a)) continue;
      const parentSlug = parseRepoSlug(a.getAttribute('href'));
      const parentEl = a.parentElement;
      if (
        !parentSlug ||
        parentSlug.toLowerCase() === lowerSlug ||
        !parentEl ||
        parentEl === row ||
        descEl?.contains(parentEl)
      )
        continue;
      const before = [];
      for (const n of parentEl.childNodes) {
        if (n === a) break;
        if (n.nodeType !== 1 || !n.matches('svg, [role="tooltip"]')) before.push(n.textContent || '');
      }
      if (/\bforked\s+from\s*$/i.test(clean(before.join(' ')))) return parentSlug;
    }
    return null;
  }

  function readEmbeddedForks(container) {
    const raw = container
      .closest('react-app[app-name="org-repos-list"]')
      ?.querySelector('script[data-target="react-app.embeddedData"]')?.textContent;
    let repos;
    try {
      repos = raw && JSON.parse(raw)?.payload?.orgReposPageRoute?.repositories;
    } catch {
      return null;
    }
    if (!Array.isArray(repos)) return null;
    return new Map(
      repos
        .filter(
          (r) => typeof r?.owner === 'string' && typeof r?.name === 'string' && typeof r?.isFork === 'boolean'
        )
        .map((r) => [`${r.owner}/${r.name}`.toLowerCase(), r.isFork])
    );
  }

  function extractRow(el, titleSels, embeddedForks) {
    if (el.closest(EXCLUDED)) return null;
    let titleAnchor = null,
      slug = null;
    for (const sel of titleSels) {
      for (const a of el.querySelectorAll(sel)) {
        if (a.closest(EXCLUDED)) continue;
        const parsed = parseRepoSlug(a.getAttribute('href'));
        if (parsed) {
          titleAnchor = a;
          slug = parsed;
          break;
        }
      }
      if (slug) break;
    }
    if (!slug) return null;

    const descEl = el.querySelector(DESC_SEL);
    const langEl = pick(el, LANG_SELS);
    const parent = extractParent(el, titleAnchor, slug, descEl);
    let archived = el.classList.contains('archived');
    let isPrivate = el.classList.contains('private');
    let fork = Boolean(parent) || el.classList.contains('fork');

    for (const badge of el.querySelectorAll(BADGE_SEL)) {
      if (
        descEl?.contains(badge) ||
        badge.closest('[role="tooltip"], button, a[href*="/search?"]') ||
        isTopic(badge)
      )
        continue;
      const label = clean(badge.textContent);
      const isVis = badge.getAttribute('data-listview-item-visibility-label') === 'true';
      if (
        /^(?:(?:public|private|internal)\s+)?archive(?:d)?$/i.test(label) ||
        (isVis && /\barchive(?:d)?\b/i.test(label))
      )
        archived = true;
      if (/^private(?:\s+(?:archive|archived|template|fork))?$/i.test(label)) isPrivate = true;
      if (/^(?:(?:public|private|internal)\s+)?fork$/i.test(label)) fork = true;
    }
    if (!fork && embeddedForks?.get(slug.toLowerCase()) === true) fork = true;

    return {
      element: el,
      slug,
      name: slug.split('/')[1],
      description: descEl ? clean(descEl.textContent) : '',
      fork,
      parent,
      archived,
      private: isPrivate,
      language: langEl && !descEl?.contains(langEl) ? clean(langEl.textContent) : '',
    };
  }

  function findList(doc) {
    if (!doc?.querySelectorAll) return null;
    for (const [containerSel, titleSels] of CONTAINER_SPECS) {
      for (const container of doc.querySelectorAll(containerSel)) {
        if (container.closest(EXCLUDED)) continue;
        const rowEls = [...container.querySelectorAll(ROW_SEL)].filter(
          (el, _, all) => !all.some((p) => p !== el && p.contains(el))
        );
        const embeddedForks = readEmbeddedForks(container);
        const rows = rowEls.map((el) => extractRow(el, titleSels, embeddedForks)).filter(Boolean);
        if (rows.length) return { container, rows };
      }
    }
    return null;
  }

  function matches(row, filter) {
    if (!row || typeof row !== 'object') return false;
    const { type = 'all', query = '', pinned = false } = filter || {};
    if (!Object.hasOwn(TYPE_CHECKS, type) || !TYPE_CHECKS[type](row, pinned)) return false;
    const q = typeof query === 'string' ? query.trim().toLowerCase() : '';
    if (!q) return true;
    const haystack = [row.name, row.parent, row.slug, row.description, row.language]
      .filter((v) => typeof v === 'string' && v)
      .join('\n')
      .toLowerCase();
    return q.split(/\s+/).every((term) => haystack.includes(term));
  }

  const api = { findList, matches, parseRepoSlug };
  root.ForklightRepos = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
