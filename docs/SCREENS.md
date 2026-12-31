# Screen specification: what shows when

Agreed 2026-12-31. This is the **target** behaviour; `ARCHITECTURE.md` describes what the code does today. Times are the current ones and may change later.

## A normal day

| Time | What leads | Also shown |
|---|---|---|
| Morning 06:00–12:00 | Greeting and the morning note | Today's plan, weather, photo |
| Day 12:00–17:00 | The next thing coming up | Rest of today, weather, photo |
| Evening 17:00–21:00 | Photo and a note | Tonight's plans |
| Wind down 21:00–00:00 | Large clock | Tomorrow's main thing, goodnight line |
| Sleep 00:00–06:00 | Dim clock | Only early reminders |

## Special cases

| When | What happens |
|---|---|
| Birthday or special day | Celebrate screen, on that day only |
| Special day, at night | Night screen stays dark, with one small greeting |
| Something important today | It takes the centre |
| New note from Akshay | It takes the centre for 1 hour, daytime only |
| Nothing planned | A large photo and a note |
| No Wi-Fi | The last saved screen |

## Behaviour

- **Priority:** special day, then new note, then next event, then photo.
- **Events:** disappear 1 hour after they start.
- **Reminders:** stay until she ticks them off.
- **Rotation:** cards every 45 seconds, photos every 30 minutes.
- **Themes:** Celebrate on special days, otherwise the chosen theme, otherwise Normal. Night is always dim.

## Her taps

Next photo, open a note, tick off a reminder. Later: a heart reply and music.

## Themes

Normal, Warm (romantic) and Celebrate first; Cool, Weather and Mood later.
