# Page Status Bar

Adds a permanent status bar to the top (or bottom) of every page showing:

- Link and image counts for the current page (updated as the page changes).
  Click **Links** or **Images** to open a new tab listing every link (text and
  URL) or image (alt text, size, type and URL), one row each, with a filter box.
- Image info when hovering over an image.
- Video info (resolution, duration, format, play state) when hovering over a
  video, including embedded players in iframes. Links to video files show the
  format; links to YouTube, Vimeo and similar sites show the site and, when the
  page prints it in the link, the duration.
- The target URL when hovering over a link.
- A **»** button at the right end that collapses the bar to a small tab on the
  right edge (giving the page its space back); click **«** to bring it back.
  The choice is remembered and applies to all tabs.

The bar is rendered inside a closed shadow root so page CSS can't affect it
(and it can't affect the page). It only runs in the top-level frame.

> [!IMPORTANT]
> **Set Site access to "On all sites" or the bar won't appear on every page.**
> If Chrome's Site access for this extension is "On click" or "On specific
> sites", the bar only shows up on a new site after you click the extension
> icon. Open `chrome://extensions` → **Page Status Bar** → **Details** →
> **Site access** and choose **On all sites**. The options page warns you when
> access is limited and has a **Grant access to all sites** button.

## Screenshots

Hovering a link shows its target URL, next to the page's link and image counts:

![Status bar showing a hovered link URL](screens/screen-1.png)

Hovering an image shows its natural and displayed size, alt text and source:

![Status bar showing hovered image info](screens/screen-2.png)

Hovering a video (here an embedded YouTube player) shows its resolution,
displayed size, duration, format and play state:

![Status bar showing hovered video info](screens/screen-3.png)

Clicking **Links** on the bar opens a tab listing every link on the page (text
and URL), with a filter box:

![List of links opened from the status bar](screens/list-of-links.png)

Clicking **Images** opens a tab with a table of every image (width, height,
type, alt text and link). Click a column header to sort by it (again for
descending, a third time for page order). The filter box and **Min Size**
still narrow the list:

![List of images opened from the status bar](screens/image-links.png)

## Toolbar icon

- **Click** the pinned extension icon to turn the status bar **off** or **on**
  in every tab. While it is off the icon shows an **OFF** badge and pages are
  left exactly as the site made them. (If Chrome's **Site access** is limited
  to *On click*, the click grants access to the site instead; see below.)
- **Right-click** the icon to see the extension's **version** and to open
  **Options**. The options page also shows the version and, for a store build,
  the date it was released.

## Settings

Open the options (right-click the extension icon → **Options**, or
`chrome://extensions` → **Details** → **Extension options**) to choose:

Everything is under **Status bar style**:

- **Float over page** (default, recommended) leaves the page untouched. The
  bar itself is invisible: only its **Links**, **Images** and **»** buttons
  are drawn, and clicks pass through to the page everywhere else. Hover text
  (link URLs, image and video details) appears on a dark backing whose
  **background opacity** (0–100 %, default 100 %, solid like the buttons) you
  set with the slider or number box under this option.
- **Push page down** makes room for the bar: the page gets 22px of padding,
  and fixed or sticky site headers are moved below the bar. Some sites' menus
  can look broken with this; switch to Float if so.
- **Position:** the bar sits at the **top** (default) or **bottom** of the
  page, in either style.

Open tabs update right away.

| Extension menu | Options |
| --- | --- |
| ![Extension icon menu with Options](screens/menu.png) | ![Options page with status bar position](screens/settings.png) |

Note: Chrome's own link-hover URL bubble (bottom-left of the window) can't be
hidden or moved by an extension. Putting this bar at the top keeps the two from
overlapping.

### Bar missing on new sites?

If the bar only shows up after you click the extension icon, Chrome's **Site
access** for the extension is set to "On click" or "On specific sites". Set it
to **On all sites** in `chrome://extensions` → **Details** → **Site access**, or
open the options page and click **Grant access to all sites** (the options page
shows this warning whenever access is limited).

## Load / reload the extension

1. Open `chrome://extensions`.
2. Enable **Developer mode** (top right).
3. Click **Load unpacked** and select this `chrome-status-bar` folder (or
   click the reload icon on the existing card after making changes).
4. **On the extension's card, click Details and set Site access to "On all
   sites"** (see the warning at the top of this page).
5. Open or reload any page — the status bar appears at the top.

## Files

- `manifest.json` — Manifest V3; injects `content.js` on `<all_urls>`.
- `content.js` — builds the bar and handles counts and hover info (top page only).
- `media.js` — image/video helpers shared by `content.js` and `frame.js`.
- `frame.js` — runs inside iframes; reports a hovered embedded video (YouTube,
  Vimeo, search-result previews) to the bar through `background.js`.
- `background.js` — opens the link/image list tab (content scripts can't open
  tabs; the list is held in `chrome.storage.session` until that tab closes) and
  relays video info from iframes to the bar. Also handles the toolbar icon:
  click to turn the bar off/on (`enabled` in `chrome.storage.sync`, shown as an
  OFF badge) and the right-click menu's version line.
- `list.html` / `list.js` — the link/image list page.
- `options.html` / `options.js` — settings page (bar position and layout,
  saved in `chrome.storage.sync`, along with the collapsed state) and the
  site-access check. Shows the version and the release date from
  `build-info.json`, which `build.bash` / `build.bat` write into the store zip
  (an unpacked copy has none, so only the version shows).
- `icons/` — `icon.svg` (48/128 px) and `icon-small.svg` (16/32 px) sources,
  plus the rendered `icon16/32/48/128.png` used by the manifest.
- `docs/privacy.html` — privacy policy, published with GitHub Pages.

## Privacy

Page Status Bar collects no data. Nothing is tracked, logged or sent anywhere;
everything runs locally in your browser. The only things saved are the
on/off, top/bottom, push/float and opacity settings and the collapsed state (in
`chrome.storage.sync`), and link/image lists are kept in memory only until their
tab closes.

Privacy policy: <https://landenlabs.github.io/chrome-status-bar/privacy.html>
(source: [docs/privacy.html](docs/privacy.html))

## Author

Dennis Lang — LanDen Labs — <https://landenlabs.com>

Source: <https://github.com/landenlabs/chrome-status-bar>

## License

Copyright LanDen Labs - Dennis Lang 2026

Apache License 2.0 — see [LICENSE](LICENSE) and [NOTICE](NOTICE).
