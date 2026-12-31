# Known issues

Found while documenting the code (2026-12-31). Fixed items are removed. "Probed" means reproduced by running the display logic in Node; "read" means found by reading the code only.

## High

| Issue | Where | Evidence |
|---|---|---|
| Admin output does not match the display. Publishing it loses name, agenda, photos and everything else in the real config. | `ambient-admin/` | probed (normalizer) |
| Admin likely crashes on start without a saved draft: the current config has no `layout`, and `renderDefaults` reads `cfg.layout.type`. Publish and preview are then never wired up. | `ambient-admin/js/scene-editor.js` | read |
| No offline support, although the READMEs and goals promise it. | `ambient-display/index.html` | read |

## Medium

| Issue | Where | Evidence |
|---|---|---|
| Ambient rotation restarts on every 60 s refresh while it rotates every 45 s, so only the first two items are ever shown. | `startAmbientRotation` in `js/display-renderer.js` | read |
| Publish asset lists are stale: the admin UI list omits current files such as providers; the Node script lists `widgets/` files that do not exist. | `ambient-admin/js/publish.js`, `scripts/publish.js` | read |
| Night renders run every 5 minutes, so switching layout can lag by up to that long. | `js/app.js` | read |

## Config keys with no effect

- `shell.timezone`: the clock uses device time.
- `nightClock` / `intentPhases` `clockScale`, `showSeconds`, `showGreeting`, `showDate`, `showPersonalMessage`: night flags are hard-coded.
- `displayModes.sleepPhases`.

## Stale docs and code

- `docs/GOALS.md` describes scenes, widgets and themes that no longer drive the display.
- `ambient-display/README.md` lists a "Night Reminder" mode that does not exist.
- Unused code is listed in `AGENTS.md`.
- Sample agenda and message dates in `config.json` are in the past.
