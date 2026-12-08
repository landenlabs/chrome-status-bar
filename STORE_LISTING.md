# Chrome Web Store listing

Copy the text inside the code block below into the **Detailed description**
field of the Chrome Web Store Developer Dashboard. The store shows plain text
(line breaks are kept, markdown is not rendered). Limit: 16,000 characters.

The **short summary** (max 132 characters) comes from `description` in
`manifest.json`.

## Images

All in `screens/store/`, 24-bit PNG without alpha as the store requires.
Rebuild them from the screenshots in `screens/` with
`node screens/store-src/build-store-images.mjs` (needs Google Chrome and
ImageMagick; the bookmarks bar is painted over).

| Store field | File |
| --- | --- |
| Screenshots (up to 5, 1280×800) | `store-1-hover-1280x800.png`, `store-2-links-1280x800.png`, `store-3-images-1280x800.png`, `store-4-video-1280x800.png`, `store-5-settings-1280x800.png` |
| Small promo tile (440×280) | `small-promo-440x280.png` (or the older `promo-small-440x280.png`) |
| Marquee promo tile (1400×560) | `marquee-1400x560.png` |

## Privacy practices

Paste these into the **Privacy practices** tab of the Developer Dashboard
(each field max 1,000 characters).

**Single purpose**

```text
Shows a status bar on web pages with the page's link and image counts and details about the link, image or video under the mouse, and lists the page's links and images on request.
```

**storage**

```text
Saves the user's status bar settings (on or off, top or bottom position, push or float layout, float opacity, collapsed or expanded) in chrome.storage.sync, and holds a link or image list in chrome.storage.session (memory only) between the page that collects it and the list tab that shows it, until that tab is closed.
```

**contextMenus**

```text
Adds one greyed-out line to the right-click menu of the extension's toolbar icon showing the extension's version. No menu items are added to web pages.
```

**declarativeNetRequestWithHostAccess**

```text
Used only to set the Referer header when the user opens an image from the extension's image list. Many image hosts reject requests that don't name their own site as the Referer ("hotlink protection"), so an image that displays on the page fails with "Referral Denied" when opened in a new tab. When the user clicks to open an image, the extension adds one session rule, limited to that one tab (and to the image's host), that sends the original page's address as the Referer. The rule is removed when the tab closes. No requests are blocked, redirected or read, and no data is collected.
```

**Host permission (`<all_urls>`)**

```text
The status bar is meant to appear on every page the user visits, so the content script must run on all sites to count the page's links and images and show details of the link, image or video under the mouse, including videos embedded from other sites in iframes. Host access is also needed for the Referer rule above to apply to whichever site an image comes from. Page content is read only to display it in the bar or in the user's own link/image list; nothing is stored beyond that or sent anywhere.
```

**Remote code:** No, I am not using remote code.

**Data usage:** collects no user data (leave every data type unchecked), and
certify the three statements (not sold, not used for unrelated purposes, not
used for creditworthiness).

## Detailed description

