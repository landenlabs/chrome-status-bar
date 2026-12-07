// Copyright LanDen Labs - Dennis Lang 2026
// Source: https://github.com/landenlabs/chrome-status-bar
// Author: https://landenlabs.com
// Licensed under the Apache License, Version 2.0 (see LICENSE).
// Opens the link/image list page. Content scripts can't open tabs, so the bar
// sends the collected list here; it is parked in session storage (memory only,
// cleared when the browser closes) and the list page picks it up by id.
chrome.runtime.onMessage.addListener((msg, sender) => {
  if (!msg || !sender.tab) return;
  // Hovered video inside an iframe (frame.js): pass it to the bar in the top frame.
  if (msg.type === 'frame-video' && sender.frameId !== 0) {
    chrome.tabs.sendMessage(sender.tab.id, { type: 'frame-video', info: msg.info || null },
      { frameId: 0 }).catch(() => {});
    return;
  }
  if (msg.type === 'open-image') {
    openWithReferer(msg.url, msg.pageUrl, sender.tab, !!msg.background);
    return;
  }
  if (msg.type !== 'open-list') return;
  const id = `list-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const data = {
    kind: msg.kind === 'images' ? 'images' : 'links',
    items: Array.isArray(msg.items) ? msg.items : [],
    pageUrl: msg.pageUrl || '',
    pageTitle: msg.pageTitle || '',
  };
  chrome.storage.session.set({ [id]: data }, () => {
    chrome.tabs.create({
      url: chrome.runtime.getURL(`list.html?id=${id}`),
      index: sender.tab.index + 1,
      openerTabId: sender.tab.id,
    }, (tab) => {
      if (!tab) return;
      chrome.storage.session.set({ [`tab-${tab.id}`]: id });
      // The image viewer in the list page needs the same Referer as a new tab would.
      if (data.kind === 'images' && /^https?:/.test(data.pageUrl)) {
        setRefererRule(tab.id, data.pageUrl, null, ['image']).catch(() => {});
      }
    });
  });
});

// Image hosts often reject requests without their own site as the Referer
// ("hotlink protection"). Open the image in a new tab with a header rule, scoped
// to that tab only, that sends the original page as the Referer. Top-level
// navigation already carries the host's cookies, so the header is all that's missing.
async function openWithReferer(url, pageUrl, fromTab, background) {
  let host;
  try {
    const u = new URL(url);
    if (!/^https?:$/.test(u.protocol)) throw new Error('not http');
    host = u.hostname;
    if (!/^https?:/.test(pageUrl)) pageUrl = '';
  } catch {
    host = null;
  }
  const props = { index: fromTab.index + 1, openerTabId: fromTab.id, active: !background };
  if (!host || !pageUrl) {
    chrome.tabs.create({ ...props, url });
    return;
  }
  // Create the tab blank first so the rule is in place before the request goes out.
  const tab = await chrome.tabs.create({ ...props, url: 'about:blank' });
  await setRefererRule(tab.id, pageUrl, [host], ['main_frame', 'image']);
  chrome.tabs.update(tab.id, { url });
}

// One session rule per tab (rule id = tab id): send `referer` as the Referer
// header for that tab's requests, optionally limited to some hosts.
function setRefererRule(tabId, referer, hosts, resourceTypes) {
  const condition = { tabIds: [tabId], resourceTypes };
  if (hosts) condition.requestDomains = hosts;
  return chrome.declarativeNetRequest.updateSessionRules({
    removeRuleIds: [tabId],
    addRules: [{
      id: tabId,
      priority: 1,
      condition,
      action: {
        type: 'modifyHeaders',
        requestHeaders: [{ header: 'referer', operation: 'set', value: referer }],
      },
    }],
  });
}

// Drop a list's data when its tab is closed, and any Referer rule for the tab.
chrome.tabs.onRemoved.addListener((tabId) => {
  chrome.declarativeNetRequest.updateSessionRules({ removeRuleIds: [tabId] }).catch(() => {});
  const key = `tab-${tabId}`;
  chrome.storage.session.get(key, (s) => {
    if (s && s[key]) chrome.storage.session.remove([key, s[key]]);
  });
});

// ---------- Toolbar icon: click turns the bar off/on in every tab ----------
// The setting lives in chrome.storage.sync ('enabled', default on); each tab's
// content script listens for the change. While off, the icon shows an "OFF" badge.
// With site access limited to "On click", a click is how the user lets the bar
// run on a site, so it must not also turn the bar off: toggle only with full access.
chrome.action.onClicked.addListener(() => {
  chrome.permissions.contains({ origins: ['<all_urls>'] }, (allSites) => {
    if (!allSites) return;
    chrome.storage.sync.get({ enabled: true }, (s) => {
      chrome.storage.sync.set({ enabled: s.enabled === false });
    });
  });
});

function showEnabled(enabled) {
  chrome.action.setBadgeText({ text: enabled ? '' : 'OFF' });
  chrome.action.setBadgeBackgroundColor({ color: '#6e7681' });
  chrome.action.setTitle({
    title: `Page Status Bar ${chrome.runtime.getManifest().version}: ` +
      (enabled ? 'on (click to turn off)' : 'off (click to turn on)'),
  });
}
function refreshIcon() {
  chrome.storage.sync.get({ enabled: true }, (s) => showEnabled(s.enabled !== false));
}
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'sync' && changes.enabled) showEnabled(changes.enabled.newValue !== false);
});

// Right-click menu on the icon: the version, shown as a greyed-out line.
function addMenu() {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: 'version',
      title: `Version ${chrome.runtime.getManifest().version}`,
      contexts: ['action'],
      enabled: false,
    });
  });
}

chrome.runtime.onInstalled.addListener(() => { addMenu(); refreshIcon(); });
chrome.runtime.onStartup.addListener(refreshIcon);
