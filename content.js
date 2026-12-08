// Copyright LanDen Labs - Dennis Lang 2026
// Source: https://github.com/landenlabs/chrome-status-bar
// Author: https://landenlabs.com
// Licensed under the Apache License, Version 2.0 (see LICENSE).
// Page Status Bar - permanent top/bottom bar with link/image counts and hover info.
(() => {
  const HOST_ID = '__page-status-bar-host';
  if (window.top !== window || document.getElementById(HOST_ID)) return; // frames: see frame.js
  const { imageType, videoInfo, findVideo, VIDEO_EVENTS } = PSB_MEDIA;

  const BAR_HEIGHT = 22;
  const FONT = '12px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  const ELLIPSIS = '...';
  const TEXT_PAD = 6; // float mode: side padding of the hover text's backing

  // ---------- Build the bar inside a closed shadow root (isolated from page CSS) ----------
  const host = document.createElement('div');
  host.id = HOST_ID;
  host.style.cssText =
    `all:initial;position:fixed;left:0;right:0;height:${BAR_HEIGHT}px;` +
    'z-index:2147483647;display:block;';
  const root = host.attachShadow({ mode: 'closed' });
  root.innerHTML = `
    <style>
      .bar {
        box-sizing: border-box; height: ${BAR_HEIGHT}px; width: 100%;
        display: flex; align-items: center; gap: 12px; padding: 0 8px;
        background: #1f2328; color: #e6edf3; border: 0 solid #444c56;
        font: ${FONT}; line-height: ${BAR_HEIGHT}px; white-space: nowrap;
        overflow: hidden; cursor: default; user-select: none;
      }
      .counts { flex: 0 0 auto; display: flex; gap: 4px; }
      .counts button {
        all: unset; box-sizing: border-box; height: 18px; padding: 0 6px;
        border: 1px solid #444c56; border-radius: 4px; color: #9da7b3;
        font: ${FONT}; line-height: 16px; cursor: pointer;
      }
      .counts button:hover { background: #30363d; border-color: #768390; }
      .counts button:focus-visible { outline: 1px solid #79c0ff; }
      .counts b { color: #e6edf3; font-weight: 600; }
      .info { flex: 1 1 auto; min-width: 0; display: flex; gap: 10px; overflow: hidden; }
      .img { flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; color: #f2cc60; }
      .url { flex: 1 1 0; min-width: 0; overflow: hidden; color: #8fd3ff; }
      .info.has-img .img { max-width: 65%; }
      .url.src { color: #a5d6a7; }
      :host([data-pos="bottom"]) .bar { border-top-width: 1px; }
      :host([data-pos="top"]) .bar { border-bottom-width: 1px; }
      .toggle {
        all: unset; flex: 0 0 auto; box-sizing: border-box; height: 18px; width: 18px;
        text-align: center; border-radius: 4px; color: #9da7b3;
        font: ${FONT}; line-height: 18px; cursor: pointer;
      }
      .toggle:hover { background: #30363d; color: #e6edf3; }
      .toggle:focus-visible { outline: 1px solid #79c0ff; }
      /* Collapsed: only the toggle stays, as a small tab on the right edge. */
      :host([data-collapsed]) .counts, :host([data-collapsed]) .info { display: none; }
      :host([data-collapsed]) .bar { width: auto; padding: 0 2px; border-left-width: 1px; }
      :host([data-collapsed][data-pos="top"]) .bar { border-bottom-left-radius: 6px; }
      :host([data-collapsed][data-pos="bottom"]) .bar { border-top-left-radius: 6px; }
      /* Float: drawn over the page without moving it. The bar itself is invisible
         and lets clicks through to the page; only its buttons stay solid, and the
         hover text gets a see-through backing (--psb-alpha, set from Options)
         while there is text to show. */
      :host([data-float]) .bar {
        pointer-events: none; background: transparent; border-color: transparent;
      }
      :host([data-float]) .bar button { pointer-events: auto; background: #1f2328; }
      :host([data-float]) .bar button:hover { background: #30363d; }
      :host([data-float]) .img:not(:empty), :host([data-float]) .url .t:not(:empty) {
        background: rgba(31, 35, 40, var(--psb-alpha, 1));
        padding: 0 ${TEXT_PAD}px; border-radius: 4px; text-shadow: 0 0 2px #000;
      }
      :host([data-float]) .url .t:not(:empty) { display: inline-block; }
    </style>
    <div class="bar">
      <span class="counts">
        <button type="button" class="links" title="List all links in a new tab">Links: <b>0</b></button>
        <button type="button" class="images" title="List all images in a new tab">Images: <b>0</b></button>
      </span>
      <span class="info"><span class="img"></span><span class="url"><span class="t"></span></span></span>
      <button type="button" class="toggle"></button>
    </div>`;
  const linksBtn = root.querySelector('button.links');
  const imagesBtn = root.querySelector('button.images');
  const infoEl = root.querySelector('.info');
  const imgEl = root.querySelector('.img');
  const urlEl = root.querySelector('.url'); // sized by the flex layout (for truncation)
  const urlText = urlEl.querySelector('.t'); // holds the text (backed in float mode)
  const toggleBtn = root.querySelector('button.toggle');

  // Keep page content from being hidden behind the bar.
  const pad = document.createElement('style');

  // ---------- On/off, position (top/bottom), layout (push/float) and collapsed state, stored in chrome.storage.sync ----------
  let barPos = null;
  let enabled = true; // turned off from the toolbar icon (background.js): bar removed entirely
  let collapsed = false;
  let floating = false; // layout 'float': over the page, page left untouched
  function applyLayout(l) {
    floating = l !== 'push';
    if (barPos) layout();
  }
  // Float mode: opacity (0-100 %) of the hover text's backing.
  function applyFloatOpacity(pct) {
    const n = Number(pct);
    const a = Number.isFinite(n) ? Math.min(100, Math.max(0, n)) / 100 : 1;
    host.style.setProperty('--psb-alpha', String(a));
  }
  function applyPosition(pos) {
    pos = pos === 'bottom' ? 'bottom' : 'top';
    if (barPos && barPos !== pos) restoreShifted();
    barPos = pos;
    layout();
  }
  function applyCollapsed(c) {
    collapsed = !!c;
    if (barPos) layout();
  }
  function applyEnabled(e) {
    enabled = e !== false;
    if (barPos) layout();
  }
  function layout() {
    if (!enabled) { // off: take the bar out and leave the page exactly as it was
      host.remove();
      pad.remove();
      restoreShifted();
      return;
    }
    host.setAttribute('data-pos', barPos);
    host.toggleAttribute('data-collapsed', collapsed);
    host.toggleAttribute('data-float', floating);
    host.style.pointerEvents = floating ? 'none' : 'auto';
    host.style.top = barPos === 'top' ? '0' : 'auto';
    host.style.bottom = barPos === 'bottom' ? '0' : 'auto';
    host.style.left = collapsed ? 'auto' : '0'; // collapsed: shrink to a tab on the right
    toggleBtn.textContent = collapsed ? '\u00ab' : '\u00bb'; // « expand, » collapse
    toggleBtn.title = collapsed ? 'Show the status bar' : 'Hide the status bar';
    // Collapsed or floating: give the page its space back and undo the fixed-element offsets.
    const push = !collapsed && !floating;
    pad.textContent = push ? `html { padding-${barPos}: ${BAR_HEIGHT}px !important; }` : '';
    if (!host.isConnected) document.documentElement.appendChild(host);
    if (!pad.isConnected) (document.head || document.documentElement).appendChild(pad);
    if (push) shiftFixed(); else restoreShifted();
  }
  toggleBtn.addEventListener('click', () => {
    applyCollapsed(!collapsed);
    try {
      chrome.storage.sync.set({ collapsed });
    } catch {
      // Extension was reloaded; the change applies to this page only.
    }
  });

  // ---------- Push fixed/sticky page elements out from under the bar ----------
  // Padding on <html> moves normal content, but fixed and sticky elements (site
  // headers, nav bars, cookie banners) are placed relative to the viewport, so
  // they would still sit under the bar. Offset every one placed from the bar's
  // edge, not only those touching it: a site's second sticky row (e.g. a tab
  // strip at top:52px under a 64px header) must move with the header, or the
  // header slides down over it.
  const shifted = new Map(); // el -> { prop, value, priority } (original inline style)

  // True if `el`'s top/bottom is measured from the window. A fixed element inside
  // a transformed/filtered/contained ancestor is placed relative to that ancestor,
  // and a sticky element inside a scrolling box sticks to that box; the page
  // padding doesn't apply to either, so shifting them would misplace them.
  function anchoredToWindow(el, pos) {
    for (let a = el.parentElement; a && a !== document.body && a !== document.documentElement; a = a.parentElement) {
      const cs = getComputedStyle(a);
      if (pos === 'fixed') {
        if (cs.transform !== 'none' || cs.translate !== 'none' || cs.scale !== 'none' ||
            cs.rotate !== 'none' || cs.perspective !== 'none' || cs.filter !== 'none' ||
            cs.backdropFilter !== 'none' || /paint|layout|strict|content/.test(cs.contain) ||
            /transform|perspective|filter/.test(cs.willChange)) return false;
      } else if (!/^(visible|clip)$/.test(cs.overflowY) || !/^(visible|clip)$/.test(cs.overflowX)) {
        return false;
      }
    }
    return true;
  }

  function restoreShifted() {
    for (const [el, o] of shifted) {
      if (o.value) el.style.setProperty(o.prop, o.value, o.priority);
      else el.style.removeProperty(o.prop);
    }
    shifted.clear();
  }
  function shiftFixed() {
    shiftTimer = null;
    if (!barPos || !enabled || collapsed || floating || !document.body) return;
    const prop = barPos; // 'top' or 'bottom'
    // Elements placed in the far half of the window are anchored to the other edge
    // in practice (top: calc(100% - 60px) and the like); leave those alone.
    const maxOffset = window.innerHeight / 2;
    for (const el of shifted.keys()) if (!el.isConnected) shifted.delete(el);
    for (const el of document.body.querySelectorAll('*')) {
      if (shifted.has(el)) continue;
      const cs = getComputedStyle(el);
      if (cs.position !== 'fixed' && cs.position !== 'sticky') continue;
      if (cs.display === 'none') continue;
      const v = parseFloat(cs[prop]);
      // 'auto' -> NaN, skipped. Negative: slid off-screen (auto-hiding headers).
      if (!(v >= 0 && v < maxOffset)) continue;
      if (!anchoredToWindow(el, cs.position)) continue;
      shifted.set(el, {
        prop,
        value: el.style.getPropertyValue(prop),
        priority: el.style.getPropertyPriority(prop),
      });
      el.style.setProperty(prop, `${v + BAR_HEIGHT}px`, 'important');
    }
  }
  let shiftTimer = null;
  function scheduleShift() {
    if (!shiftTimer) shiftTimer = setTimeout(shiftFixed, 1000);
  }
  // Pages add headers late or switch them to fixed via a class change on scroll.
  new MutationObserver(scheduleShift).observe(document.documentElement, {
    childList: true, subtree: true, attributes: true, attributeFilter: ['class'],
  });

  // The bar is attached once the stored setting is known, so it doesn't jump.
  chrome.storage.sync.get({ enabled: true, position: 'top', collapsed: false, layout: 'float', floatOpacity: 100 }, (s) => {
    enabled = !(s && s.enabled === false);
    collapsed = !!(s && s.collapsed);
    floating = !(s && s.layout === 'push');
    applyFloatOpacity(s && s.floatOpacity);
    applyPosition(s && s.position);
  });
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'sync') return;
    if (changes.enabled) applyEnabled(changes.enabled.newValue);
    if (changes.collapsed) applyCollapsed(changes.collapsed.newValue);
    if (changes.layout) applyLayout(changes.layout.newValue);
    if (changes.floatOpacity) applyFloatOpacity(changes.floatOpacity.newValue);
    if (changes.position) applyPosition(changes.position.newValue);
  });

  // ---------- Counts ----------
  // 1x1 images are tracking pixels or lazy-load placeholders, not real content.
  const isPixel = (img) => img.naturalWidth === 1 && img.naturalHeight === 1;
  const realImages = () => Array.from(document.images).filter((img) => !isPixel(img));

  let countTimer = null;
  function updateCounts() {
    countTimer = null;
    const links = document.links.length; // <a href> and <area href>
    const images = realImages().length;  // <img>, minus 1x1 pixels
    linksBtn.querySelector('b').textContent = links;
    imagesBtn.querySelector('b').textContent = images;
  }
  function scheduleCounts() {
    if (!countTimer) countTimer = setTimeout(updateCounts, 500);
  }
  updateCounts();
  new MutationObserver(scheduleCounts).observe(document.documentElement, {
    childList: true, subtree: true, attributes: true, attributeFilter: ['href', 'src'],
  });

  // ---------- Lists (opened in a new tab by background.js) ----------
  const clean = (s) => (s || '').replace(/\s+/g, ' ').trim();
  // Long data: URLs (inline images) would bloat storage; keep only their start.
  const shortUrl = (u) => (u.startsWith('data:') && u.length > 300 ? u.slice(0, 300) + ELLIPSIS : u);

  function linkText(a) {
    let t = clean(a.textContent) || clean(a.getAttribute('aria-label')) || clean(a.getAttribute('title'));
    if (!t) {
      const img = a.querySelector('img[alt]');
      if (img && clean(img.alt)) t = `[image] ${clean(img.alt)}`;
      else if (a.querySelector('img, svg')) t = '[image]';
    }
    return t;
  }

  function collectLinks() {
    return Array.from(document.links, (a) => ({ text: linkText(a), url: shortUrl(linkHref(a)) }));
  }

  function collectImages() {
    return realImages().map((img) => {
      const parts = [];
      // Why the size is unknown, if it is.
      const status = img.naturalWidth ? '' : img.complete ? 'broken' : 'not loaded';
      if (img.naturalWidth) parts.push(`${img.naturalWidth}×${img.naturalHeight}`);
      else parts.push(status);
      const type = imageType(img.currentSrc || img.src || '');
      if (type) parts.push(type);
      return {
        text: clean(img.getAttribute('alt')) || clean(img.getAttribute('title')),
        info: parts.join(' · '),
        type: type || '',
        status,
        // 0 = unknown (not loaded yet, broken, or no intrinsic size).
        width: img.naturalWidth || 0,
        height: img.naturalHeight || 0,
        url: shortUrl(img.currentSrc || img.src || ''),
      };
    });
  }

  function openList(kind) {
    const items = kind === 'images' ? collectImages() : collectLinks();
    try {
      chrome.runtime.sendMessage({
        type: 'open-list', kind, items, pageUrl: location.href, pageTitle: document.title,
      });
    } catch {
      // Extension was reloaded; this page's copy of the script is orphaned until refresh.
    }
  }
  linksBtn.addEventListener('click', () => openList('links'));
  imagesBtn.addEventListener('click', () => openList('images'));

  // Re-attach if a page script wipes our element out.
  new MutationObserver(() => {
    if (enabled && !host.isConnected && host.hasAttribute('data-pos')) document.documentElement.appendChild(host);
  }).observe(document.documentElement, { childList: true });

  // ---------- Text measurement + middle truncation ----------
  const ctx = document.createElement('canvas').getContext('2d');
  ctx.font = FONT;
  const measure = (s) => ctx.measureText(s).width;

  // Keep the start and end of the text, cut out the middle.
  function truncateMiddle(text, maxWidth) {
    if (maxWidth <= 0) return '';
    if (measure(text) <= maxWidth) return text;
    let lo = 0, hi = text.length; // number of original chars kept
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (measure(cut(text, mid)) <= maxWidth) lo = mid; else hi = mid - 1;
    }
    return cut(text, lo);
  }
  function cut(text, keep) {
    const head = Math.ceil(keep / 2);
    const tail = keep - head;
    return text.slice(0, head) + ELLIPSIS + text.slice(text.length - tail);
  }

  // ---------- Helpers ----------
  const stripScheme = (url) => url.replace(/^https?:\/\//i, '');

  function linkHref(el) {
    const h = el.href;
    if (typeof h === 'string') return h;                // HTML <a>/<area>
    if (h && typeof h.baseVal === 'string') {           // SVG <a>
      try { return new URL(h.baseVal, document.baseURI).href; } catch { return h.baseVal; }
    }
    return el.getAttribute('href') || el.getAttribute('xlink:href') || '';
  }

  function formatBytes(n) {
    if (!n) return '';
    if (n < 1024) return `${n} B`;
    if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
    return `${(n / 1024 / 1024).toFixed(2)} MB`;
  }

  function imageBytes(src) {
    if (src.startsWith('data:')) {
      const i = src.indexOf(',');
      const body = src.slice(i + 1);
      return /;base64,/i.test(src.slice(0, i + 1)) ? Math.floor(body.length * 3 / 4) : body.length;
    }
    // Only available for same-origin images or servers sending Timing-Allow-Origin.
    const e = performance.getEntriesByName(src)[0];
    return e ? (e.decodedBodySize || e.encodedBodySize || e.transferSize || 0) : 0;
  }

  function imageInfo(img) {
    const src = img.currentSrc || img.src || '';
    const r = img.getBoundingClientRect();
    const parts = [];
    if (img.complete && img.naturalWidth) {
      parts.push(`${img.naturalWidth}×${img.naturalHeight}`);
      const w = Math.round(r.width), h = Math.round(r.height);
      if (w !== img.naturalWidth || h !== img.naturalHeight) parts.push(`shown ${w}×${h}`);
    } else {
      parts.push(img.complete ? 'broken' : 'loading');
    }
    const type = imageType(src);
    if (type) parts.push(type);
    const size = formatBytes(imageBytes(src));
    if (size) parts.push(size);
    if (img.loading === 'lazy') parts.push('lazy');
    const alt = img.getAttribute('alt');
    if (alt) parts.push(`alt: "${alt.length > 60 ? alt.slice(0, 57) + ELLIPSIS : alt}"`);
    return { text: 'Image ' + parts.join(' · '), src };
  }

  // ---------- Video ----------
  const VIDEO_EXT = /\.(mp4|m4v|webm|mov|mkv|avi|ogv|flv|wmv|mpe?g|3gp|m3u8|mpd)$/i;

  // Video sites whose page links can be recognised from the URL alone.
  function videoSite(u) {
    const h = u.hostname.replace(/^(www|m|music)\./, '');
    const p = u.pathname;
    if ((h === 'youtube.com' || h === 'youtube-nocookie.com') &&
        (p === '/watch' || /^\/(shorts|embed|live)\//.test(p))) return 'YouTube';
    if (h === 'youtu.be' && p.length > 1) return 'YouTube';
    if ((h === 'vimeo.com' || h === 'player.vimeo.com') && /\/\d+/.test(p)) return 'Vimeo';
    if ((h === 'dailymotion.com' && p.startsWith('/video/')) || h === 'dai.ly') return 'Dailymotion';
    if (h === 'tiktok.com' && p.includes('/video/')) return 'TikTok';
    if (h === 'twitch.tv' && p.includes('/videos/')) return 'Twitch';
    return '';
  }

  // A link to a video: only what the URL (and the page around it) tells us,
  // nothing is downloaded. Search results and thumbnails usually print the
  // duration inside the link, so pick that up for video-site links.
  function videoLinkInfo(link, url) {
    let u;
    try { u = new URL(url); } catch { return ''; }
    const m = VIDEO_EXT.exec(u.pathname);
    if (m) {
      const ext = m[1].toLowerCase();
      const kind = ext === 'm3u8' ? 'HLS stream' : ext === 'mpd' ? 'DASH stream' : ext.toUpperCase();
      return `Video link · ${kind}`;
    }
    const site = videoSite(u);
    if (!site) return '';
    const parts = [`Video link · ${site}`];
    const d = /(?:^|\s)((?:\d{1,2}:)?\d{1,2}:\d{2})(?=\s|$)/.exec(link.innerText || '');
    if (d) parts.push(d[1]);
    return parts.join(' · ');
  }

  // ---------- Hover rendering ----------
  let current = null; // { img, video, link } or { frame: { text, src } } from frame.js

  function render() {
    infoEl.classList.remove('has-img');
    urlEl.classList.remove('src');
    imgEl.textContent = '';
    urlText.textContent = '';
    urlEl.title = '';
    if (!current) return;

    const { img, video, link, frame } = current;
    let url = '';
    let prefix = '';
    const media = frame || (img ? imageInfo(img) : video ? videoInfo(video) : null);
    if (media) {
      imgEl.textContent = media.text;
      infoEl.classList.add('has-img');
      if (link) {
        url = linkHref(link);
        prefix = '→ ';
      } else if (media.src && !/^(data|blob):/i.test(media.src)) {
        url = media.src;
        prefix = 'src: ';
        urlEl.classList.add('src');
      }
    } else if (link) {
      url = linkHref(link);
      const vl = videoLinkInfo(link, url);
      if (vl) {
        imgEl.textContent = vl;
        infoEl.classList.add('has-img');
      }
    }
    if (!url) return;

    const shown = stripScheme(url);
    urlEl.title = url;
    // Layout is synchronous: width available to the url span after the media text is placed.
    const textPad = floating ? 2 * TEXT_PAD : 0;
    const avail = urlEl.getBoundingClientRect().width - measure(prefix) - textPad - 2;
    urlText.textContent = prefix + truncateMiddle(shown, avail);
  }

  function setCurrent(next) {
    const same = (current && next && !next.frame && current.img === next.img &&
                  current.video === next.video && current.link === next.link) ||
                 (!current && !next);
    if (same) return;
    current = next;
    render();
  }

  document.addEventListener('mouseover', (e) => {
    let img = null, video = null, link = null;
    for (const el of e.composedPath()) {
      if (!(el instanceof Element)) continue;
      if (el === host) return; // hovering the bar itself: leave info as is
      if (!img && !video && !link && el.localName === 'img') img = el;
      if (!img && !video && !link && el.localName === 'video') video = el;
      if (!link && (el.localName === 'a' || el.localName === 'area') && linkHref(el)) link = el;
      if (link) break;
    }
    if (!img && !video) video = findVideo(e);
    setCurrent(img || video || link ? { img, video, link } : null);
  }, true);

  document.documentElement.addEventListener('mouseleave', () => setCurrent(null));
  window.addEventListener('resize', render);
  // Refresh image info once a hovered image finishes loading.
  // Also recount images: whether one is a 1x1 pixel is only known after it loads.
  document.addEventListener('load', (e) => {
    if (e.target.localName === 'img') scheduleCounts();
    if (current && current.img === e.target) render();
  }, true);
  // Refresh video info as metadata arrives or playback state changes.
  for (const type of VIDEO_EVENTS) {
    document.addEventListener(type, (e) => {
      if (current && current.video === e.target) render();
    }, true);
  }

  // Videos inside iframes (e.g. embedded YouTube players) are reported by
  // frame.js, relayed through background.js.
  chrome.runtime.onMessage.addListener((msg) => {
    if (!msg || msg.type !== 'frame-video') return;
    if (msg.info) setCurrent({ frame: { text: String(msg.info.text || ''), src: String(msg.info.src || '') } });
    else if (current && current.frame) setCurrent(null);
  });
})();
