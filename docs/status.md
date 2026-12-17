# Status

Where the project stands, what is next, what is open. Updated every session.

## Now (17 December 2026)

- **Live:** 35 builds (32 damage, 2 healer, 1 tank as Beta), all three raids open in
  the data, the simulator in step with wowsims.com.
- **Foundation work has started.** The audit is in `docs/AUDIT.md`. Its decisions are
  D-001 to D-010 in `docs/decisions.md`.

## Foundation work, in order

| # | Pull request | State |
|---|---|---|
| 1 | Working model, agent rules, data sources | Merged |
| 2 | Reference characters and regression tests; the tank ranking case | Merged |
| 3 | `docs/architecture.md`, `docs/roadmap.md`, `README.md` brought up to date, storage keys documented | Merged |
| 4 | Pull-request check, ESLint; then the proposal for protecting `main` | Open |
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
- **The scheduled agent task "WoW gear planner daily update"** still rebuilds data and pushes to
  `main` itself, and may change tests to fit new data. `engine.yml` has taken over the rebuild.
  Proposal: narrow the task to its checks (`docs/data-sources.md`, "When what is fetched").

## Known problems

- **The test runner has known vulnerabilities** (`npm audit`: vitest 3 through `tinypool` and
  `@vitest/mocker`, two rated critical). Development only, nothing of it ships to the site. The
  fix is vitest 5, a breaking upgrade: its own pull request.
- **93 lint warnings** in the existing code, mostly unused variables and `any`; 22 are React
  Hooks findings worth reading one by one.
- **Tank build (Beta), measured on 17 December** (`tests/reference/README.md`, "The tank case"):
  the search misses a set that is 21 TPS better by its own estimate and 20 TPS better in the
  simulator; the estimate ranks two hand-built sets the wrong way round by 29 TPS; and survival
  above a floor counts as nothing. None of this is fixed yet: the reference character
  `tank-raid-hard` records it so that a fix shows as a change.
- **Which weights a healer's character uses is decided in `src/App.tsx`** (lines around
  "scenarioSpec"), not in `src/lib/`. `tests/reference/evaluate.ts` repeats that logic. It should
  move to one function in `src/lib/` in the clean-up pull request.
- **158 open issues,** 136 of them repeats of "Stat weights held back" opened by the
  automation.
- **`atlasloot.yml` does nothing** until the `CURSEFORGE_API_KEY` secret exists.
