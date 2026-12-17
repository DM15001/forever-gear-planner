# Data sources

Where every piece of data in the planner comes from, who writes it, how it is
refreshed, and whether it may be edited by hand. Read this before you touch
`src/data/`, `src/config/`, `src/specs/`, `public/sim/` or `scripts/`.

Three kinds of data:

- **Generated** (`src/data/`, `public/sim/`, `scripts/builds/`): written by a script.
  Never edited by hand. To change it, change the script or the file the script reads.
- **Imported** (parts of `src/config/`): taken once or regularly from an outside
  source by a script. Not edited by hand; re-import instead.
- **Hand-kept** (the rest of `src/config/`, `src/specs/`): maintained by people.
  Every entry says where it was checked.

## When what is fetched

Times are UTC; Germany is one hour ahead in winter and two in summer. GitHub starts
scheduled workflows a few minutes late when it is busy.

| When | Who | What it fetches or writes |
|---|---|---|
| Every 30 minutes, at :07 and :37 | `engine.yml` (GitHub Actions) | Asks which commit wowsims.com is built from. Only if it changed: simulator, item database and setup data from WoWSims, then tests, commit, deploy. |
| Right after each such update | `presets.yml`, started by `engine.yml` | The WoWSims presets; builds brought in line. |
| Right after that | `measure.yml`, `weights.yml`, `weapons.yml`, started by the queue | Measure the builds the update touched. One run of each kind at a time; a run starts its successor if more is queued. |
| Daily at 04:41 | `engine.yml`, nightly step | Queues every build for all three measurements, whatever changed. |
| Wednesdays at 04:17 | `atlasloot.yml` | AtlasLoot's loot tables from CurseForge. Does nothing without the `CURSEFORGE_API_KEY` secret. |
| On every push to `main` | `pages.yml` | Nothing fetched: tests, build, publish. |
| Daily at 03:47 German time | Scheduled agent task "WoW gear planner daily update" | Checks the Prayer of Mending bug in the simulator, the health of the measurement runs, odd measured numbers (opens an issue), and on Mondays Wowhead's guide pages, one request per guide. |
| Daily at 19:17 German time | Scheduled agent task "WoW Forever daily news (gear planner)" | Blizzard's posts (through BlueTracker and the forums) and the WoWSims commit log; writes the day's news entry and opens a follow-up issue if the planner has to react. |
| By hand | `wcl.yml` | Warcraft Logs queries. |
| Once, not refreshed | Scripts run by hand | Wowhead loot numbers and icon names (22 November 2026), Classic drop rates, the AtlasLoot import of 11 December 2026. |

**GitHub Actions or a scheduled agent task?** Everything that is a download, a
calculation or a comparison runs in GitHub Actions and needs nothing else. The two
agent tasks exist for work that needs judgement or writing: summarising news in own
words, and saying what an odd number most likely means. They run outside GitHub, on
the owner's AI subscription, and are not visible in this repository except through
what they commit and the issues they open.

The task "WoW gear planner daily update" was written before `engine.yml` existed. It
still rebuilds the data itself and pushes to `main`, which `engine.yml` now does every
30 minutes; that part is redundant and predates the rules in `AGENTS.md`. Narrowing it
to its checks is an open point in `docs/status.md`.

## 1. WoWSims: items, the simulator, builds

