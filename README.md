# Forever Gear Planner

A gear planner for World of Warcraft: Forever at level 60, for dungeons and raids. Import
your character, pick the content you play, get a plan of what to wear, where it drops, and
what it is worth in the simulator.

Live: https://dm15001.github.io/forever-gear-planner/

It is a fan project, not affiliated with or endorsed by Blizzard.

## What it covers

35 builds. The damage builds are the presets WoWSims ships:

| Class | Builds |
|---|---|
| Shaman | Enhancement, Elemental |
| Warlock | SM/Ruin, Destro, Aff (Wrack), Demo (Fire Brand), Demo (Shadow Brand) |
| Priest | Shadow, Smite; Holy and Discipline as healers |
| Mage | Fire, Frost Med, Frost Incin, Arcane, Arcane Fire, FFB |
| Warrior | Fury, Arms; Protection as a tank (Beta) |
| Rogue | Combat SS, Combat BS, Combat Venom, Asn Muti, Subtlety Death Mark, Hemo Seal Fate |
| Druid | Balance, Feral Cat |
| Hunter | Marksmanship, Beast Mastery, Survival, Survival (melee weave), Survival (melee) |
| Paladin | Retribution: Unsealed Wrath, Holy Shock |

- **Healers:** Holy and Discipline Priest, scored in healing per second.
- **Tanks:** Protection Warrior, scored in threat per second with survival requirements. It is a
  Beta: see "Known limits".
- **Raids:** Onyxia's Lair, Barrow Deeps and Hyjal Summit are in the data and can be switched on
  one by one.
- Not covered: the other healer and tank specs.

## What it does

The pages follow the way through:

- **Check gear:** paste an export from the WoWSims Exporter addon (`/wse`) or from wowsims.com,
  or load a WoWSims preset. Gear, enchants, race and professions can be changed by hand.
  Several characters and gear sets can be kept, and one can be shared as a link.
- **Content Selection:** what you play: dungeons, quests, crafting, reputations, PvP up to a
  rank, dungeon sets, each raid, rare raid drops. A tank picks its survival requirements here.
- **Build plan:** the best set you can get from that content, with what it gains, and "Check
  the plan with the simulator", which tests the top candidates for real and swaps in what is
  better.
- **Customize** (optional): every item per slot against what you wear, with "Sim this".
- **Farm it:** where the planned items come from, by dungeon and boss, with drop chances and
  how many runs to expect.
- **Group up:** several characters at once: what to run together.
- **Sim setup:** what the simulator is given, in words. Talents, consumables, buffs and debuffs
  can be changed, and the settings copied to wowsims.com.
- **News** (game and WoWSims changes, and the planner's changelog) and an **FAQ**.

## How it calculates

There are two kinds of numbers, and they are not the same thing.

**The estimate** (lists, the automatic plan, the farm order). A set's worth is its stats times
the build's stat weights, with the hit cap, plus measured values for what stats cannot express:
item effects, proc enchants, set bonuses, and weapons as a whole. All of it is measured ahead of
time, for every build, with the WoWSims simulator on the build's preset gear, and measured again
when WoWSims changes. It is fast enough to rank thousands of items, and it is an approximation:

- It assumes the build's own talents, consumables and buffs, and gear close to the preset.
- A value that was not measurable, or not measured yet, counts as nothing. The site says when a
  build's measurements are older than the simulator.
- An item with a random suffix counts with the suffix that is worth most to the build.

**The simulation** ("Simulate", "Sim this", "Check the plan with the simulator"). The real
WoWSims Forever simulator, inside the page, in a web worker. Nothing is sent to a server. It
starts from the build's WoWSims preset (rotation, buffs, debuffs, consumables, a 3-minute
single-target fight) and puts in your race, professions, gear and talents. It is the same
simulator wowsims.com runs, checked every 30 minutes, so the same input gives the same number.

When the two disagree, trust the simulator.

**Healers** are scored in healing per second over a whole fight: when the mana is gone, the
healing stops until some comes back. You pick the spells and the fight; each combination has
its own measured weights. WoWSims ships no healing rotation, so these short rotations are the
planner's own (`src/lib/sim/healing.ts`). There is no incoming damage in the model, so
overhealing is not counted. Prayer of Mending cannot be cast in the engine yet; its healing is
an estimate added on top and can be switched off.

**Tanks** are scored in threat per second, with damage shown beside it. Survival is a set of
requirements (health or Stamina, armor, block value, Defense, hit, expertise) taken from what
main tanks wore in logged raid fights, in four profiles. Each can be a soft floor that costs
score when missed, or a hard limit the plan never breaks.

**Drop chances** are Wowhead's Forever numbers where they exist, otherwise WoW Classic rates,
marked "Classic rate". Bosses that do not appear on every run count with their spawn chance.

