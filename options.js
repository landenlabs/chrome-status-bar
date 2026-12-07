// Copyright LanDen Labs - Dennis Lang 2026
// Source: https://github.com/landenlabs/chrome-status-bar
// Author: https://landenlabs.com
// Licensed under the Apache License, Version 2.0 (see LICENSE).
// Options page: where the status bar is shown (top/bottom) and how (push the
// page down or float over it). Each radio group's name is its storage key.
// Open tabs update live.
const DEFAULTS = { position: 'top', layout: 'float', floatOpacity: 100 };
const radios = document.querySelectorAll('input[type="radio"]');
const hideTimers = new Map();

// Float mode's text background opacity: a slider and a number box kept in step.
const slider = document.getElementById('floatOpacity');
const number = document.getElementById('floatOpacityNum');
const opacityRow = document.getElementById('opacity-row');
function showOpacity(v) { slider.value = v; number.value = v; }
function updateOpacityEnabled() {
  const on = document.querySelector('input[name="layout"][value="float"]').checked;
  slider.disabled = number.disabled = !on;
  opacityRow.classList.toggle('disabled', !on);
}

chrome.storage.sync.get(DEFAULTS, (s) => {
  for (const r of radios) r.checked = r.value === s[r.name];
  showOpacity(s.floatOpacity);
  updateOpacityEnabled();
});

function flashSaved(fromEl) {
  const saved = fromEl.closest('fieldset').querySelector('.saved');
  saved.style.visibility = 'visible';
  clearTimeout(hideTimers.get(saved));
  hideTimers.set(saved, setTimeout(() => { saved.style.visibility = 'hidden'; }, 1200));
}

// Open tabs follow along while dragging; writes are spaced out to stay well
// inside chrome.storage.sync's per-minute write limit.
let opacityTimer = null;
function saveOpacity(raw, fromEl) {
  const v = Math.round(Math.min(100, Math.max(0, Number(raw) || 0)));
  showOpacity(v);
  clearTimeout(opacityTimer);
  opacityTimer = setTimeout(() => {
    chrome.storage.sync.set({ floatOpacity: v }, () => flashSaved(fromEl));
  }, 150);
}
slider.addEventListener('input', () => saveOpacity(slider.value, slider));
number.addEventListener('change', () => saveOpacity(number.value, number));

// Site access: if the user (or Chrome) limited it to "On click" or specific
// sites, the content scripts don't run on new sites. Offer to restore it.
const ALL_SITES = { origins: ['<all_urls>'] };
const access = document.getElementById('access');
function checkAccess() {
  chrome.permissions.contains(ALL_SITES, (ok) => { access.hidden = ok; });
}
document.getElementById('grant').addEventListener('click', () => {
  chrome.permissions.request(ALL_SITES, () => checkAccess());
});
chrome.permissions.onAdded.addListener(checkAccess);
chrome.permissions.onRemoved.addListener(checkAccess);
checkAccess();

for (const r of radios) {
  r.addEventListener('change', () => {
    if (!r.checked) return;
    if (r.name === 'layout') updateOpacityEnabled();
    chrome.storage.sync.set({ [r.name]: r.value }, () => flashSaved(r));
  });
}

// Version from the manifest, plus the release date that build.bash / build.bat
// stamp into build-info.json in the store zip. An unpacked copy has no stamp,
// so only the version shows.
const versionEl = document.getElementById('version');
versionEl.textContent = `Version ${chrome.runtime.getManifest().version}`;
fetch('build-info.json')
  .then((r) => (r.ok ? r.json() : null))
  .then((info) => {
    const d = info && info.date ? new Date(`${info.date}T12:00:00`) : null;
    if (!d || isNaN(d)) return;
    const when = d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
    versionEl.textContent += ` · Updated ${when}`;
  })
  .catch(() => {});