Source: [wowsims/forever](https://github.com/wowsims/forever) (MIT), the community
simulator behind wowsims.com, and [wowsims/pages-deploy](https://github.com/wowsims/pages-deploy),
the built files of that site. This is the planner's main source and the one that wins
when sources disagree.

### What comes from there

| What | Upstream file | Becomes | Written by |
|---|---|---|---|
| Items with stats, effects, sets and sources | `forever/assets/database/db.json` in pages-deploy | `src/data/items.json`, `enchants.json`, `zones.json`, `npcs.json`, `randomSuffixes.json`, `meta.json` | `scripts/build-data.mjs` |
| The simulator | `forever/lib.wasm` in pages-deploy | `public/sim/lib.wasm.gz` | `scripts/build-data.mjs` |
| The simulator's own item database | same `db.json` | `public/sim/db.json` | `scripts/build-data.mjs` |
| Buffs, talent trees, spells, consumables for the Sim setup tab | WoWSims source (`ui/`, `sim/`) | `public/sim/setup.json` | `scripts/build-data.mjs` |
| Spell ranks taught by class books | `sim/core/spelldata/book_ranks.go` | `src/data/bookRanks.json` | `scripts/book-ranks.mjs` through `build-data.mjs` |
| Items whose proc WoWSims has not implemented | WoWSims source | `src/data/unknownProcs.json` | `scripts/build-data.mjs` |
| Each build's gear, talents, consumables, rotation | The presets of the spec on wowsims.com | `scripts/builds/<id>.build.json`, `public/sim/template.<id>.json`, talents and gear in `src/specs/<id>.json` | `scripts/apply-presets.mjs` |
| The preset gear sets offered as examples | WoWSims gear presets | `src/data/simSets.json` | `scripts/build-data.mjs` |

### How it is refreshed

- **`engine.yml` runs every 30 minutes.** It compares the commit in
  `public/sim/setup.json` (`simVersion.commit`) with the one wowsims.com is built from
  (`forever/version.json` in pages-deploy). If they differ it rebuilds everything above,
  runs the tests and the build, commits and republishes.
- **Simulator and item data always move together** and come from the same upstream
  commit, so a simulated number matches wowsims.com for the same input.
- **`presets.yml` runs after each such update.** It builds WoWSims' own interface code,
  loads every preset the way the page does, stores the exports on the branch
  `wowsims-presets`, and `scripts/apply-presets.mjs` brings the builds in line. A build
  names its preset with `wowsims` in `src/specs/<id>.json`. If WoWSims renames or drops
  a preset, that is an error and an issue is opened.
- **The two healing Priest builds have no WoWSims preset.** WoWSims ships no healing
  rotation; gear and talents come from its healer defaults, the fight and rotation are
  the planner's own (`src/lib/sim/healing.ts`, `scripts/presets/healer-builds.ts`).

### What the build script changes on the way

- Items WoWSims does not list as released are kept and marked `unreleased`; the planner hides
  them. Enchants not listed as released are left out.
- Icons missing upstream are filled from `src/config/wowhead/icons.json`.
- `docs/item-changes.md` gets an entry per update: new, removed and changed items
  (`scripts/item-report.mjs`).

### When an update fails

- **Tests or build fail on the new data:** nothing is committed. The site keeps the
  previous simulator and data. An issue "Simulator update to WoWSims … needs a look"
  is opened once. Fix the cause in a pull request; the next half-hourly run tries again.
- **A build no longer fits the data** (a consumable was regrouped or removed):
  `scripts/check-builds.mjs` reports it and an issue is opened. The site still works.
- **To check by hand:** the run "Keep the simulator current" in the Actions tab; its
  first step prints both commits.

## 2. Measured values: what the estimate is made of

The simulator is too slow to run for every item in every list. So three kinds of
numbers are measured ahead of time, per build, with the same simulator, on the
build's preset gear. All runs of one measurement share a random seed, so a difference
is the item and not luck.

| What | File | Script | Workflow | How |
|---|---|---|---|---|
| Stat weights | `src/data/weights/<id>.json` | `scripts/build-weights.mjs` | `weights.yml` | The preset is simulated as it is and once per stat with a little of that stat added. Hit is measured below and past the cap. |
| Item effects, proc enchants, set bonuses | `src/data/simValues/<id>.json` | `scripts/build-sim-values.mjs` | `measure.yml` | Each item with an effect goes into the preset; the difference to the same item without its effect is stored. Sets: with k pieces counting, for each k. |
| Weapons as a whole | `src/data/weaponValues/<id>.json` | `scripts/build-weapon-values.mjs` | `weapons.yml` | Every weapon goes into each hand it fits; the difference to the preset's weapon is stored. Replaces the weapon's stats, damage and proc in the score. |

- **Unit:** damage per second; healing per second for the two healer builds; threat per
  second for the tank build.
- **Each file records** the date, the iteration count, a note on the method and a hash of
  its inputs (`inputs`: simulator, item database, preset and the script itself).
  `src/data/measurementStatus.json` says per build whether each measurement is the one
  for today's simulator; the site shows that next to the numbers.
- **Which builds are measured again** is decided by `scripts/measure-queue.mjs`
  (`src/data/measureQueue.json`): an upstream change in a class folder queues that
  class's builds; the nightly run queues everything.
- **Stat weights that move too far are held back.** The file is written with
  `"held": true` and the planner keeps the previous weights until a person accepts them
  (`--accept`). An issue is opened.
- **Values inside the noise of the measurement are left out**, so a missing value means
  "nothing measurable", not "not measured".
- **Sanity checks after each run:** `scripts/check-rankings.ts` writes
  `docs/ranking-flags.md` (low-level items among a slot's best);
  `scripts/measurement-surprises.mjs` lists jumps and odd ones out.
- **Hand-kept verdicts** on single items are in `src/config/sim-issues.json`: `wrong`
  (the simulator's value cannot be trusted; the item is kept out of the lists) and
  `fine` (looked at, correct).

Older single files `src/data/simValues.json` and `src/data/setValues.json` are the
first form of these measurements and are still read next to the per-build files
(`src/lib/gameData.ts`).

## 3. Where an item comes from

The planner needs a source for every item to filter by content and to plan farming.
Sources are taken in this order; the first one that has an answer wins:

1. **WoWSims** (`sources` in the item data): bosses, quests, vendors, crafts,
   reputations.
2. **AtlasLoot import** `src/config/atlasloot/sources.json`: loot tables of the addons
   AtlasLoot Classic Forever (by Sliccer) and AtlasLoot Continued (by Okrah and Lag),
   both GPL v2. Written by `scripts/import-atlasloot.mjs` from an unpacked copy of the
   addon. `atlasloot.yml` would repeat that weekly through CurseForge's API; it does
   nothing until the repository secret `CURSEFORGE_API_KEY` exists. Raids the WoWSims
   data lists under other zone ids are mapped by `raidZoneAliases` in
   `src/config/not-available.json`.
3. **Hand-kept sources** `src/config/sources.manual.json`: one entry per item with
   `_checked` saying where it was verified and when (a wiki page, an in-game
   observation, public loot tables). An entry gives a boss only when the sources agree
   on one; otherwise only the dungeon or raid.
4. **Wowhead loot file** `src/config/wowhead/loot.json`: read once on 22 November 2026
   from Wowhead's Forever item pages, for 151 items; also the source of drop chances.
   Not refreshed automatically.
5. **Assumptions, marked as such:** an item of the original game with a random suffix
   is a world drop; other common and uncommon items of the original game are shown as
   "World drop (assumed)". Rare and epic items are never guessed: they stay
   "Source unknown".

`docs/items-to-check.md` lists the items whose source is missing or assumed, most
used first (`scripts/items-to-check.ts`). `docs/source-reports.md` says how a report
from a player is checked before it goes into the hand-kept file.

## 4. What cannot be had yet

`src/config/not-available.json`, hand-kept. WoWSims marks every item as released, so
this file says what is not: by item tag, icon word, zone, creature, reputation or
single item. It also holds which raids are open, which reputations belong to a raid,
and what counts as a rare raid drop. Each change names the date it was checked.

## 5. Other hand-kept and imported files in `src/config/`

| File | What | Origin |
|---|---|---|
| `tierSets.json` | Dungeon set ids per class (Tier 0, Tier 0.5) | By hand, set ids from the item data |
| `vendors.json` | Vendors whose goods need a reputation or currency | By hand |
| `quests.json` | Quests whose reward needs a raid kill | By hand |
| `encounters.json` | Bosses that are not there on every run, with the chance | By hand: the encounter's mechanics, or Wowhead's kill counts |
| `dungeonWings.json`, `dungeonIcons.json` | How large dungeons are split; a picture per dungeon | By hand |
| `droprates.classic.json` | WoW Classic drop rates, used only where Forever numbers are missing and labelled as Classic | Imported from AtlasLootClassic (GPL v2) on 22 November 2026; stays under the GPL v2 |
| `wowhead/icons.json` | Icon names for items WoWSims has none for | Read from Wowhead tooltips on 22 November 2026 |
| `guides/*.wowhead.json` | The top pick per slot of Wowhead's class guides, with a link to the guide | By hand, 11 guides; only the top row, as a pointer |
| `talentPresets.json` | Extra talent builds for the Sim setup tab, each with its source | By hand |
| `sim-issues.json` | Verdicts on items the simulator gets wrong | By hand |

## 6. Builds: `src/specs/<id>.json`

One file per build: class, races, weapon rules, hit cap, default stat weights, the
name of its WoWSims preset, and for the tank build its survival profiles. Partly
hand-kept (rules, names, tank profiles), partly written by `scripts/apply-presets.mjs`
(talents, preset gear, consumables). The default weights in the file are a fallback;
the measured file in `src/data/weights/` wins unless it is held.

The tank build's survival floors come from a Warcraft Logs survey of main tanks
(15 December 2026: 114 fights, 88 tanks); `scripts/presets/tank-calibrate.ts` checks
the planner's health and armor against the simulator.

## 7. News and changelog

`src/data/news/<year>-<month>.json`. Game and WoWSims news are written once a day by a
scheduled agent session from official posts and the WoWSims commit log, in its own
words with a link to each source. The "Gear Planner" section of a day is the planner's
changelog and is written with the change. Nothing is ever deleted from these files.

## 8. Warcraft Logs

Used for analysis only, never shipped in the site's data. `scripts/wcl/` holds read-only
queries against the public API (`forever.warcraftlogs.com`), run by `wcl.yml` with API
clients stored as repository secrets. Each client has 1,000 points per hour. The
scripts print no player, guild or server names, because workflow logs are public.

## 9. At run time, in the browser

- **Item icons** load from Blizzard's image server (`render.worldofwarcraft.com`),
  with Wowhead's as a fallback. They are not stored in the repository.
- **The simulator** runs locally in a web worker. No character data leaves the browser.
- **Characters and settings** are stored in the browser's `localStorage`. A share link
  carries the character in the address itself.

## 10. Licenses and credit

`THIRD_PARTY_NOTICES.md` is the one list of third-party sources and their licenses. A
new outside source is added there and here in the same pull request.

## Developer News
Pages generates operations.json on deployment and daily at 17:17 UTC. The report
is public, even when the channel switch is hidden. It shows the latest completed
main runs, WoWSims release comparison and five upstream commit subjects, the
AtlasLoot import date and the anomaly count over 26 hours. Unknown means the
source could not be verified. A configured API key does not prove a successful import.
The report does not replace editorial Blizzard coverage, guide reviews or the
Prayer of Mending investigation. External schedules are not managed in this repo.
