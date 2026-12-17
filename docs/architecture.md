# Architecture

How the planner is built, as it is today. Rules that follow from it are in
`AGENTS.md`; where the data comes from is in `docs/data-sources.md` and is not
repeated here.

## Stack

- Vite 7, React 19, TypeScript in strict mode, vitest. Three runtime dependencies:
  `react`, `react-dom` and the Cinzel font.
- A static site on GitHub Pages. No backend, no accounts, no database.
- State is React state plus the browser's `localStorage`.
- The WoWSims simulator runs in the browser as WebAssembly in a web worker.

## Layers

```mermaid
flowchart TB
  subgraph Outside
    WS[WoWSims: items, simulator, presets]
    HK[Hand-kept and imported sources]
  end
  subgraph Build time
    SC[scripts/ and .github/workflows/]
    GD[src/data/ and public/sim/<br/>generated]
    CF[src/config/ and src/specs/]
  end
  subgraph Browser
    GL[src/lib/gameData.ts<br/>loads and joins the data for one build]
    DL[src/lib/<br/>scoring, plan, farm, tank, enchants, roster]
    SL[src/lib/sim/<br/>request, worker client, plan check, healing]
    UI[src/App.tsx and src/components/]
    WK[Web worker<br/>WoWSims WebAssembly]
    ST[(localStorage)]
  end
  WS --> SC --> GD
  HK --> CF
  GD --> GL
  CF --> GL
  GL --> DL --> UI
  UI --> SL --> WK --> SL --> UI
  UI <--> ST
```

- **`src/lib/` knows nothing about React.** No component is imported there, and every
  function that scores or plans is pure: same input, same output.
- **`src/components/` and `src/App.tsx` show state and call `src/lib/`.**
- **Dependencies point one way:** components to lib, lib to data and config.

## What each part is responsible for

| Part | Responsibility |
|---|---|
| `src/lib/gameData.ts` | Loads items, enchants, zones and the build's measured values, joins them, applies hand-kept sources and what is not available. Everything else works on the `GameData` it returns. |
| `src/lib/specs.ts`, `src/specs/` | The builds. A build's file says what it can wear, its hit cap, its weights and which WoWSims preset it is. Measured weights replace the file's defaults. |
| `src/lib/scoring.ts`, `src/lib/scoring/` | The hub (33 files import it). `scoring.ts` is the public list; the parts are in the folder: `availability` (what cannot be had yet, open raids), `filter` (the content choice, `usableSources`, `isObtainable`), `gear` and `slots` (a set of gear, what fits where), `sets`, `enchants`, `score` (`scoreSet`: what a set is worth), `candidates` (`slotCandidates`: what could go in a slot), `optimize` (`planWithCost`: the search). Other code imports from `scoring.ts`, never from a part. |
| `src/lib/plan.ts` | The automatic plan built on that search, the steps to farm it, what a tank requirement costs. |
| `src/lib/tank.ts` | A tank's survival requirements: profiles, floors, hard limits, penalties. |
| `src/lib/enchants.ts`, `weaponEnchant.ts` | Enchants per slot and what they are worth. |
| `src/lib/loot.ts`, `farm.ts`, `group.ts`, `groups.ts` | Where items drop, the farm order by dungeon and boss, and the same for a group of characters. |
| `src/lib/importCharacter.ts`, `roster.ts`, `storage.ts` | Reading a pasted export, the list of saved characters, share links, and saving to the browser. |
| `src/lib/sim/request.ts` | Turns a character and a set of gear into the request the simulator takes, and reads its answer. |
| `src/lib/sim/client.ts` | Talks to the web worker; one simulation at a time, results cached by input. |
| `src/lib/sim/live.ts`, `refineJob.ts` | "Check the plan with the simulator": simulates the top candidates per slot and swaps in what is really better. |
| `src/lib/sim/healing.ts`, `mending.ts`, `scenario.ts` | The healer's fights and rotations, which WoWSims does not ship, and which weights a healer's character is scored with. |
| `src/lib/sim/setup.ts` | Talents, buffs, consumables and the rotation in words, for the Sim setup page. |
| `src/App.tsx` | The shell: which character and tab are active, loading data, saving, and the pages' wiring. |
| `src/components/` | One file per page or panel. |

## Two kinds of numbers

This distinction runs through the whole product.

1. **The estimate.** Fast enough to rank thousands of items. A set's worth is its stats
   times the build's stat weights, with the hit cap, plus measured values for what stats
   cannot express: item effects, proc enchants, set bonuses, and weapons as a whole.
   All of those were measured ahead of time with the simulator on the build's preset
   gear (`docs/data-sources.md`, section 2). Lists, the automatic plan and the farm
   order use the estimate.
2. **The simulation.** The real WoWSims simulator, in the browser, on the character's
   own gear and settings. "Simulate", "Sim this" and "Check the plan with the
   simulator" use it. It is the number to trust; it takes seconds per run.

The estimate is wrong where the character is far from the preset the values were
measured on, and where something was not measured. The site says when a build's
measurements are older than the simulator (`src/data/measurementStatus.json`).

