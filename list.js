// Copyright LanDen Labs - Dennis Lang 2026
// Source: https://github.com/landenlabs/chrome-status-bar
// Author: https://landenlabs.com
// Licensed under the Apache License, Version 2.0 (see LICENSE).
// List page: shows every link (or image) collected from a page, one row each.
// For images the page is split: list on the left, a viewer on the right.
const titleEl = document.getElementById('title');
const sourceEl = document.getElementById('source');
const statusEl = document.getElementById('status');
const filterEl = document.getElementById('filter');
const minSizeEl = document.getElementById('minSize');
const unknownEl = document.getElementById('unknown');
const listEl = document.getElementById('list');
const listPane = document.getElementById('listPane');
const sash = document.getElementById('sash');
const viewerInfo = document.getElementById('viewerInfo');
const openTabBtn = document.getElementById('openTab');
const stage = document.getElementById('stage');

const id = new URLSearchParams(location.search).get('id');
const rows = []; // { row, item, haystack }
let pageUrl = '';
let selected = null; // entry from rows

function el(tag, className, text) {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text != null) e.textContent = text;
  return e;
}

function render(data) {
  const isImages = data.kind === 'images';
  const noun = isImages ? 'Images' : 'Links';
  pageUrl = data.pageUrl;
  titleEl.textContent = `${noun} (${data.items.length})`;
  document.title = `${noun} — ${data.pageTitle || data.pageUrl}`;
  if (isImages) {
    document.body.classList.add('images');
    document.getElementById('hint').hidden = false;
    document.querySelector('.sizeFilter').hidden = false;
    restoreSash();
  }

  sourceEl.textContent = 'From: ';
  const src = el('a', '', data.pageTitle || data.pageUrl);
  src.href = data.pageUrl;
  src.title = data.pageUrl;
  sourceEl.appendChild(src);

  if (isImages) renderImageTable(data.items);
  else renderLinkList(data.items);
  applyFilter();
}

function urlLink(url) {
  const a = el('a', 'url', url);
  a.href = url;
  a.title = url;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  return a;
}

function textCell(tag, item, none) {
  const text = item.text || none;
  const e = el(tag, item.text ? 'text' : 'text none', text);
  e.title = text;
  return e;
}

// Links: numbered rows of text and URL.
function renderLinkList(items) {
  const frag = document.createDocumentFragment();
  items.forEach((item, i) => {
    const row = el('div', 'row');
    row.appendChild(el('span', 'num', i + 1));
    row.appendChild(textCell('span', item, '(no text)'));
    if (item.info) row.appendChild(el('span', 'info', item.info));
    row.appendChild(urlLink(item.url));
    frag.appendChild(row);
    rows.push({ row, item, haystack: `${item.text || ''} ${item.info || ''} ${item.url}`.toLowerCase() });
  });
  listEl.appendChild(frag);
}

// Images: a table whose column headers sort it.
// Each header click cycles ascending → descending → page order.
const COLUMNS = [
  { key: 'width', label: 'Width', cls: 'c-w', numeric: true },
  { key: 'height', label: 'Height', cls: 'c-h', numeric: true },
  { key: 'type', label: 'Type', cls: 'c-type' },
  { key: 'text', label: 'Text', cls: 'c-text' },
  { key: 'url', label: 'Link', cls: 'c-url' },
];
let tbody = null;
let sortKey = null;
let sortDir = 0; // 1 ascending, -1 descending, 0 page order

// Older lists stored before items had a type field: take it from the info text.
const typeOf = (item) => item.type ?? (item.info || '').split(' · ').slice(1).join(' ');