```text
Page Status Bar

See what's on a page at a glance. Page Status Bar adds a slim, always-visible status bar to the top or bottom of every web page. It shows how many links and images the page has, details about the image or video under your mouse, and the full address of any link you hover over. Click the counts to see every link or image in a list, and collapse the bar whenever you want the space back.

IMPORTANT: TURN ON "ON ALL SITES"

For the bar to appear automatically on every page, Chrome's Site access for this extension must be set to "On all sites". If it is set to "On click" or "On specific sites", the bar only appears on a new site after you click the extension icon. To change it, open chrome://extensions, click Details on Page Status Bar, and under Site access choose "On all sites". The extension's Options page also warns you when access is limited and has a button to grant access to all sites.

NEW IN VERSION 1.5

• Image list is now a table with Width, Height, Type, Text and Link columns. Click a column header to sort by it, click again for descending, and a third time to return to page order. The filter box and Min Size filter still apply.

NEW IN VERSION 1.4

• On/off from the toolbar: click the extension's pinned icon to turn the status bar off or on in every tab. While it is off, the icon shows an OFF badge.
• Version info: right-click the extension icon to see its version. The Options page shows the version and release date.
• Float over page is now the default layout, and the hover text has a solid dark backing with brighter text for better contrast.

NEW IN VERSION 1.3

• Image viewer in the image list: click an image in the list to view it beside the list. Drag the divider to resize, use the up and down arrow keys to step through the images, and click the image to zoom.
• Size filter in the image list: show only images at least a minimum size (64 pixels by default), and choose whether to include images whose size isn't known yet.
• Tiny 1×1 images (tracking pixels and placeholders) are no longer counted or listed.
• Images that refused to open from the list ("Referral Denied") now open, because the request names the page the image came from, as the page itself would.
• Float over page: a new Layout option in Options draws the bar over the page instead of pushing the page down, so the page stays exactly as the site designed it. Only the bar's buttons are visible until there is something to show; hover text appears on a see-through backing whose opacity you choose, and clicks pass through the bar except on its buttons.
• Better fit with site headers: when the bar pushes the page down, a site's stacked sticky header rows (such as a menu bar with a tab strip below it) now all move together instead of overlapping.
• Site access check: if Chrome's site access for the extension is limited (so the bar only appears after clicking the extension icon), the Options page says so and offers a button to grant access to all sites.

NEW IN VERSION 1.2

• Clickable link count: click Links to open a list of every link on the page.
• Clickable image count: click Images to open a list of every image on the page, with each image's address.
• Collapsible bar: click » to shrink the bar to a small tab on the right edge, and « to bring it back.
• Video details on hover: see the resolution, duration, format and play state of a video, including embedded players such as YouTube.
• The bar now sits at the top of the page by default, clear of Chrome's own link preview bubble. You can still move it to the bottom in Options.
• Fixed site headers and banners are moved out from under the bar.

WHAT IT SHOWS

• Live link and image counts. The bar shows the page's total links and images and updates automatically as the page changes, including on pages that load content dynamically, such as infinite scroll.

• Full link and image lists. Click Links or Images in the bar to open a new tab listing every link on the page with its text and address, or every image with its alt text, size, type and address. Each entry fits on one line, and a filter box helps you find a specific one.

• Image details on hover. Move the mouse over any image to see:
  – Its natural size (for example 1920×1080), and its displayed size if the page scales it
  – Its file type (JPG, PNG, WEBP, SVG, GIF…)
  – Its file size, when the browser makes that available
  – Whether it is lazy-loaded, still loading, or broken
  – Its alt text, which is handy for accessibility checks
  – Its source URL, or where it links to if the image is a link

• Video details on hover. Move the mouse over a video on the page, even one with player controls on top or one embedded from another site such as YouTube, to see:
  – Its resolution (for example 1920×1080), and its displayed size if the page scales it
  – Its duration, or "live" for live streams
  – Its format (MP4, WEBM…, or "stream" for players like YouTube)
  – Whether it is playing, paused, muted or looping
  Links to video files show the video format, and links to YouTube, Vimeo and similar sites show the site and the video's duration when the page lists it.

• Link URLs on hover. Hover over any link to see its full destination. Long URLs are shortened in the middle, so you still see both the domain and the end of the path.

COLLAPSE IT WHEN YOU DON'T NEED IT

Click the » button at the right end of the bar to collapse it to a small tab on the right edge of the page. The page gets its full space back. Click « to show the bar again. Your choice is remembered and applies to all tabs.

TOP OR BOTTOM, YOUR CHOICE

Open the extension's Options to put the bar at the top (the default) or the bottom of the page. The change takes effect right away in all open tabs. Placing the bar at the top keeps it clear of Chrome's own link preview bubble in the lower-left corner.

You can also choose how the bar makes room: float the bar over the page so the site's layout is never changed (the default), or push the page down to make room for it.

DESIGNED NOT TO GET IN THE WAY

• Compact 22-pixel bar with a dark, easy-to-read theme
• Isolated from page styles: websites can't break the bar's look, and the bar doesn't change the page's look
• Adds matching padding so page content isn't hidden behind the bar, and moves fixed site headers and banners out from under it
• The bar appears only in the main page, never inside embedded frames or ads
• Lightweight: nothing runs in the background except when you open a list or hover a video in an embedded player

PRIVACY FIRST

Page Status Bar collects no data. Nothing is tracked, logged or sent anywhere, and everything runs locally in your browser. The only things it saves are whether the bar is on, your top/bottom, push/float and opacity preferences and whether the bar is collapsed, kept in Chrome's built-in sync storage. When you open a link or image list, that list is held in memory only until you close its tab. It needs access to all sites only so it can show the bar on every page you visit.

GREAT FOR

• Web developers and QA testers checking image and video sizes, formats and alt text
• SEO and content reviewers auditing links and images
• Anyone who wants to see where a link goes before clicking it

OPEN SOURCE

Page Status Bar is free and open source under the Apache License 2.0.
Source code and issue tracker: https://github.com/landenlabs/chrome-status-bar
Author: Dennis Lang, LanDen Labs (https://landenlabs.com)

Copyright LanDen Labs - Dennis Lang 2026
```
