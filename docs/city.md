# Krazy City

Two layers. The puzzles are the heart of the game and the only source of stars. The city is where stars go: it makes wood and stone over time, and takes stars, materials, a worker and time to grow. Nothing in the city changes a puzzle, a score or a match.

## Where things are

| What | Where |
| --- | --- |
| Every cost, time, rate and limit | `packages/economy/src/cityConfig.ts` (`CITY`) |
| The rules, as plain functions | `packages/economy/src/cityEngine.ts` |
| Thirty days of play, three players | `packages/economy/src/citySim.ts` |
| The server: tables, prices, transactions | `supabase/migrations/20261228240000_krazy_city.sql` |
| The app's copy of the server's answer | `apps/web/src/online/city.ts` |
| Counters, cards, marks on the map | `apps/web/src/world/City*.tsx`, `WorksSheet.tsx`, `styles/city.css` |
| The buildings, in pixels | `packages/ui/src/pixel/works.ts` |

## How it stays honest

- The app names a building and the level it saw; the server decides the rest, in one transaction under the player's lock, by its own clock. The same tap twice, or from two phones, is done once.
- Production is never a running timer: it is `min(rate × time since last settled, room)`, worked out when asked. A phone's clock is never read.
- There is one star balance. The city's spending is written as purchases in the same save the app's wallet reads. A phone cannot write or change those purchases.
- A building keeps what the warehouse has no room for. An absence of any length costs nothing.
- Known limit: puzzles are solved on the phone, so the server takes a result's stars from it, up to the most a game can pay (15). It does not replay the puzzle.

## Changing the numbers

Change `CITY`, raise `version`, and add a migration that inserts the new table into `krazy.city_config` (the highest version wins). `cityServer.test.ts` fails while the two differ, and plays two hundred random steps through both the app's rules and the server's.

## Adding a building

An entry in `CITY.buildings`, a sprite in `works.ts`, and (if it is new to the map) an id in `world.ts`. The card, the list, the server and the notification take it from there. Types: `producer`, `storage`, `workers`, `boost`, `market`, `special`.

## Balance: thirty days

Days on which each thing first stood (from `citySim.ts`).

| | Casual | Average | Active |
| --- | --- | --- | --- |
| Plays | 1 visit, 5 days a week, 2 games | 2 visits a day, 5 games | 4 visits a day, 12 games |
| Stars earned | 198 | 990 | 2670 |
| Share spent on decorations | 15% | 25% | 30% |
| Wood / stone made | 2694 / 1821 | 16249 / 11514 | 20941 / 13564 |
| Mill, quarry, warehouse | 1, 2, 4 | 1 | 1 |
| Town hall 2 / 3 / 4 / 5 | 6 / 20 / – / – | 2 / 5 / 11 / 25 | 1 / 4 / 10 / 20 |
| Districts (1st / 2nd / 3rd) | 15 / – / – | 4 / 8 / 18 | 3 / 7 / 16 |
| Longest stretch with nothing started | 5.0 days | 3.0 days | 2.8 days |
| Visits with no goal left | 0 | 0 | 0 |
| What usually holds the next step back | stars | stars | stone, wood |

- The casual player moves slower but always has a next step; the warehouse fills up on about half the visits, and nothing is lost.
- The active player is held by materials, not stars, so playing more cannot buy the whole city at once; the spare stars go to decorations.
- After thirty days nobody has built everything, and districts go on without end.

## Ready for later

`kz_city_visit` returns a friend's city (levels, map, what was finished this week) and never a balance. `krazy.city_jobs` keeps what was finished and when, enough for a weekly ranking.