function renderImageTable(items) {
  const table = el('table', 'grid');
  const colgroup = el('colgroup');
  const headRow = el('tr');
  for (const c of COLUMNS) {
    colgroup.appendChild(el('col', c.cls));
    const th = el('th', c.numeric ? 'n' : '', c.label);
    th.dataset.key = c.key;
    th.title = `Sort by ${c.label.toLowerCase()}`;
    th.appendChild(el('span', 'arrow'));
    th.addEventListener('click', () => sortBy(c.key));
    headRow.appendChild(th);
  }
  const thead = el('thead');
  thead.appendChild(headRow);
  tbody = el('tbody');
  table.append(colgroup, thead, tbody);

  items.forEach((item, i) => {
    const row = el('tr', 'row');
    const unknown = item.status || 'unknown';
    for (const dim of ['width', 'height']) {
      const td = el('td', item[dim] ? 'n' : 'n unknown', item[dim] || '?');
      if (!item[dim]) td.title = `Size unknown (${unknown})`;
      row.appendChild(td);
    }
    const type = typeOf(item);
    row.appendChild(el('td', 'type', type));
    row.appendChild(textCell('td', item, '(no alt text)'));
    const urlTd = el('td');
    const url = urlLink(item.url);
    urlTd.appendChild(url);
    row.appendChild(urlTd);

    const entry = {
      row, item, index: i, type,
      haystack: `${item.text || ''} ${item.info || ''} ${item.url}`.toLowerCase(),
    };
    // Plain click shows the image in the viewer; Cmd/Ctrl/middle-click opens a tab.
    row.addEventListener('click', (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      if (e.metaKey || e.ctrlKey) openImageTab(item.url, true);
      else select(entry);
    });
    url.addEventListener('auxclick', (e) => {
      if (e.button !== 1) return;
      e.preventDefault();
      openImageTab(item.url, true);
    });
    tbody.appendChild(row);
    rows.push(entry);
  });
  listEl.appendChild(table);
}

function sortValue(entry, key) {
  if (key === 'type') return entry.type;
  return entry.item[key] || (key === 'width' || key === 'height' ? 0 : '');
}

function sortBy(key) {
  if (key !== sortKey) { sortKey = key; sortDir = 1; }
  else sortDir = sortDir === 1 ? -1 : sortDir === -1 ? 0 : 1;
  const numeric = COLUMNS.find((c) => c.key === key).numeric;
  rows.sort((a, b) => {
    if (!sortDir) return a.index - b.index;
    const va = sortValue(a, key);
    const vb = sortValue(b, key);
    // Unknown sizes and empty text always go last, whichever the direction.
    const ea = numeric ? !va : va === '';
    const eb = numeric ? !vb : vb === '';
    if (ea !== eb) return ea ? 1 : -1;
    const d = numeric ? va - vb : String(va).localeCompare(String(vb), undefined, { sensitivity: 'base', numeric: true });
    return d * sortDir || a.index - b.index;
  });
  tbody.append(...rows.map((r) => r.row));
  for (const th of document.querySelectorAll('.grid th')) {
    const on = sortDir && th.dataset.key === sortKey;
    th.querySelector('.arrow').textContent = on ? (sortDir === 1 ? '▲' : '▼') : '';
  }
  if (selected) selected.row.scrollIntoView({ block: 'nearest' });
}

function updateStatus() {
  const shown = visibleRows().length;
  statusEl.textContent = shown === rows.length ? '' : `${shown} of ${rows.length} shown`;
}

const visibleRows = () => rows.filter((r) => !r.row.classList.contains('hidden'));

// Text filter for both lists; for images also the min-size / unknown-size filter.
function applyFilter() {
  const q = filterEl.value.trim().toLowerCase();
  const isImages = document.body.classList.contains('images');
  const minSize = Math.max(0, Number(minSizeEl.value) || 0);
  const includeUnknown = unknownEl.checked;
  for (const r of rows) {
    let show = !q || r.haystack.includes(q);
    if (show && isImages) {
      const { width = 0, height = 0 } = r.item;
      show = width && height ? Math.min(width, height) >= minSize : includeUnknown;
    }
    r.row.classList.toggle('hidden', !show);
  }
  updateStatus();
}
filterEl.addEventListener('input', applyFilter);
minSizeEl.addEventListener('input', applyFilter);
unknownEl.addEventListener('change', applyFilter);

