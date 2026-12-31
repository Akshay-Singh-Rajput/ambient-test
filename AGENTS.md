# Ambient Display: agent guide

A static, read-only information screen for a wall-mounted **iPad mini A1455** (1024 x 768 landscape, old Safari). It shows a clock, greeting, agenda, weather, photos, quotes and notes, and changes layout by time of day.

No build step, no framework, no package.json, no backend. Display logic tests: `node tests/run.js`.

## Folders

| Path | What it is | State |
|---|---|---|
| `ambient-display/` | The kiosk app. Plain ES5. | **Active.** Most work happens here. |
| `ambient-admin/` | Desktop config editor. ES modules. | **Out of date.** Built for an older config format. See the warning below. |
| `index.html` (root) | Standalone hardware stress-test page | Not part of the app |
| `docs/PURPOSE.md` | Who it is for and why | Read before designing anything |
| `docs/SCREENS.md` | Agreed target: what shows when | Read before changing screens |
| `docs/ARCHITECTURE.md` | How the display works today | Read before changing behaviour |
| `docs/KNOWN_ISSUES.md` | Verified bugs and stale parts | Read before debugging |
| `docs/ROADMAP.md` | Plan and progress | Update after finishing a task |
| `docs/GOALS.md`, `*/README.md` | Original vision and quick starts | Partly outdated; the code wins |

## Warning: do not publish from the admin

The admin writes a `scheduler` / `scenes` / `widgets` config. The display no longer reads that format, so publishing from the admin (UI or `scripts/publish.js`) would replace the real `config.json` with one the display ignores. Edit `ambient-display/config/config.json` by hand.

## Run it

```bash
# from the repo root
python -m http.server 8080
```

- Display: http://localhost:8080/ambient-display/
- Force a night layout: `?preview=prepare` or `?preview=bedside`
- `?preview=1` waits for a config sent by the admin via `postMessage`, so on its own it stays blank

## Data flow

```
config/config.json
  -> config-loader.js      (normalizes; unknown keys are dropped)
  -> providers/*.js        (turn config into content items with a priority)
  -> display-modes.js      (picks ONE mode)
  -> presentation-rules.js (chooses hero / context / ambient)
  -> display-renderer.js   (writes the DOM)
day-screen.js draws the daytime content (all modes except celebration and night).
shell.js draws greeting, clock and date separately, every second.
```

## Which files are live

Only files referenced by `ambient-display/index.html` run. These are **dead code** from earlier designs; do not edit them to fix a display problem:

- `ambient-display/cards/` (all of it)
- `js/`: `scheduler.js`, `scene.js`, `scene-loader.js`, `scene-manager.js`, `renderer.js`, `layout-engine.js`, `card-registry.js`, `asset-manager.js`, `home.js`, `detail.js`, `storage.js`, `sw-register.js`
- `css/`: `themes.css`, `layouts.css`, `scenes.css`, `assets.css`

## Rules that always apply

1. Display code is **ES5**: `var`, `function`, no arrows, `let`/`const`, template strings, `fetch`, or modules.
2. A new config key must be added to `normalizeConfig()` in `js/config-loader.js`, or it silently disappears.
3. A new script or stylesheet goes in `index.html` (order matters). After changing any display file or photo, run `node tools/stamp-offline.js`, or the iPad will not get the update.
4. Escape config text with `escapeHtml()` before putting it in `innerHTML`.
5. Check changes at 1024 x 768, in day, `prepare` and `bedside` layouts.
6. Offline support is AppCache (`offline.appcache`), for iOS 9. Modern browsers ignore it, so test it on the iPad.

## Commit style

Recent history uses `type: description - Adhoc - Aksha - Adhoc` (for example `fix: ...`, `feat: ...`).
