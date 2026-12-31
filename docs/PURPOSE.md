# Why we are building this

An unused iPad turned into an ambient display for a friend, Subi: a small "home OS" in the browser that Akshay controls, with a little interaction for her.

## Two people, two roles

| Role | Who | Does | Needs |
|---|---|---|---|
| **Admin** | Akshay, the developer | Adds and updates notes, reminders, events, photos and music | Updating must be quick and easy |
| **Viewer** | Subi, his friend | Looks at it; a few simple taps | Readable at a glance, warm, no setup, no upkeep |

## What she should see

| Thing | Today |
|---|---|
| Daily things (time, agenda, weather) | Working. Weather is typed in by hand. |
| Reminders and notes | Working. Only one pinned note shows. |
| Celebration of events | Working for birthdays and messages; one plain card. |
| Photos | Working, but only with placeholder drawings. |
| Music | **Not built.** `cards/music.js` is an unused mock-up with no sound. |
| More later | Open |

## Principles for decisions

1. **She is the audience.** Every screen should make sense to her without explanation.
2. **Ambient first.** It works with no touching. Taps are a few optional extras, such as starting music.
3. **Personal over generic.** Her photos, their dates and his notes matter more than widgets.
4. **Easy to update.** If adding a note needs code editing, it will not happen often.
5. **Private.** The content is personal, and some of it is about her.
6. **Runs on the old iPad** (iOS 9.3.6).

## Constraints to remember

- iOS 9 starts audio only after a tap, so music cannot begin by itself.
- The site is on public GitHub Pages: anything added to it, including photos, can be opened by anyone with the link.