## The search for a plan

`planWithCost` in `src/lib/scoring/optimize.ts`. A local search on the estimate:

1. Start from the worn gear, with locked slots left alone.
2. Take the best single swap of one slot, until none improves (up to 60 rounds).
3. Try swaps of two slots at once over the top candidates of each (up to 20 rounds),
   so that a pair such as two rings or a main hand with an off hand is found.
4. For every item set the character can get: start again with all its pieces in, hand
   back the ones not worth it, improve from there, and keep the result if it is better.
   Set bonuses need several pieces at once, which steps 2 and 3 never reach.
5. If a number of dungeon set pieces was asked for, put the cheapest ones in.

A tank's sets are compared by `fitOf`: a set that misses a hard requirement ranks
below every set that holds them all.

It is not exhaustive and can stop in a local best. A measured case is in
`tests/reference/README.md`.

## The simulator in the browser

- `public/sim/lib.wasm.gz` is WoWSims' own build, the same one wowsims.com runs,
  with its item database in `public/sim/db.json`.
- Each build has a request template (`public/sim/template.<id>.json`): the WoWSims
  preset with its rotation, buffs, consumables and fight. `request.ts` puts the
  character's race, professions, talents, gear and own settings into it.
- A character imported from a wowsims.com export keeps that export's settings, so
  "Simulate" gives what wowsims.com gives.
- Nothing leaves the browser.

## Storage

Everything is in the browser's `localStorage`. There is no server copy: clearing the
browser's data deletes the characters.

Every key is defined in `src/lib/storageKeys.ts`, and `src/lib/storageKeys.test.ts` pins
each string so that a rename cannot happen by accident.

| Key | Holds | Written in |
|---|---|---|
| `forever-gear-planner.characters.v1` | All saved characters and which one is active. Each character carries its gear, plan, content choice, tank and healing settings. | `src/lib/storage.ts` |
| `forever-gear-planner.character.v1` | The single character of early versions. Read once, moved into the list, then removed. | `src/lib/storage.ts` |
| `forever-gear-planner.content.v1` | The content choice of characters saved before each had its own. | `src/lib/storage.ts` |
| `forever-gear-planner.filter.defaults` | Which round of changed defaults was already applied to saved content choices (a number). | `src/lib/storage.ts` |
| `forever-gear-planner.weights.<build>….v2` | Stat weights a visitor measured for their own character. | `src/lib/storage.ts` |
| `forever-gear-planner.news-seen` | The newest news day already opened. | `src/components/NewsTab.tsx` |
| `fgp.groups` | The groups on "Group up" and who is in them. | `src/lib/groups.ts` |
| `fgp.group` | View choices of "Group up": sorting, cards or list, who is left out. | `src/components/GroupFarm.tsx` |
| `fgp.options2` | Which panels are open. | `src/App.tsx` |
| `fgp.theme` | Modern or Classic look. | `src/App.tsx` |
| `fgp.channelSwitch` | Whether the Live/Dev switch is shown. | `src/App.tsx` |
| `fgp.contentOpen` | Whether the content panel is folded. | `src/components/ContentPicker.tsx` |
| `fgp.tour2`, `fgp.tour2.<id>` | Tours switched off. | `src/components/Tour.tsx` |
| `fgp.refineDepth` | An old setting; only removed now. | `src/components/PlanTab.tsx` |

- **Migrations** exist only in `src/lib/storage.ts`: the single character into the
  list, and changed defaults applied once to a saved content choice
  (`FILTER_DEFAULTS`). Every read is wrapped so that broken or missing data gives the
  default instead of an error.
- **Reading a saved character goes through `cleanCharacter`** in `src/lib/roster.ts`,
  which keeps only known fields with valid values. A new field on a character has to
  be added there, or it is dropped on load and from share links.
- **Share links** carry one character in the address after `#share=`, as base64 of
  `{ v: 1, c: character }`. A group link (`#group=`) is the same, compressed. The
  version number has to rise if the shape changes in a way old links cannot be read.
- **Two naming schemes** exist for historical reasons (`forever-gear-planner.*` and
  `fgp.*`; `fgp-*` names are in-page events, not storage). New keys use `fgp.`.
  Renaming an existing key would lose visitors' data and is not done without a migration.

## Build and deployment

- `npm run build` type-checks and writes the static site to `dist/`.
- `pages.yml` runs on every push to `main`: tests, build, publish. It also builds the
  `dev` branch into `/dev/`. A failing `dev` never blocks the live site.
- The simulator's files carry the WoWSims commit in their address, so a browser never
  mixes an old simulator with new data.
- Which workflow starts which, and what they commit: `docs/working-model.md` and
  `docs/data-sources.md`.

## Known weak spots

Listed with evidence in `docs/AUDIT.md`; the order they are worked on is in
`docs/status.md`. In short: one 10,000-line stylesheet, a few large components, six components reading data files directly,
and a repository history of 900 MB from the committed simulator binary.
