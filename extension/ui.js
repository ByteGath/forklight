(() => {
  'use strict';

  const F = globalThis.Forklight;
  const ns = 'http://www.w3.org/2000/svg';
  const strokes = {
    attention: 'M12 3 2 20h20L12 3zM12 9v4m0 3v.5',
    cards: 'M3 4h8v7H3zM14 4h7v7h-7zM3 14h8v6H3zM14 14h7v6h-7z',
    compact: 'M3 5h18v5H3zM3 14h18v5H3z',
    list: 'M3 6h1m4 0h13M3 12h1m4 0h13M3 18h1m4 0h13',
    checks: 'M3 12h4l3-8 4 16 3-8h4',
    edit: 'M3 21l1-5L17 3l4 4L8 20zM14 6l4 4',
    repo: 'M5 19V5a2 2 0 0 1 2-2h12v18H7a2 2 0 0 1 0-4h12M9 7v6',
    fork: 'M6 8v1a3 3 0 0 0 3 3h6a3 3 0 0 0 3-3V8M12 12v4M8.5 5.5a2.5 2.5 0 1 1-5 0a2.5 2.5 0 1 1 5 0M20.5 5.5a2.5 2.5 0 1 1-5 0a2.5 2.5 0 1 1 5 0M14.5 18.5a2.5 2.5 0 1 1-5 0a2.5 2.5 0 1 1 5 0',
    pin: 'm9 3 10 0-2 3v5l3 3v1H6v-1l3-3V6L7 3zM13 15v6',
    search: 'M17 10.5a6.5 6.5 0 1 1-13 0a6.5 6.5 0 1 1 13 0M15.5 15.5 21 21',
    close: 'm6 6 12 12M6 18 18 6',
    arrow: 'm9 6 6 6-6 6',
    back: 'M20 12H4m7-7-7 7 7 7',
    settings:
      'M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 1-4 0a2 2 0 1 1 4 0M17 17a2 2 0 1 1-4 0a2 2 0 1 1 4 0',
    menu: 'M4 6h16M4 12h16M4 18h16',
    star: 'm12 3 2.9 5.8 6.5.9-4.7 4.6 1.1 6.4-5.8-3-5.8 3 1.1-6.4-4.7-4.6 6.5-.9z',
    bell: 'M6 10a6 6 0 0 1 12 0v3l2 4H4l2-4zM10 20a3 3 0 0 0 4 0',
    issue: 'M21 12a9 9 0 1 1-18 0a9 9 0 1 1 18 0M13 12a1 1 0 1 1-2 0a1 1 0 1 1 2 0',
    clock: 'M21 12a9 9 0 1 1-18 0a9 9 0 1 1 18 0M12 7v5l3 2',
    check: 'M21 12a9 9 0 1 1-18 0a9 9 0 1 1 18 0m-13 0 3 3 5-6',
    changes: 'M4 4h16v12h-9l-5 4v-4H4zM8 8h8M8 12h4',
    closed: 'M21 12a9 9 0 1 1-18 0a9 9 0 1 1 18 0M8 12h8',
    archive: 'M3 4h18v5H3zM5 9v11h14V9M10 13h4',
    lock: 'M5 10h14v10H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v2',
    globe: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M3 12h18M12 3c-5 4-5 14 0 18 5-4 5-14 0-18',
    building: 'M5 21V3h14v18M3 21h18M9 7h1m4 0h1M9 11h1m4 0h1M10 21v-5h4v5',
    pr: 'M6 8v8M11 6h4a3 3 0 0 1 3 3v7M14 3l-3 3 3 3M8.5 5.5a2.5 2.5 0 1 1-5 0a2.5 2.5 0 1 1 5 0M8.5 18.5a2.5 2.5 0 1 1-5 0a2.5 2.5 0 1 1 5 0M20.5 18.5a2.5 2.5 0 1 1-5 0a2.5 2.5 0 1 1 5 0',
    merge:
      'M6 8v8M6 8c2 4 5 6 10 6M8.5 5.5a2.5 2.5 0 1 1-5 0a2.5 2.5 0 1 1 5 0M8.5 18.5a2.5 2.5 0 1 1-5 0a2.5 2.5 0 1 1 5 0M21 14a2.5 2.5 0 1 1-5 0a2.5 2.5 0 1 1 5 0',
  };

  function icon(name, size = 16) {
    const svg = document.createElementNS(ns, 'svg');
    const attr = {
      width: size,
      height: size,
      viewBox: '0 0 24 24',
      fill: 'none',
      stroke: 'currentColor',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'stroke-width': 1.8,
      'aria-hidden': 'true',
    };
    for (const [k, v] of Object.entries(attr)) svg.setAttribute(k, v);
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', name === 'logo' ? 'M6 19V5M6 18c0-7 12-3 12-13' : strokes[name]);
    svg.append(path);
    if (name === 'logo') {
      svg.setAttribute('stroke-width', 2.4);
      for (const [x, y] of [
        [6, 5],
        [6, 19],
        [18, 5],
      ]) {
        const dot = document.createElementNS(ns, 'circle');
        dot.setAttribute('cx', x);
        dot.setAttribute('cy', y);
        dot.setAttribute('r', 2.6);
        dot.setAttribute('stroke', 'none');
        dot.setAttribute('fill', x === 18 ? 'var(--fl-tip)' : 'currentColor');
        svg.append(dot);
      }
    }
    return svg;
  }

  function el(tag, attrs, ...children) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(attrs || {})) {
      if (typeof value === 'function') node.addEventListener(key, value);
      else if (value != null) node.setAttribute(key, value);
    }
    for (const child of children) if (child != null) node.append(child);
    return node;
  }

  function button(label, glyph, click, cls = 'small') {
    return el(
      'button',
      { type: 'button', class: cls, 'aria-label': label, title: label, click },
      icon(glyph)
    );
  }

  function mount(kind, mode = 'open') {
    const host = el(kind === 'row-actions' ? 'span' : 'div', { 'data-forklight': kind });
    const root = host.attachShadow({ mode });
    const sheet = el('link', { rel: 'stylesheet', href: chrome.runtime.getURL('controls.css') });
    const box = el('div', { class: 'fl ' + kind });
    host.style.visibility = 'hidden';
    sheet.onload = () => {
      host.style.visibility = '';
    };
    root.append(sheet, box);
    return { host, box };
  }

  function appearance(box, prefs, dark) {
    box.dataset.theme = prefs.skin;
    box.dataset.mode = dark ? 'dark' : 'light';
    const palette = F.accents[prefs.accent];
    box.style.setProperty('--fl-accent', palette[dark ? 1 : 0]);
  }

  globalThis.ForklightUI = { el, icon, button, mount, appearance };
})();
