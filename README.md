# <img src="docs/icon/tabula.svg" width="40" height="40" alt="" align="top"> Tabula

A calm, fast new tab page for Chrome. No frameworks, no build step, no trackers.

Chrome Web Store: [https://chromewebstore.google.com/detail/mcgcgeeoebkcomjbcioenacckkgjembh](https://chromewebstore.google.com/detail/mcgcgeeoebkcomjbcioenacckkgjembh?utm_source=github.com&utm_medium=referral&utm_campaign=readme)

The screen is a frame of three columns: weather on the left, the clock in the centre and today's tasks on the
right, all starting on one top line. Small captions sit in the corners: a phrase that changes at random (top left),
the day of the year (top right) and how far the day has got (bottom right: the share left until sunset, the share passed after it). The settings button has the bottom-left corner.
Spacing, corners, type and colour follow a small brand book: [`docs/brand.html`](docs/brand.html), with the values in `css/tokens.css`.

- **Themes** for the background, picked from cards with a live preview in Settings. Each theme keeps its own settings.
  - **Sky**: a sky that follows the time of day. The sun rises from the horizon (the search bar) on one side, crosses over the clock and sets on the other, using today's real sunrise and sunset from the forecast (06:30–18:30 without a location). Twilight comes in stages: night, blue hour, a dawn band on the horizon, then the sun. At night stars turn slowly around the celestial pole, whose height follows your latitude (Polaris in the north).
- **Mode**: Auto (system) / Light / Dark / Sun — the last one is light by day and dark at night, fading between them at dusk and dawn.
- **Search bar** with Google by default; DuckDuckGo, Bing, Yandex, Ecosia, Startpage or Chrome's default engine can be chosen in Settings. Addresses open directly.
- **Date with ISO week number** under the clock.
- **Weather** from [Open-Meteo](https://open-meteo.com) (no API key, no cookies) for a city you search, or your current location (rounded to ~1 km). The widget on the left shows the weather now and today's sunrise and sunset. Clicking it opens the forecast: the rest of the day hour by hour, the sun's path across the day, humidity, wind, pressure, UV, precipitation and cloud cover.
- **Look**: *Airy* (thin digits, small uppercase captions) or *Classic* typography, captions on or off, optional cards behind the weather and task widgets.
- **Bookmarks** with crisp site icons: on save the extension briefly asks for access to that one site, reads its `apple-touch-icon` / web-manifest / SVG icons, stores the best one as a 128 px image and immediately gives the access back. You can also use an emoji or a coloured letter. Drag tiles to reorder; drop a link from the address bar onto the grid to add it.
- **Daily TODOs** on the right (can be hidden). Every day starts with a fresh *Today* list. Unfinished items from past days wait together under *Unfinished*, with how long each has been waiting; one click moves an item, or all of them, to today, and they are never removed on their own. A finished item goes to the day it was finished on, so the history holds finished items only. It collapses by age: days of the current week → weeks of the current month → months of the current year → years. Finished items are removed after the time chosen in Settings: a week, a month (the default), a year, or never; an install that already had a history when this arrived keeps a year, and what was finished before the update is counted from the day of the update, so nothing is deleted by the update itself. A piece of history can also be cleared by hand. Double-click to edit.
  - **Breathing sky** (grown from the daylight study in the [`lab` branch](https://github.com/Tomansru/tabula/tree/lab)): an atmosphere painted from the real solar altitude for your location and season (NOAA formulas), a soft or atmospheric sun disc, and at night a star sphere with real catalogue stars (Polaris, the Big Dipper, Orion, the Southern Cross) turning with local sidereal time. Its own settings: sun style, disc sharpness, light strength, horizon height, starry sky location, looking direction, starlight. It sets light/dark by itself, by what is actually drawn behind each piece of text (APCA contrast, with the time of day breaking a tie): at sunrise and sunset, and under a grey sky, when neither ink reads well, the secondary text takes the main colour and the halo grows firmer. The halo is made of that same sky: dark text on an overcast sky gets a paler grey around it, not a white glow.
    **Weather in the sky**, when *Weather effects* is on under Weather in the main settings (off by default). The main switch allows weather at all; which weather is the theme's own setting: *as outside your window* (the default) follows the forecast's weather code and wind, or one kind of weather can be chosen to stay. Clouds are drawn by one WebGL2 shader over the painted sky and take their colour from it, so a sunset stays a sunset under any weather; rain splashes on the search bar, snow slowly settles on it and on the bookmark icons (with the search bar turned off, the icons catch more of both), lightning lights the clouds from within. With *reduced motion* nothing moves and there is no lightning; without WebGL2 rain and snow still fall.
  - **Your picture**: any image (upload or URL) with *Dim* and *Blur* sliders so text stays readable; no animation.
- **Languages**: English, Русский, Deutsch, Español, Français.
- **Export / import** of settings, bookmarks and TODOs as JSON.

Defaults for a new install: the *Breathing sky* theme with the atmospheric sun, the *Sun* mode, Google search, bookmarks open in a new tab, *Airy* type, captions on, widget cards off, weather and tasks shown.

## Install (unpacked)

1. Open `chrome://extensions`.
2. Turn on **Developer mode**.
3. **Load unpacked** → choose this folder.
4. Open a new tab.

On first run you get YouTube, GitHub, ChatGPT and Claude bookmarks and one sample TODO for today. No site logos are bundled: the bookmarks start with the icons Chrome already has cached (a coloured letter for sites you have never visited), and *Settings → Improve bookmark icons* fetches each site's own sharp icon in one click.

Chrome (138+) adds its own footer with a "Customize Chrome" button to any extension-provided new tab. Extensions can't remove it, but you can: right-click the footer → *Hide footer*, or Customize Chrome → *Footer* → turn off *Show footer on New Tab page*.

## Privacy

Everything lives in the browser (`localStorage`, the background image in IndexedDB). Network requests:

(The full policy, also used for the Chrome Web Store listing, is in [PRIVACY.md](PRIVACY.md).)

| When | Where | What is sent |
| --- | --- | --- |
| Weather refresh (≤ every 20 min; also with the widget hidden when weather effects are on and the sky follows the forecast) | `api.open-meteo.com` | coordinates rounded to 0.01° |
| Searching a city | `geocoding-api.open-meteo.com` | the search text |
| "Use my location" | `nominatim.openstreetmap.org` | rounded coordinates, once |
| Adding a bookmark icon | the bookmarked site itself | a cookieless request for its page and icon |

Permissions: `favicon` (Chrome's own icon cache as a fallback), `search` (search with your default engine), `unlimitedStorage` (large background images), optional per-site host access (only while fetching an icon).

Design studies and demos are kept out of `main`. The day/night sky, clock effects, weather studies and `lab/next`, where the next round of the home screen is tried first, live in the [`lab` branch](https://github.com/Tomansru/tabula/tree/lab).

## Development

Plain ES modules, nothing to build. To preview outside the extension:

```bash
python3 -m http.server 8765
```

then open <http://localhost:8765/newtab.html> (extension-only features such as icon permissions fall back gracefully).

```
manifest.json      MV3 manifest, overrides the new tab
newtab.html        markup + dialogs
css/tokens.css     brand-book tokens: space, corners, type, frame, motion, typography presets
css/style.css      light/dark colours, layout and components
js/boot.js         sync pre-paint: light/dark, typography, captions, background, the sky's last picture
js/app.js          clock, date, wiring
js/captions.js     corner captions
js/weather.js      Open-Meteo, the weather widget, sunrise/sunset schedule
js/weatherModal.js the forecast window
js/sunArc.js       the day's sun path in the forecast window
js/sun.js          sun position from sunrise/sunset, "sun" theme rule
js/themes/         background themes: index.js (registry), sky.js, picture.js, daylight/ (astronomy, stars, painter, the page's ink, weather/)
js/todos.js        daily list and collapsing history
js/bookmarks.js    tiles, drag & drop, high-res icon discovery
js/settings.js     settings drawer, export/import
js/i18n.js         translations
docs/brand.html    the brand book, reading live values from css/tokens.css
docs/icon/         the icon's source SVG and the drafts that were not taken
test/              node:test checks: package and manifest, translations, pure logic
scripts/pack.sh    builds dist/tabula-<version>.zip with only the extension's files
scripts/icons.mjs  draws the icon and renders icons/icon{16,32,48,128}.png through headless Chrome
scripts/noise.mjs  bakes the clouds' noise texture (weather/noise.js) into weather/noise-data.js
store/             Chrome Web Store listing: texts in five languages, privacy answers, screenshots and promo tiles
```

### Tests and packaging

Node 22 or newer, no dependencies to install:

```bash
npm test          # package integrity, the same keys in all five languages, dates, sun, settings, bookmarks
npm run pack      # dist/tabula-<version>.zip, the file uploaded to the Chrome Web Store
```

GitHub Actions (`.github/workflows/ci.yml`) runs a syntax check, the tests and the packaging on every push and pull request,
and keeps the zip as a build artifact.

### Releasing

1. Raise `version` in `manifest.json`.
2. Push a tag with the same version: `git tag v1.2.2 && git push origin v1.2.2`.
3. CI checks that the tag matches the manifest, then creates a GitHub release with the zip attached.
4. Upload that zip in the Chrome Web Store dashboard (see [store/README.md](store/README.md)).

### Adding a theme

Create `js/themes/<name>.js` exporting an object with `id`, `name` (an i18n key), `defaults`, `preview(el, cfg)`, `activate(stage, cfg)` and `deactivate()`; optionally `controls(el, cfg, update)` for its own settings and `update(cfg, reason)`. Add it to `THEMES` in `js/themes/index.js` and its name to `js/i18n.js`. The settings list, storage and switching pick it up automatically.

## License

[MIT](LICENSE)
