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
- Production is never a running timer: it is `min(rate × time since last settled, what the building holds)`, worked out when asked. A phone's clock is never read.
- There is one star balance. The city's spending is written as purchases in the same save the app's wallet reads. A phone cannot write or change those purchases.
- A building keeps what the warehouse has no room for. An absence of any length costs nothing.
- Known limit: puzzles are solved on the phone, so the server takes a result's stars from it, up to the most a game can pay (15). It does not replay the puzzle.

## Changing the numbers

Change `CITY`, raise `version`, and add a migration that inserts the new table into `krazy.city_config` (the highest version wins). `cityServer.test.ts` fails while the two differ, and plays two hundred random steps through both the app's rules and the server's.

## Adding a building

An entry in `CITY.buildings`, a sprite in `works.ts`, and (if it is new to the map) an id in `world.ts`. The card, the list, the server and the notification take it from there. Types: `producer`, `storage`, `workers`, `boost`, `market`, `special`.

## Pace

The first five town halls keep the pace of the first five in Clash of Clans: the mill and the quarry (ten levels: 200 to 2,800 an hour, 1,000 to 100,000 held, 5 seconds to 2 hours), the warehouse (nine levels, 1,500 to 450,000) and the town hall (1,000 to 150,000 wood; 10 seconds, 30 minutes, 3 hours, 6 hours; its own room added to the warehouse's). Everything else is written small in `cityConfig.ts` and grown by the hall it needs (`MATTER`, `PACE`). There is no bonus for waiting. What holds a city back is stars, which only games give. A building with more than five levels changes its look with the hall its level needs (`tierOf`).

Not from a published source: the room of the second town hall (2,500).

## Homes

Each town hall level brings more people who want to live here (`CITY.wanting`); homes hold them (`people` per level, cottage to tower). Whoever has no home waits at the gate with a suitcase. Waiting costs nothing and nobody leaves. A home also speeds production, and the next town hall asks for one.

## Balance: thirty days

Days on which each thing first stood (from `citySim.ts`).

| | Casual | Average | Active |
| --- | --- | --- | --- |
| Plays | 1 visit, 5 days a week, 2 games | 2 visits a day, 5 games | 4 visits a day, 12 games |
| Stars earned | 198 | 990 | 2670 |
| Wood / stone made | 45,320 / 38,480 | 595,580 / 538,010 | 2,266,430 / 1,837,110 |
| Town hall 2 / 3 / 4 / 5 | 6 / 25 / – / – | 2 / 6 / 14 / – | 1 / 2 / 6 / 13 |
| First home: cottage / duplex / block / tower | 2 / – / – / – | 1 / 10 / 19 / – | 1 / 4 / 8 / 22 |
| Second mill | 18 | 4 | 2 |
| Districts (1st / 2nd / 3rd) | 16 / – / – | 4 / 11 / 22 | 2 / 4 / 9 |
| Longest stretch with nothing started | 4.0 days | 1.5 days | 1.0 days |
| Visits with no goal left | 0 | 0 | 0 |
| What usually holds the next step back | stars | stars | stars |

- Wood and stone are quick, so another game always moves the city on.
- After thirty days nobody has built everything, and districts go on without end.

## Ready for later

`kz_city_visit` returns a friend's city (levels, map, what was finished this week) and never a balance. `krazy.city_jobs` keeps what was finished and when, enough for a weekly ranking.
