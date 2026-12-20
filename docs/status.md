# Status

Where the project stands, what is next, what is open. Updated every session.

## Now (18 December 2026)

The channel unlock shows only the painted group in `public/party.webp`. Its four seconds start on load. If loading fails, the switch still works without a greeting.

- **Live:** 35 builds (32 damage, 2 healer, 1 tank as Beta), all three raids open in
  the data, the simulator in step with wowsims.com.
- **Foundation work has started.** The audit is in `docs/AUDIT.md`. Its decisions are
  D-001 to D-010 in `docs/decisions.md`.

## Foundation work, in order

| # | Pull request | State |
|---|---|---|
| 1 | Working model, agent rules, data sources (this) | Open |
| 2 | Reference characters and regression tests; the tank ranking case | Open |
| 3 | `docs/ARCHITECTURE.md`, `docs/ROADMAP.md`, `README.md` brought up to date, storage keys documented | Not started |
| 4 | Pull-request check, ESLint; then the proposal for protecting `main` | Not started |
| 5 | Small clean-ups: `tsconfig.tsbuildinfo` out, animation components out of `App.tsx`, storage keys in one place | Not started |
| 6 | `scoring.ts` split by concern behind the same API | Not started; needs 2 |
| 7 | Simulator binary fetched by commit instead of committed; Dependabot, pinned Actions, third-party notices, issue duplicates | Not started |

Later: measurement provenance per value shown in the lists; three or four browser
smoke tests.

## Open decisions

- **Protecting `main`:** how the data workflows keep pushing. Findings and options in
  `docs/working-model.md`. Needs a test before anything is switched on.
- **History rewrite** for the repository size: not approved (D-006); a proposal
  follows after pull request 7.
- **`dev`:** stays as it is for now (D-010).
- **A license for the project's own code:** there is none yet.

## Known problems

- **Tank build (Beta), measured on 17 December** (`tests/reference/README.md`, "The tank case"):
  the search misses a set that is 21 TPS better by its own estimate and 20 TPS better in the
  simulator; the estimate ranks two hand-built sets the wrong way round by 29 TPS; and survival
  above a floor counts as nothing. None of this is fixed yet: the reference character
  `tank-raid-hard` records it so that a fix shows as a change.
- **Which weights a healer's character uses is decided in `src/App.tsx`** (lines around
  "scenarioSpec"), not in `src/lib/`. `tests/reference/evaluate.ts` repeats that logic. It should
  move to one function in `src/lib/` in the clean-up pull request.
- **`README.md` is out of date** (says tanks and raid items are not covered).
- **158 open issues,** 136 of them repeats of "Stat weights held back" opened by the
  automation.
- **`atlasloot.yml` does nothing** until the `CURSEFORGE_API_KEY` secret exists.
