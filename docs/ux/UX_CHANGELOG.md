# What changed

- **New version:** the app asks the site which build is live on opening, on return and every three minutes. The card comes back after "אחר כך" (20 minutes) and for every later version. After updating, a short note says so. A stuck offline copy is replaced without touching progress.
- **Daily:** consistent wording, extras folded with a count, full game descriptions.
- **Guide and tours:** rewritten where they described old controls; a part about friends and matches.
- **Settings:** account first, honest text about saving, clearer names for the two looks.
- **Library:** favourites appear once; the row of categories shows there is more.
- **Playing:** a line about each level, clearer loading and error screens, a held board that looks held, the clock waits while the phone is sideways, the summary waits for the game's own ending.
- **City:** undo after moving or storing a building.
- **Access:** larger touch areas, named colours, visible focus everywhere, stronger contrast on main buttons, no sideways scrolling at 320 px or with large text.

Game rules, scoring, seeds, puzzle generation, match results and the economy were not changed.

# Matches, 28 Dec 2026

- Won by points: 100 for a solved round, up to 50 for speed, up to 50 for how far an unsolved one got (`apps/web/src/online/score.ts`). Both totals show as they grow.
- Always an end: once one side of a live match is through, the other has a minute.
- Stars follow the points and the level, doubled for the winner, paid once per match. Rounds no longer pay on their own.
- The result says who won, by how much and why, round by round, and finds the player on any screen.
- Settings, data: delete everything (account, cloud, device) and start from sign-up.
