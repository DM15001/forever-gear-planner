# Third-party notices

What in this repository and on the site comes from others, under which terms. This is
the one list; `README.md` and `docs/data-sources.md` link here. A new outside source is
added here in the same pull request that brings it in.

## The project's own code

The planner's own code, texts and drawings have **no license yet**, so nobody has been
given permission to reuse them. Which license to choose is an open decision for the
owner (`docs/status.md`).

## What is redistributed in this repository

| What | Where | From | License |
|---|---|---|---|
| The simulator binary | `public/sim/lib.wasm.gz` | [WoWSims Forever](https://github.com/wowsims/forever), built by the WoWSims project | MIT |
| Item, enchant, zone and spell data, gear presets, rotations | `src/data/`, `public/sim/`, `scripts/builds/` | WoWSims Forever | MIT |
| WebAssembly support file | `public/sim/wasm_exec.js` | The Go project | BSD-style, see the file's header |
| WoW Classic drop rates | `src/config/droprates.classic.json` | [AtlasLootClassic](https://github.com/Hoizame/AtlasLootClassic) | GPL v2; this file stays under the GPL v2 |
| Item sources for Forever dungeons and raids | `src/config/atlasloot/sources.json` | AtlasLoot Classic Forever by Sliccer, AtlasLoot Continued by Okrah and Lag | GPL v2; this file stays under the GPL v2 |
| Cinzel, the heading font | bundled through `@fontsource/cinzel` | [Cinzel](https://github.com/NDISCOVER/Cinzel) | SIL Open Font License |
| npm packages | `package.json` | their authors | each package's own license; `react` and `react-dom` (MIT) ship to the site |

## Facts taken from other sites, with a link back

Kept as short factual records, not as copies of the pages.

| What | Where | From |
|---|---|---|
| Drop counts for 151 items | `src/config/wowhead/loot.json` | Wowhead's Forever item pages, read once on 22 November 2026 |
| Icon names for items new in Forever | `src/config/wowhead/icons.json` | Wowhead tooltips, read once on 22 November 2026 |
| The top pick per slot of 11 class guides | `src/config/guides/` | Wowhead's Forever guides; each file links its guide, and only the top row is kept |
| Sources of single items | `src/config/sources.manual.json` | Wikis, in-game observation and public loot tables; each entry names where it was checked |
| Tank survival floors | `src/specs/warrior-prot.json` | A survey of public Warcraft Logs reports through its API; no player data is stored |
| News summaries | `src/data/news/` | Blizzard's posts and the WoWSims commit log, in the planner's own words, each with a link |

## Loaded at run time, not stored here

- **Item icons** come from Blizzard's image server (`render.worldofwarcraft.com`), with
  Wowhead's as a fallback. World of Warcraft and its icons are © Blizzard Entertainment.

## Drawn for this project

The bar end pieces, emblems and figures (`src/components/Ornaments.tsx`,
`src/components/Cheer.tsx`). No Blizzard artwork, screenshots or logos are in the
repository.

## Not affiliated

A free fan project, not affiliated with or endorsed by Blizzard Entertainment, WoWSims,
Wowhead, Warcraft Logs or the AtlasLoot authors.
