# How the display works

This describes the code as it is, not the original plan in `GOALS.md`.

## Startup (`js/app.js`)

1. Load `config/config.json` and normalize it.
2. Initialize all providers, start the phase theme, mount the header (`shell.js`) and the content area (`display-renderer.js`).
3. Render a frame, then repeat every 60 s (`settings.contentRefreshMs`), or every 5 min in night modes (`settings.nightClockRefreshMs`).

The config is re-read every 5 minutes (`settings.configReloadMs`), and the screen is rebuilt only if the file changed. A failed request or unreadable JSON is ignored. Code changes still need a page reload (small refresh button on screen).

## Screen regions

| Region | Drawn by | Content |
|---|---|---|
| Header | `shell.js`, every 1 s | Greeting, clock, weekday, date, prepare message |
| Hero | `display-renderer.js` | The one main item |
| Context | same | Up to 3 supporting items |
| Ambient | same | Rotating items (photo, quote, note) |
| Corner | same, night only | Tomorrow's summary or early reminders |

## Providers

Each returns `{ id, hasContent, priority, regionPreference, canBeHero, canRotate, payload }` and caches it for its refresh interval.

| id | Source in config | Priority | Refresh |
|---|---|---|---|
| `agenda` | `agenda.items` (shows only the single best one) | today 100, tomorrow 90, within 7 days 80, within 14 days 60, else hidden | 5 min |
| `personalMessage` | `personalMessages` | birthday 95, deadline 94, custom/appointment 93, morning/evening/night 38, afternoon/daily 32 | 5 min |
| `calendar` | `calendar.events` (today only) | 65 | 5 min |
| `weather` | `weather` (static values, no API) | 50, or 55 if the condition contains "rain" | 3 h |
| `notes` | `notes` (first pinned, unchecked) | 45 | 5 min |
| `quote` | `quotes` (one per day) | 30 | 24 h |
| `photo` | `photos.items` | 20 | 30 min |
| `clock` | none | returns nothing; the header draws the clock | 1 s |

An agenda item or calendar event dated today with a time drops out an hour after that time.

## Day screen (Normal theme)

In `standard`, `focus`, `calm` and `quiet` modes, `js/day-screen.js` (styled by `css/day.css`) draws the content area with morning, day and evening layouts, reading the config directly. The hero/context/ambient regions are now used only by `celebration`.

`theme.name` picks `normal` or `warm`; `?theme=warm` overrides it on one device. `user.from` signs the note in Warm.

Special days: `dayScreen.celebration()` decides. Birthdays and anniversaries repeat yearly; festivals and `custom` messages match the exact date. Night modes keep their layout and show a small greeting. This replaces the celebration condition in the table below. `?preview=celebrate` forces the screen.

Taps (`day-screen.js`): a photo shows the next one, a note opens full screen, and a `reminder` item can be ticked. Ticks are kept in `localStorage` on that device. A reminder stays, even overdue, until ticked.

## Display modes

`display-modes.js` takes the first row that matches:

| Order | Mode | Condition |
|---|---|---|
| 0 | `standard` | `displayModes.enabled` is false |
| 1 | `prepare` / `bedside` | forced by `?preview=` |
| 2 | `celebration` | any celebratory item: birthday/anniversary/festival agenda item, or a `birthday`/`custom` message for today |
| 3 | `focus` | outside night windows, and a hero-capable item has priority >= 80 |
| 4 | `prepare` | 21:00 to 00:00 |
| 5 | `bedside` | 00:00 to 06:00 |
| 6 | `quiet` | wake window (05:30 to 06:30); in practice 06:00 to 06:30, since bedside wins earlier |
| 7 | `calm` | nothing with priority 50 to 79 |
| 8 | `standard` | everything else |

Because agenda items within 7 days score at least 80, `focus` is the usual daytime mode whenever the agenda has anything coming up. Celebration is checked before the night windows, so it also replaces the night layout.

### Night layouts

| | `prepare` | `bedside` |
|---|---|---|
| Greeting | shown | hidden |
| Message | `night` personal message, else `intentPhases.prepareMessage` | none |
| Corner | the top item for tomorrow (priority >= 60) | up to 3 items for the coming morning, before 08:00 (priority >= 80) |

"Coming morning" means today once it is past midnight (items disappear as their time passes, and `"tomorrow"` counts as today), and tomorrow before midnight.

Night priorities come from `tomorrowPriority()` in `night-clock.js` (flight/travel/interview 95, deadline 92, appointment 88, birthday 85, reminder 70), not from the agenda provider.

## Greeting and theme phases (`day-phase.js`)

`prepare` and `bedside` windows come first. Otherwise: 06-11 morning, 12-16 afternoon, 17-20 evening, any other hour evening. Both night windows use the `night` theme.

## Config reference

| Section | Purpose |
|---|---|
| `user.name` | Greeting |
| `shell` | `hourFormat` ("12"/"24"), `showSeconds` |
| `settings` | Refresh and rotation intervals |
| `displayModes` | `enabled`, `focusPriorityThreshold`, `celebrationTypes` |
| `intentPhases` | Night windows, thresholds, messages, background (`pure-black`, `dark-gradient`, `blurred-photo`, `static-night`) |
| `nightClock` | Older form of `intentPhases`; used only as fallback, though `enabled: false` still turns night modes off |
| `agenda.items[]` | `{ type, title, date, time? }`; types: appointment, deadline, birthday, anniversary, festival, travel, flight, interview, reminder |
| `calendar.events[]` | `{ title, date, time? }` |
| `personalMessages[]` | `{ scope, text, date? }`; date required for birthday, deadline, custom, appointment |
| `weather` | `{ location, temperature, unit, condition }` |
| `photos` | `{ album, rotationMinutes, items: [{ src, caption }] }` |
| `quotes[]`, `notes[]` | `{ text, author }`, `{ text, pinned, checked }` |

`config-loader.js` also converts an old `cards[]` config into this format.

## Offline

The iPad runs iOS 9, so this uses AppCache: `offline.appcache` lists the files to keep and is written by `node tools/stamp-offline.js`. `js/offline.js` checks for a new version every 10 minutes and reloads when one is ready. The last good config is also kept in `localStorage` and used when the network is unavailable.

GitHub Pages lets files be cached for 10 minutes, so two pushes close together can leave mixed versions on the device until the next one.

`service-worker.js`, `sw-register.js` and `cache-manifest.json` are unused.