// ---------- Image viewer ----------
// Image requests from this tab get the source page as Referer (rule set up by
// background.js), since many image hosts deny requests without it.
function openImageTab(url, background) {
  if (!/^https?:/.test(url)) return;
  chrome.runtime.sendMessage({ type: 'open-image', url, pageUrl, background });
}

function select(entry) {
  if (selected) selected.row.classList.remove('selected');
  selected = entry;
  entry.row.classList.add('selected');
  entry.row.scrollIntoView({ block: 'nearest' });

  const { item } = entry;
  const label = [item.text, item.url].filter(Boolean).join(' — ');
  viewerInfo.textContent = 'Loading…';
  viewerInfo.title = item.url;
  openTabBtn.disabled = !/^https?:/.test(item.url);
  stage.replaceChildren();
  stage.classList.add('fit');

  const img = new Image();
  img.alt = item.text || '';
  img.addEventListener('load', () => {
    if (selected !== entry) return;
    viewerInfo.textContent = `${img.naturalWidth}×${img.naturalHeight} · ${label}`;
  });
  img.addEventListener('error', () => {
    if (selected !== entry) return;
    viewerInfo.textContent = label;
    const why = item.url.startsWith('data:') && item.url.endsWith('...')
      ? 'Inline (data:) image was too long to keep; open the original page to see it.'
      : 'Image failed to load.';
    stage.replaceChildren(el('div', 'msg', why));
  });
  img.addEventListener('click', () => stage.classList.toggle('fit'));
  img.src = item.url;
  stage.appendChild(img);
}

openTabBtn.addEventListener('click', () => {
  if (selected) openImageTab(selected.item.url, false);
});

// Up/Down step through the visible (filtered) images.
document.addEventListener('keydown', (e) => {
  if (!document.body.classList.contains('images')) return;
  if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
  if (e.altKey || e.metaKey || e.ctrlKey || e.shiftKey) return;
  if (e.target === minSizeEl) return; // arrows step the number there
  const list = visibleRows();
  if (!list.length) return;
  e.preventDefault();
  let i = list.indexOf(selected);
  if (i < 0) i = e.key === 'ArrowDown' ? 0 : list.length - 1;
  else i = (i + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length;
  select(list[i]);
});

// ---------- Draggable sash ----------
const SASH_KEY = 'listPaneWidth';
function setPaneWidth(px) {
  const max = document.getElementById('split').clientWidth - 126; // keep viewer usable
  listPane.style.width = `${Math.max(120, Math.min(px, max))}px`;
}
function restoreSash() {
  const w = Number(localStorage.getItem(SASH_KEY));
  if (w) setPaneWidth(w);
}
sash.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  sash.setPointerCapture(e.pointerId);
  document.body.classList.add('dragging');
  const startX = e.clientX;
  const startW = listPane.getBoundingClientRect().width;
  const move = (ev) => setPaneWidth(startW + ev.clientX - startX);
  const up = () => {
    sash.removeEventListener('pointermove', move);
    sash.removeEventListener('pointerup', up);
    sash.removeEventListener('pointercancel', up);
    document.body.classList.remove('dragging');
    localStorage.setItem(SASH_KEY, Math.round(listPane.getBoundingClientRect().width));
  };
  sash.addEventListener('pointermove', move);
  sash.addEventListener('pointerup', up);
  sash.addEventListener('pointercancel', up);
});
sash.addEventListener('dblclick', () => {
  listPane.style.width = '';
  localStorage.removeItem(SASH_KEY);
});

// The data stays in session storage so reloading this tab still works;
// background.js removes it when the tab is closed.
chrome.storage.session.get(id, (s) => {
  const data = s && s[id];
  if (!data) {
    titleEl.textContent = 'List not available';
    statusEl.textContent = 'This list has expired. Click Links or Images in the status bar again.';
    filterEl.hidden = true;
    return;
  }
  render(data);
});
