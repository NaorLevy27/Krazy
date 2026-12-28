# Krazy: UX audit, final findings (28 Dec 2026)

Follows the brief "Krazy UX Audit and Claude Master Prompt".

## How it was checked
- Baseline and after: `test` + `typecheck` (64 tasks pass before; 65 with `build` after). One existing build warning, a chunk over 500 kB.
- An automatic pass in Chrome over 17 screens and all 27 games: widths 320, 360, 375, 390, 430; text normal, large, extra large; six palettes, both tones, high contrast; touch sizes; accessible names. No console errors.
- Real flows on simulated phones: first visit, sign-up and out, a match in turns, a live match, daily, favourites, end of game (win and loss), a failed load, turning the phone, moving to a new version.

## Main findings
| Area | Before | Now |
| --- | --- | --- |
| Wording around the daily challenge | "היומיים", "ליומיים" | One term everywhere |
| Guide and tours | Described buttons and a tab that no longer exist | Match the app, with friends, matches and cloud saving |
| Where progress is kept | "Only on this device", also with an account | Says what is true: guest, signed in, offline or failed sync |
| Extras in the daily screen | 24 more rows under the three that count | Folded, with a count; stays as it was left |
| Sideways rows | Nothing showed there was more | Fade on the hidden side, the chosen tab scrolls into view, arrow keys work |
| Board held after a mistake in a match | Looked active, ignored touches | Dims, says why, releases by itself |
| New version message | Could stay silent, and "later" hid it for good | Own check against the site, and a note after updating |
| Narrow screens | Profile, wheel and wardrobe scrolled sideways at large text; profile also at 320 | No sideways scrolling found |
| Touch | 32 to 38 px chips and tabs | About 44 px for the common controls, same look |
| Contrast | White on bright palettes down to 2.6:1 on the main button | At least 4.5:1 on main buttons |

## Not verified
- A real iPhone: Safari, the installed app, Dynamic Island, the iOS keyboard, how swipes and pinches feel.
- VoiceOver. Names and roles were checked in the page, not by listening.
- Every one of the five levels in every game by hand, and win/loss in every game by hand. Endings were played in Connections, Wordle and Trivia.
- Sign-up, password change and matches against the live server (checked against a local copy of it).
