# Roadmap and progress

Last updated: 2026-12-31. Tick a box only after its "Done when" check passes.
Purpose: [PURPOSE.md](PURPOSE.md). Background: [ARCHITECTURE.md](ARCHITECTURE.md), [KNOWN_ISSUES.md](KNOWN_ISSUES.md).

## Progress

| Phase | Done | Status |
|---|---|---|
| 0. Understand and document | 4 / 4 | Done |
| 1. Reliability | 3 / 4 | In progress |
| 2. Cleanup | 0 / 4 | Not started |
| 3. Features | 1 / 7 | In progress |

## Phase 0: Understand and document

- [x] Cursor docs: `AGENTS.md`, `.cursor/rules/`, architecture and known issues
- [x] `frontend-design` skill installed for Claude Code
- [x] Improvement review and this plan
- [x] Commit the above. **Done when:** `git status` is clean.

## Phase 1: Reliability (do in this order)

- [x] **1.1 Early-morning reminders** (`js/night-clock.js`)
  After midnight, bedside shows today's items before 08:00 that have not yet passed; `"tomorrow"` means the same morning. Covered by `tests/run.js`; not yet seen on the iPad.
  **Done when:** a flight dated today at 05:30 shows at 00:30 and is gone after 05:30.
- [x] **1.2 Config auto-reload** (`js/config-loader.js`, `js/app.js`)
  `config.json` is re-read every 5 minutes (`settings.configReloadMs`); a failed or unreadable file is ignored. Checked in headless Edge; not yet on the iPad.
  **Done when:** an edit appears without tapping refresh, and a broken file does not blank the screen.
- [x] **1.3 Ambient rotation** (`js/display-renderer.js`)
  A refresh with the same items keeps the rotation position and timer. Covered by `tests/run.js` and checked in headless Edge; not yet on the iPad.
  **Done when:** every ambient item appears in turn.
- [ ] **1.4 Offline on iOS 9** (AppCache; local storage for the last config; the manifest needs `NETWORK: *` so `config.json?t=` requests still go out)
  **Done when:** on the iPad, with Wi-Fi off, the page still reloads and shows content.

## Phase 2: Cleanup

- [ ] **2.1 Tests** for screen selection by time, especially around midnight. Best started alongside 1.1. **Done when:** one command runs them.
- [ ] **2.2 Remove unused code** (list in `AGENTS.md`). **Done when:** tests pass and every screen looks the same.
- [ ] **2.3 Admin app:** replace the scene editor with a simple form for agenda, calendar, notes and messages. It loads the current `config.json`, keeps settings it does not show, and saves it back.
  **Done when:** adding an appointment and saving changes only that entry in the file.
- [ ] **2.4 Update old docs** (`GOALS.md`, READMEs) and remove dead config keys. **Done when:** docs match the code.

## Phase 3: Features

- [ ] **3.1 Live weather.** First test that the iPad can connect to the chosen service.
- [ ] **3.2 Calendar sync.** Likely needs a scheduled job or small server.
- [ ] **3.3 Bedside screen polish** with `frontend-design`, within the old-Safari rules.
- [ ] **3.4 Privacy:** keep personal data in `config.json` out of public reach.

- [ ] **3.5 Real photos**, added from the admin form. Settle 3.4 first.
- [ ] **3.6 Music** she can start with one tap.
- [x] **3.7 Finished events** drop off the day screen an hour after they start. **Done when:** a 10:30 event is gone in the afternoon.

## Current order: the viewer's screen first, admin (2.3) afterwards

- [x] **U1 Normal theme**
- [x] **U2 Warm (romantic) theme** (preview with `?theme=warm`)
- [ ] **U3 Celebrate theme** (built; preview with `?preview=celebrate`; waiting for review)
- [ ] **U4 Taps:** next photo, open a note, tick off a reminder (built; try with `?preview=taps`; waiting for review)
- [ ] **U5 Offline** (same as 1.4; built, needs the Wi-Fi off test on the iPad)

What each screen shows: [SCREENS.md](SCREENS.md).

Themes are set by hand in `config.json` until the admin exists. Privacy (3.4) is postponed by the owner.

## Decisions and facts

- Device: iPad mini on iOS 9.3.6, so offline support cannot use a service worker.
- Repository: private, on GitHub.
- Admin: any form that makes the config easy to update; see 2.3.

## Hosting (checked 2026-12-31)

- GitHub Pages: https://akshay-singh-rajput.github.io/ambient-test/ambient-display/ (the site root is the hardware test page).
- The site is public, including `config.json`.
- HTTPS only, with a Let's Encrypt certificate chaining to ISRG Root X1, which iOS 9 does not trust by default.

The page opens on the iPad. There is no always-on computer at home, so hosting stays on GitHub Pages. Until that changes, keep sensitive details out of `config.json` (see 3.4).

## Device check (2026-12-31)

On the iPad (iOS 9.3.6): the normal screen, rotating items and both night previews work. The midnight reminder behaviour and config auto-reload have not been observed there.

## Every change

Check `?preview=prepare`, `?preview=bedside` and the daytime screen at 1024 x 768, then update this file.
