// Copyright LanDen Labs - Dennis Lang 2026
// Licensed under the Apache License, Version 2.0 (see LICENSE).
//
// Builds the Chrome Web Store images from the screenshots in screens/:
//   screens/store/store-1..5-*-1280x800.png  (screenshots, max 5)
//   screens/store/marquee-1400x560.png       (marquee promo tile)
// Each image is laid out as HTML and rendered by headless Google Chrome at the
// exact size, then flattened to a 24-bit PNG (no alpha) with ImageMagick, as the
// store requires.
//
// Usage (from the repo root):  node screens/store-src/build-store-images.mjs
// Needs: Google Chrome, ImageMagick (`magick`), Node 22+.
//
// The screenshots are macOS window captures: a transparent margin with the
// window shadow, then the window. WINDOWS below gives each window's bounds
// (measured with `magick f.png -alpha extract -threshold 99% -format %@ info:`),
// so the window can be cropped out and given a shadow that rotates with it.
// REDACT covers the bookmarks bar, which shows personal folder names.

import { spawn, execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const SCREENS = resolve(HERE, '..');
const REPO = resolve(SCREENS, '..');
const OUT = join(SCREENS, 'store');
const CHROME = process.env.CHROME_BIN || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

// Source screenshots. win: window bounds [x, y, w, h] inside the PNG.
// bar: the status bar strip [x, y, w, h] (for magnified callouts).
// redact: rectangles [x, y, w, h] painted with `redactColor`.
const BOOKMARKS = [[100, 125, 1000, 26]];
const SRC = {
  hover:  { file: 'float-with-links.png', size: [1204, 1016], win: [56, 38, 1092, 904], bar: [60, 159, 1072, 22], redact: BOOKMARKS },
  idle:   { file: 'float-no-links.png',   size: [1204, 1016], win: [56, 38, 1092, 904], bar: [60, 159, 1072, 22], redact: BOOKMARKS },
  links:  { file: 'list-of-links.png',    size: [1204, 1016], win: [56, 38, 1092, 904], redact: BOOKMARKS },
  images: { file: 'list-of-images.png',   size: [1204, 1016], win: [56, 38, 1092, 904], redact: BOOKMARKS },
  video:  { file: 'screen-3.png',         size: [960, 754],   win: [56, 38, 848, 642],  bar: [58, 159, 832, 22] },
  menu:   { file: 'menu.png',             size: [402, 448],   win: [0, 0, 402, 448] },
};
const REDACT_COLOR = 'rgb(212,213,218)'; // Chrome's bookmarks bar background

const src = (k) => pathToFileURL(join(SCREENS, SRC[k].file)).href;

// A cropped window at scale s, positioned/rotated by `style`.
function win(k, s, style = '', cls = '') {
  const { size: [W, H], win: [x, y, w, h], redact = [] } = SRC[k];
  const boxes = redact.map(([rx, ry, rw, rh]) =>
    `<div style="position:absolute;left:${(rx - x) * s}px;top:${(ry - y) * s}px;width:${rw * s}px;height:${rh * s}px;background:${REDACT_COLOR}"></div>`).join('');
  return `<div class="win ${cls}" style="width:${w * s}px;height:${h * s}px;${style}">
    <img src="${src(k)}" style="width:${W * s}px;height:${H * s}px;left:${-x * s}px;top:${-y * s}px">${boxes}</div>`;
}

// The status bar strip of a screenshot, magnified by z (optionally only the
// first `cut` source pixels of its width).
function strip(k, z, style = '', cut) {
  const { size: [W, H], bar: [x, y, w0, h] } = SRC[k];
  const w = cut || w0;
  return `<div class="strip" style="width:${w * z}px;height:${h * z}px;${style}">
    <img src="${src(k)}" style="width:${W * z}px;height:${H * z}px;left:${-x * z}px;top:${-y * z}px"></div>`;
}

const CSS = `
  * { box-sizing: border-box; }
  html, body { margin: 0; overflow: hidden; }
  body {
    position: relative; color: #e6edf3;
    font-family: -apple-system, "SF Pro Display", "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    background:
      radial-gradient(900px 600px at 85% 10%, rgba(56, 102, 158, .45), transparent 65%),
      radial-gradient(700px 500px at 0% 100%, rgba(121, 192, 255, .12), transparent 70%),
      linear-gradient(135deg, #0d1117 0%, #161b22 55%, #1b2433 100%);
  }
  .win { position: absolute; overflow: hidden; border-radius: 12px; background: #fff;
    box-shadow: 0 28px 60px rgba(0,0,0,.55), 0 8px 18px rgba(0,0,0,.35), 0 0 0 1px rgba(255,255,255,.10); }
  .win img, .strip img { position: absolute; display: block; max-width: none; }
  .strip { position: absolute; overflow: hidden; border-radius: 8px;
    box-shadow: 0 0 0 2px #79c0ff, 0 18px 40px rgba(0,0,0,.6), 0 0 40px rgba(121,192,255,.35); }
  .cap { position: absolute; left: 0; right: 0; top: 44px; text-align: center; }
  .cap h1 { margin: 0; font-size: 46px; font-weight: 700; letter-spacing: -.5px; }
  .cap p { margin: 12px auto 0; max-width: 1000px; font-size: 22px; line-height: 1.35; color: #9da7b3; }
  .cap b { color: #e6edf3; font-weight: 600; }
  .hl-blue { color: #79c0ff; } .hl-yellow { color: #f2cc60; } .hl-green { color: #a5d6a7; }
  .tag { position: absolute; font-size: 15px; font-weight: 600; color: #0d1117; background: #79c0ff;
    padding: 4px 10px; border-radius: 999px; box-shadow: 0 6px 16px rgba(0,0,0,.4); }
`;

const page = (w, h, body) => `<!doctype html><html><head><meta charset="utf-8">
  <style>${CSS} body { width: ${w}px; height: ${h}px; }</style></head><body>${body}</body></html>`;

const cap = (title, text) => `<div class="cap"><h1>${title}</h1><p>${text}</p></div>`;

// ---------- The images ----------
// Screenshots: caption on top, window below running off the bottom edge, so
// the top of the page (where the status bar is) is shown at full size.
const S = 1280, SH = 800;
const IMAGES = [
  {
    name: 'store-1-hover-1280x800.png', w: S, h: SH,
    html: page(S, SH,
      cap('See what’s on every page',
        '<b>Link and image counts</b>, <span class="hl-yellow">image details</span> and ' +
        '<span class="hl-blue">link targets</span> appear in a slim bar as you hover.') +
      win('hover', 1.0, 'left:94px;top:196px') +
      strip('hover', 1.45, 'left:56px;top:596px', 748) +
      '<div class="tag" style="left:56px;top:556px">Hover an image: size, file size, alt text and link</div>'),
  },
  {
    name: 'store-2-links-1280x800.png', w: S, h: SH,
    html: page(S, SH,
      cap('Every link in one list',
        'Click <b>Links</b> in the bar to open all of the page’s links, with their text and ' +
        'address. Type in the filter box to find one fast.') +
      win('links', 1.0, 'left:94px;top:196px')),
  },
  {
    name: 'store-3-images-1280x800.png', w: S, h: SH,
    html: page(S, SH,
      cap('Every image, with a built-in viewer',
        'Click <b>Images</b> to list every image with its alt text, size and address, ' +
        'filter by size, and preview each one.') +
      win('images', 1.0, 'left:94px;top:196px')),
  },
  {
    name: 'store-4-video-1280x800.png', w: S, h: SH,
    html: page(S, SH,
      cap('Video details on hover',
        'Resolution, duration, format and play state, even for embedded players such as YouTube.') +
      win('video', 1.18, 'left:140px;top:196px') +
      strip('video', 1.7, 'left:72px;top:600px', 600) +
      '<div class="tag" style="left:72px;top:560px">Hover a video</div>'),
  },
  {
    name: 'store-5-settings-1280x800.png', w: S, h: SH,
    html: page(S, SH,
      cap('Your bar, your way',
        'Top or bottom of the page. <b>Push the page down</b>, or <b>float over it</b> with only the ' +
        'buttons showing until there’s something to read.') +
      win('idle', 0.86, 'left:60px;top:200px;transform:rotate(-2deg)') +
      win('menu', 1.16, 'left:748px;top:214px;transform:rotate(2.5deg)')),
  },
  // Marquee: title on the left, the three pages fanned out on the right with
  // the options dialog in front.
  {
    name: 'marquee-1400x560.png', w: 1400, h: 560,
    html: page(1400, 560, `
      <img src="${pathToFileURL(join(REPO, 'icons/icon128.png')).href}"
        style="position:absolute;left:72px;top:104px;width:84px;height:84px">
      <div style="position:absolute;left:72px;top:206px;width:560px">
        <div style="font-size:62px;font-weight:800;letter-spacing:-1px;line-height:1.02">Page Status Bar</div>
        <div style="margin-top:16px;font-size:25px;line-height:1.35;color:#9da7b3">
          <span style="color:#e6edf3">Links, images and video</span> details for every page, in one slim bar.</div>
        <div style="margin-top:26px;display:flex;gap:10px;flex-wrap:wrap;font-size:16px;font-weight:600">
          <span style="padding:6px 12px;border-radius:999px;background:#1f2328;border:1px solid #444c56">Link &amp; image counts</span>
          <span style="padding:6px 12px;border-radius:999px;background:#1f2328;border:1px solid #444c56;color:#f2cc60">Hover details</span>
          <span style="padding:6px 12px;border-radius:999px;background:#1f2328;border:1px solid #444c56;color:#79c0ff">Full lists</span>
        </div>
      </div>
      ${win('links', 0.42, 'left:668px;top:112px;transform:rotate(-10deg);transform-origin:50% 100%')}
      ${win('images', 0.42, 'left:836px;top:88px;transform:rotate(8deg);transform-origin:50% 100%')}
      ${win('hover', 0.46, 'left:752px;top:132px;transform:rotate(-1.5deg)')}
      ${win('menu', 0.54, 'left:1122px;top:262px;transform:rotate(5deg)')}
      ${strip('hover', 0.9, 'left:676px;top:476px;transform:rotate(-1.5deg)', 748)}`),
  },
  // Small promo tile: shown small in store listings, so big text and the icon,
  // with a mock status bar (real screenshots are unreadable at this size).
  {
    name: 'small-promo-440x280.png', w: 440, h: 280,
    html: page(440, 280, `
      <img src="${pathToFileURL(join(REPO, 'icons/icon128.png')).href}"
        style="position:absolute;left:28px;top:62px;width:112px;height:112px">
      <div style="position:absolute;left:162px;top:66px;font-size:38px;font-weight:800;line-height:1.02;letter-spacing:-.5px">
        Page<br>Status Bar</div>
      <div style="position:absolute;left:164px;top:154px;font-size:16px;line-height:1.3;color:#9da7b3">
        Links, images and video<br>details on every page</div>
      <div style="position:absolute;left:0;right:0;bottom:0;height:38px;background:#1f2328;border-top:1px solid #444c56;
        display:flex;align-items:center;gap:6px;padding:0 10px;font-size:14px;white-space:nowrap;overflow:hidden">
        <span style="padding:1px 7px;border:1px solid #444c56;border-radius:5px;color:#9da7b3">Links: <b style="color:#e6edf3">146</b></span>
        <span style="padding:1px 7px;border:1px solid #444c56;border-radius:5px;color:#9da7b3">Images: <b style="color:#e6edf3">62</b></span>
        <span style="margin-left:4px;color:#f2cc60">Image 332×498 · 21 KB</span>
      </div>`),
  },
];

// ---------- Render with headless Chrome over the DevTools protocol ----------
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const only = process.argv[2]; // optional: render just names containing this
  mkdirSync(OUT, { recursive: true });
  const tmp = mkdtempSync(join(tmpdir(), 'psb-store-'));
  const port = 9400 + Math.floor(Math.random() * 400);
  const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${port}`,
    `--user-data-dir=${join(tmp, 'profile')}`, '--no-first-run', '--no-default-browser-check',
    '--allow-file-access-from-files', '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' });
  try {
    let target;
    for (let i = 0; i < 75 && !target; i++) {
      await sleep(200);
      try {
        const list = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
        target = list.find((t) => t.type === 'page');
      } catch { /* not up yet */ }
    }
    if (!target) throw new Error('Chrome did not start');
    const ws = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
    let seq = 0;
    const pending = new Map();
    ws.onmessage = (e) => {
      const m = JSON.parse(e.data);
      if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
    };
    const send = (method, params = {}) => new Promise((r, j) => {
      const id = ++seq;
      pending.set(id, (m) => (m.error ? j(new Error(`${method}: ${m.error.message}`)) : r(m.result)));
      ws.send(JSON.stringify({ id, method, params }));
    });
    await send('Page.enable');
    for (const img of IMAGES) {
      if (only && !img.name.includes(only)) continue;
      const htmlFile = join(tmp, img.name.replace(/\.png$/, '.html'));
      writeFileSync(htmlFile, img.html);
      await send('Emulation.setDeviceMetricsOverride', { width: img.w, height: img.h, deviceScaleFactor: 1, mobile: false });
      await send('Page.navigate', { url: pathToFileURL(htmlFile).href });
      // Wait for every image to decode.
      for (let i = 0; i < 50; i++) {
        await sleep(100);
        const r = await send('Runtime.evaluate', { returnByValue: true,
          expression: '[...document.images].every((i) => i.complete && i.naturalWidth > 0)' });
        if (r.result.value) break;
      }
      const bad = await send('Runtime.evaluate', { returnByValue: true,
        expression: '[...document.images].filter((i) => !i.naturalWidth).map((i) => i.src)' });
      if (bad.result.value.length) throw new Error(`${img.name}: images failed to load: ${bad.result.value.join(', ')}`);
      await sleep(150);
      const shot = await send('Page.captureScreenshot', { format: 'png',
        clip: { x: 0, y: 0, width: img.w, height: img.h, scale: 1 } });
      const raw = join(tmp, img.name);
      writeFileSync(raw, Buffer.from(shot.data, 'base64'));
      // Flatten to 24-bit RGB PNG, no alpha (store requirement).
      execFileSync('magick', [raw, '-background', '#0d1117', '-alpha', 'remove', '-alpha', 'off',
        '-define', 'png:color-type=2', join(OUT, img.name)]);
      console.log(`wrote screens/store/${img.name} (${img.w}x${img.h})`);
    }
    ws.close();
  } finally {
    chrome.kill();
    await sleep(300);
    rmSync(tmp, { recursive: true, force: true });
  }
}

main().catch((e) => { console.error(e.message || e); process.exitCode = 1; });
