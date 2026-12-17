# Status

Where the project stands, what is next, what is open. Updated every session.

## Now (18 December 2026)

The channel unlock shows only the painted group in `public/party.webp`. Its four seconds start on load. If loading fails, the switch still works without a greeting.

Owner-approved DPS batch of 17 December: ten held files on engine 90ac634298 were activated by exact digest. Future large changes still require review. The previous Fire Mage preset plan won both simulation comparisons. Keep a baseline candidate in future searches.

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
| 4 | Pull-request check, ESLint; then the proposal for protecting `main` | Merged; protection not switched on |
| 5 | Small clean-ups: `tsconfig.tsbuildinfo` out, animation components out of `App.tsx`, storage keys in one place, a healer's weights decided in `src/lib/` | Merged |
| 6 | `scoring.ts` split by concern behind the same API | Merged |
| 7a | Dependabot, Actions pinned to commits, `THIRD_PARTY_NOTICES.md`, one issue for held weights instead of a new one per run | Open |
| 7b | The simulator binary no longer committed | Not started: needs a decision, see below |

Later: measurement provenance per value shown in the lists; three or four browser
smoke tests.

## Open decisions

- **Protecting `main`:** how the data workflows keep pushing. Findings and options in
  `docs/working-model.md`. Needs a test before anything is switched on.
- **Where the simulator binary should live.** It cannot be fetched from WoWSims by
  commit: their deployment repository (`wowsims/pages-deploy`) keeps a single commit and
  overwrites it on every deploy (checked 17 December 2026), so yesterday's binary is gone
  upstream. Options: (a) `engine.yml` uploads each binary as a release asset of this
  repository, named by the WoWSims commit, and every build downloads it by that name and
  checks its hash; (b) build the binary from the WoWSims source at the commit, in the
  workflows (slow, needs Go); (c) keep committing it. Recommended: (a). It touches every
  workflow and the local setup, so it is its own pull request and wants a trial run first.
- **History rewrite** for the repository size: not approved (D-006). It only pays off
  after the binary is out; a proposal follows then.
- **The 136 older "Stat weights held back" issues** can be closed once the single
  issue exists: each is superseded by the next run's. Closing them is the owner's call.
- **`dev`:** stays as it is for now (D-010).
- **A license for the project's own code:** there is none yet.
- **The scheduled agent task "WoW gear planner daily update"** still rebuilds data and pushes to
  `main` itself, and may change tests to fit new data. `engine.yml` has taken over the rebuild.
  Proposal: narrow the task to its checks (`docs/data-sources.md`, "When what is fetched").

## Known problems

- **Ten builds run on old stat weights** because their new measurements were held back and
  nobody accepted or rejected them: Enhancement Shaman, four Mage builds, both Retribution
  builds, Combat BS Rogue, Destruction Warlock, Fury Warrior (issue 193, 17 December). Some
  gaps are large (Enhancement hit rating 5.2 in use, 7.29 measured). Each needs a look and
  then "accept" or a reason why not.
- **The test runner has known vulnerabilities** (`npm audit`: vitest 3 through `tinypool` and
  `@vitest/mocker`, two rated critical). Development only, nothing of it ships to the site. The
  fix is vitest 5, a breaking upgrade: its own pull request.
- **93 lint warnings** in the existing code, mostly unused variables and `any`; 22 are React
  Hooks findings worth reading one by one.
- **Tank build (Beta):** the estimate ranks two plans the wrong way round, probably
  because expertise has no cap in the score (not yet proven). A plan
  with 10.4% expertise is estimated 33 above one with 7.7% and simulates 16 TPS below it
  (`tests/reference/README.md`, "The tank case"). Also open: stat weights measured on the
  pre-raid preset mislead for raid gear (Fury too, see the held weights), and survival above
  a floor counts as nothing.
- **158 open issues,** 136 of them repeats of "Stat weights held back" opened by the
  automation.
- **`atlasloot.yml` fails visibly** until the `CURSEFORGE_API_KEY` secret exists.

### Developer News
Open News with the channel switch unlocked, or use the dev build. Check the
snapshot timestamp before interpreting results. A failed daily deployment leaves
the previous report online. Check Actions directly for failure logs.

### Appearance
Themes selects Forever (default) or Classic Forum, persisted locally via STORAGE.theme. The original generated gryphon ornament is decorative. Keep item quality colours and navigation order the same across themes. The party portrait uses public/party.webp with the prior SVGs as a fallback.

DPS list estimates show a compact disclosure with separate effect, weapon and weight dates. Missing, stale and held measurements remain visible when collapsed. Simulator results are separate from this status.
