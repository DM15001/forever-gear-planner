# Roadmap

What exists, what is being worked on, what is planned, what is deliberately left
for later. The day-to-day state is in `docs/status.md`; this file changes rarely.

## Built

- **35 builds:** 32 damage builds across all nine classes, Holy and Discipline Priest
  as healers, Protection Warrior as a tank (Beta).
- **Character:** paste an export from the WoWSims Exporter addon or wowsims.com, or
  load a preset. Several characters and gear sets; share as a link.
- **Content choice per character:** dungeons, quests, crafting, reputations, PvP by
  rank, dungeon sets, each raid, rare raid drops, single items and enchants hidden.
- **Automatic plan** from the chosen content, with locked slots and fallbacks.
- **Customize:** every item per slot against what is worn, with "Sim this".
- **Farm it:** the plan by dungeon and boss with drop chances and runs to expect.
- **Group up:** several characters, what to run together, group share link.
- **Enchants and professions.**
- **The simulator in the browser,** in step with wowsims.com, with damage breakdown,
  and "Check the plan with the simulator".
- **Sim setup:** talents, consumables, buffs, the rotation in words.
- **Healers** scored in healing per second with their own fights; **tank** scored in
  threat per second with survival requirements as floors or hard limits.
- **Measured values** for stat weights, item effects, set bonuses and weapons for
  every build, refreshed automatically, with a status per build.
- **Honest numbers, first steps:** a notice when measurements are behind the simulator;
  "sim it" marks; a list of items the simulator gets wrong.
- **Source gaps:** "report where this drops" on items without a source; a list of
  items to check.
- **News and changelog, tour, FAQ, two themes.**

## Now: the foundation

The order and state are in `docs/status.md`. In short: documentation, a check on
every pull request, clean-ups, `scoring.ts` split behind the same API, the simulator
binary out of the repository.

## Next, once the foundation stands

- **The tank build out of Beta.** Fix the search missing a better set and the estimate
  misranking sets (`tests/reference/README.md`); give survival above a floor a value;
  stat weights measured on raid gear; a choice between most threat and sturdier.
- **Every number says what it is:** measured (on which simulator, when, how exact),
  estimated, or out of date, next to the number in the lists.
- **Export and import of all characters as one file,** as a backup.
- **AtlasLoot import running weekly** (needs the CurseForge key as a repository secret).
- **Sources for the raid items still without one.**

## DPS priorities after D-012

1. Check held measurements on multiple seeds and gear profiles. Compare
   ranking errors against WoWSims, including Fury and Rogue hit thresholds.
2. Keep compatible validated values separate from pending measurements.
3. Benchmark diverse competing sets against bounded exact searches.
4. Add inventory counts and suffix ownership before claiming an owned-only
   optimum. Model time and loot competition before estimating gains per hour.

## Later

- Other healers and tanks, as WoWSims supports them.
- A soft-reserve helper: what to reserve from a raid's loot list.
- Importing a character from the armory.
- Leveling and Hardcore views.

## Deliberately not planned

- A backend, accounts or a database (D-008).
- Another framework or a rewrite (D-008).
- Simulating what WoWSims does not model. The planner measures with WoWSims and says
  where it is unsure; it does not invent its own combat model, except the healer
  rotations WoWSims lacks.

## Open architecture questions

Kept in one place: `docs/status.md`, "Open decisions".