**Where an item comes from** is taken from WoWSims, then from AtlasLoot's tables, then from
hand-kept sources. An item nobody has a source for is "Source unknown" and left out of plans
unless switched on.

**Not in the game yet.** WoWSims marks every item as released. What cannot be had is listed by
hand in `src/config/not-available.json` and left out by default.

## Known limits

- **The estimate can rank two close sets the wrong way round,** most of all for characters far
  from the preset the values were measured on. Check with the simulator before you farm.
- **The automatic plan is a local search** and can miss a better set.
- **The tank build is a Beta:** both of the above are measured for it
  (`tests/reference/README.md`), and survival above a requirement counts as nothing.
- **Some raid items have no source yet.**
- **Characters are stored in your browser only.** Clearing the browser's data deletes them;
  a share link is the only copy elsewhere.

## Run it locally

Needs [Node.js](https://nodejs.org) 20 or newer.

On Windows, double-click `start.bat`. Otherwise:

```
npm ci
npm run dev
```

`npm test` runs the unit tests (3 to 4 minutes), `npm run build` writes the static site to
`dist/`, `npm run reference` compares the reference characters with their accepted plans.
Every push to `main` deploys to GitHub Pages.

## For contributors and coding agents

| Read | For |
|---|---|
| [`AGENTS.md`](AGENTS.md) | The rules. One file for every tool. |
| [`docs/status.md`](docs/status.md) | Where the project stands and what is next. |
| [`docs/architecture.md`](docs/architecture.md) | How it is built, including what is stored in the browser. |
| [`docs/data-sources.md`](docs/data-sources.md) | Where every piece of data comes from and how it is refreshed. |
| [`docs/working-model.md`](docs/working-model.md) | Pull requests and who may write to `main`. |
| [`docs/decisions.md`](docs/decisions.md) | Decisions and their reasons. |
| [`docs/roadmap.md`](docs/roadmap.md) | What is built, planned and left out. |
| [`tests/reference/README.md`](tests/reference/README.md) | The reference characters. |

The data updates itself: `.github/workflows/engine.yml` follows wowsims.com every 30 minutes and
starts the measurements. `npm run build-data` does the same rebuild by hand.

A build is one file in `src/specs/`: what the class can equip, the hit cap, default weights and
which WoWSims preset it is.

## Credits and licenses

- Item data, stat weights, gear presets and the simulator come from
  [WoWSims Forever](https://github.com/wowsims/forever) (MIT).
- `public/sim/wasm_exec.js` is the WebAssembly support file of the Go project (BSD-style
  license, see the file's header).
- Item icons load from Blizzard's image server (`render.worldofwarcraft.com`), with Wowhead's as a
  fallback. World of Warcraft and its icons are © Blizzard Entertainment; this is a free fan project.
- Guide picks: the top (BiS) rows of Wowhead's Forever guides, where a guide has them (`src/config/guides/`, each file links its guide). The full guides are on [Wowhead](https://www.wowhead.com/forever).
- Drop chances: Wowhead's Forever item pages (`src/config/wowhead/loot.json`) and, as a fallback, the WoW Classic drop rates from [AtlasLootClassic](https://github.com/Hoizame/AtlasLootClassic) (`src/config/droprates.classic.json`, GPL v2). That file stays under the GPL v2.
- Icon names for items new in Forever: Wowhead tooltips (`src/config/wowhead/icons.json`).
- Sources for items from the new Forever dungeons and raids: the loot tables of the AtlasLoot Classic Forever addon by Sliccer (CurseForge, GPL v2) and AtlasLoot Continued by Okrah and Lag (GPL v2), imported with `node scripts/import-atlasloot.mjs path/to/AddOns` into `src/config/atlasloot/sources.json`. `.github/workflows/atlasloot.yml` repeats that weekly from CurseForge's API once a `CURSEFORGE_API_KEY` repository secret exists.
- Builds: `scripts/builds/*.build.json` are what wowsims.com shows when a preset is loaded. `.github/workflows/presets.yml` reads them from WoWSims itself after every simulator update (WoWSims' own code loads each preset the way the page does; the exports are kept on the branch `wowsims-presets`), and `scripts/apply-presets.mjs` writes them here. Each build names its preset with `wowsims` in `src/specs/<id>.json`. The two healing Priest builds are the planner's own.
- Hand-kept sources: `src/config/sources.manual.json` (where an item comes from) and `src/config/not-available.json` (what cannot be had yet). `docs/items-to-check.md` lists the items whose source is still a guess, most used first (`npm run items-to-check`); `docs/item-changes.md` logs what each WoWSims update changed in the item list (`scripts/item-report.mjs`).
- Headings are set in [Cinzel](https://github.com/NDISCOVER/Cinzel) (SIL Open Font License), bundled through `@fontsource/cinzel`. The bar end pieces and emblems are drawn for this project (`src/components/Ornaments.tsx`).
