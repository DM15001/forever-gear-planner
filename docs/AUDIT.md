# Forever Gear Planner: foundation audit, Phase 0

Taken on 17 December 2026 at commit `add22360` (branch `main`). Analysis only: this branch changes no code,
data or workflow. Every number below was read from the repository or the GitHub API on that day.

Repository: https://github.com/DM15001/forever-gear-planner. Live site: GitHub Pages from `main`; a test copy
under `/dev/` from the branch `dev`.

## 1. The architecture as it is

### Stack

- Vite 7, React 19, TypeScript 5.9 in strict mode (`strict`, `noUnusedLocals`, `noUnusedParameters`), vitest 3.
- Three runtime dependencies: `react`, `react-dom`, `@fontsource/cinzel`. No router, no state library, no CSS
  framework, no backend. `npm audit` reports 0 vulnerabilities.
- Static site. State lives in React state and `localStorage`. The WoWSims simulator runs in the browser as
  WebAssembly inside a web worker (`public/sim/lib.wasm.gz`, 6.2 MB).

### Layout and size

| Area | Files | Code lines | What it holds |
|---|---|---|---|
| `src/lib/` | 35 | 6,211 | Domain logic as pure functions: scoring, plan, farm, loot, roster, storage, tank, enchants |
| `src/lib/sim/` | 16 | 2,683 | Simulator request building, worker client, plan refinement, healing rotations |
| `src/components/` | 34 | 9,016 | React components, one per tab or panel |
| `src/App.tsx` | 1 | 1,358 | App shell, state, tab routing, plus theme menu, channel switch and three decorative animation components |
| `src/styles.css` | 1 | 10,263 | All styles, both themes |
| `src/specs/` | 35 | JSON | One file per build: 32 damage, 2 healer, 1 tank |
| `src/config/` | 11 + 3 folders | JSON | Hand-kept or imported: sources, what is not available, tier sets, guides, drop rates |
| `src/data/` | 13 + folders | JSON | Generated: items (3.6 MB), enchants, zones, measured weights and values, news |
| `scripts/` | 17 + 3 folders | 3,498 | Data build, measurements, preset import, reports, Warcraft Logs queries |
| `.github/workflows/` | 9 | 1,065 | Deploy, simulator updates, measurements, imports |

### Data flow

```mermaid
flowchart LR
  W[wowsims.com build<br/>pages-deploy] -->|engine.yml, every 30 min| B[scripts/build-data.mjs]
  B --> D[src/data/*.json<br/>public/sim/*]
  P[WoWSims presets] -->|presets.yml| S[src/specs + scripts/builds]
  D --> M[measure.yml / weights.yml / weapons.yml]
  S --> M
  M --> V[src/data/weights, simValues, weaponValues]
  C[src/config<br/>hand-kept sources] --> G
  D --> G[src/lib/gameData.ts<br/>loadGameData]
  V --> G
  G --> SC[src/lib/scoring.ts<br/>scoreSet, slotCandidates, planWithCost]
  SC --> PL[src/lib/plan.ts]
  PL --> UI[src/components]
  UI --> SIM[src/lib/sim + web worker<br/>WoWSims WASM]
  SIM --> UI
  UI <--> LS[(localStorage)]
```

- **Dependency direction is clean:** nothing in `src/lib/` imports from `src/components/`.
- **Scoring is the hub:** 33 files import `src/lib/scoring.ts`.
- **Two kinds of numbers:** the fast estimate (stat weights plus measured values for effects, set bonuses and
  weapons) drives lists and the automatic plan; the in-browser simulator gives the real number on request and
  can refine a plan (`src/lib/sim/live.ts`).

### Automation

| Workflow | Trigger | Pushes to `main` | Runs tests |
|---|---|---|---|
| `pages.yml` | push to `main` | no | yes, before deploying |
| `dev.yml` | push to `dev` | no | yes |
| `engine.yml` | every 30 min, nightly, manual | yes | yes; on failure nothing is committed and an issue is opened |
| `presets.yml` | started by `engine.yml`, manual | yes | yes |
| `measure.yml`, `weights.yml`, `weapons.yml` | started by `engine.yml`, chained, manual | yes | yes |
| `atlasloot.yml` | weekly, manual | yes | yes (inactive: the `CURSEFORGE_API_KEY` secret is not set) |
| `wcl.yml` | manual | no | no (read-only queries) |

Of 1,497 commits, 1,043 are by `github-actions[bot]`. In the last seven days: 102 queue updates, 60 simulator
updates, 151 measurement commits.

## 2. Strengths worth keeping

1. **Domain logic is separate from the UI and pure.** `src/lib/` has no React and no DOM.
2. **Builds are configuration.** A new build is a JSON file in `src/specs/` plus a preset; the tank build needed
   one new module (`src/lib/tank.ts`), not changes across components.
3. **253 unit tests in 21 files (2,901 lines)**, all on `src/lib/`. They run before every deploy and inside
   every workflow that writes data.
4. **The data pipeline protects itself.** A simulator update that fails the tests is not committed; stat weights
   that move too far are held back for a person to look at (`scripts/build-weights.mjs`).
5. **Measured values carry some provenance already:** an input hash, the date, the iteration count and a note
   in each file under `src/data/weights/`, `simValues/` and `weaponValues/`; `src/data/measurementStatus.json`
   says per build whether its numbers are current.
6. **The simulator on the site is the one wowsims.com runs**, checked every 30 minutes, so "Simulate" gives the
   same number for the same input.
7. **Minimal dependencies.** Nothing to migrate, little to break.
8. **Sources are attributed.** `README.md` names every third-party source and its license; hand-kept sources in
   `src/config/sources.manual.json` each say where they were checked.

## 3. Technical debt

| # | Finding | Where | Evidence |
|---|---|---|---|
| D1 | Repository history is about 900 MB | `public/sim/lib.wasm.gz` | 197 versions of the binary take 882 MB of the 901 MB pack. Everything else is under 20 MB. |
| D2 | One stylesheet for everything | `src/styles.css` | 10,263 lines, 212 versions |
| D3 | The app shell does too much | `src/App.tsx` | 1,358 lines, 19 `useState`, 12 `useEffect`; about 600 of the lines are three decorative animation components |
| D4 | Large components mix logic and view | `UpgradesTab.tsx` 1,182, `SimSetupTab.tsx` 898, `Sim.tsx` 766, `PlanTab.tsx` 709, `ContentPicker.tsx` 688, `GroupFarm.tsx` 574 | No component has a test |
| D5 | `scoring.ts` holds seven concerns | `src/lib/scoring.ts`, 960 lines | Availability, source filter, PvP ranks, tier sets, enchants, set scoring, candidates and the optimizer in one file |
| D6 | No linter | repository root | No ESLint config; only `tsc` checks code |
| D7 | A build artifact is tracked | `tsconfig.tsbuildinfo` | Changes on every `tsc -b` and has to be reset before each commit |
| D8 | Storage keys are scattered and unversioned | 8 files touch `localStorage` | 18 keys under three naming schemes (`forever-gear-planner.*`, `fgp.*`, `fgp-*`); only `src/lib/storage.ts` migrates |
| D9 | Six components read data files directly | `CharacterSheet`, `ContentPicker`, `GroupFarm`, `MeasuredNote`, `NewsTab`, `SimSetupTab` | Imports from `../data` or `../config`, against the project's own rule |
| D10 | Automation issues pile up | GitHub issues | 158 open; 141 opened by the bot, 136 titled "Stat weights held back" for the same handful of builds |

## 4. Risks for future changes

1. **Nothing guards `main` structurally.** No branch protection, no pull-request check, zero pull requests in
   the repository's history. A broken commit does not deploy (`pages.yml` tests first), but it lands in `main`,
   where the bots build on it.
2. **Plan results are not pinned.** The tests check rules (a ring is not planned twice, a floor is held), not
   outcomes. A change to scoring can silently change every character's plan. This week's tank work showed it:
   the estimate ranked a set 83 TPS ahead that the simulator had 10 TPS behind.
3. **The estimate and the simulator can disagree without a signal** while a build's values are unmeasured or
   stale. The page says so in a notice; the lists still show numbers with the same confidence.
4. **Bots and people write to the same branch.** Hand changes meet a data commit every few minutes; merge
   conflicts in `src/data/measureQueue.json` have happened.
5. **The optimizer is a local search:** greedy single-slot steps (up to 60 rounds), two-slot swaps over the top
   candidates, and one restart per obtainable item set (`planWithCost` in `src/lib/scoring.ts`). It has no known
   failing case on record, and no test that would find one.
6. **Knowledge sits in chat history, not in the repository.** Working rules (tabs, never run a formatter, how
   to verify a deploy, what belongs in the changelog) exist only partly in `SPEC.md`.
7. **Cloning costs 900 MB** for every agent, CI job and contributor, and grows by about 4.5 MB per simulator
   update.

## 5. Missing documentation

- **`README.md` is out of date.** It says "The other healers and tank specs are not covered. Raid items are
  not in the data." Protection Warrior has been live since 15 December, and raid items are in the data. Its
  build table lacks the Protection Warrior.
- **No `AGENTS.md`.** The only agent rules are four lines at the end of `SPEC.md`, and one of them still names
  `enhancement-shaman.json` as the single spec file.
- **No architecture document.** The data flow above is not written down anywhere.
- **No roadmap in the repository.** `SPEC.md` mixes the original v1 plan, done milestones and the tank plan.
- **Workflows are documented only in their own header comments** (good ones), with no overview of who starts
  whom.
- **No list of storage keys** and what each one holds.

## 6. Missing tests and checks

- **No pull-request workflow, no lint, no format check.**
- **No reference characters:** nothing asserts "this character with these settings gets this plan".
- **No simulator regression test** against fixed inputs, although `scripts/presets/sim.mjs` can run the engine
  in Node.
- **Untested modules in `src/lib/`:** `gameData.ts` (314 lines), `storage.ts` (133), `group.ts` (130),
  `sim/client.ts` (201), `sim/refineJob.ts` (102), `sim/sheetHit.ts` (74).
- **No component or browser tests.** Import, save, share link and "Simulate" are only checked by hand.
- **Scripts are mostly untested:** of 17 scripts only the measurement queue has a test file of its own
  (`src/lib/measureQueue.test.ts`).

## 7. Proposals

### P0: agree on the working model

- **PR-1 (this report).** Decide the three open questions in section 8 before anything else.

### P1: documentation and a safety net

- **PR-2: `AGENTS.md`, `docs/ARCHITECTURE.md`, `docs/ROADMAP.md`, `README.md` brought up to date.** `SPEC.md`
  stays as history with a note at the top pointing to the new files. Risk: none to the product.
- **PR-3: pull-request check.** One workflow on `pull_request`: `npm ci`, `npm test`, `npm run build` (which
  already runs `tsc --noEmit`). ESLint with the recommended TypeScript and React Hooks rules only, as warnings
  first. Risk: low.
- **PR-4: reference characters.** Six to eight saved characters (one per role and weapon setup, including the
  tank export from 15 December) with their expected plan and estimate stored as snapshots, plus a script that
  simulates each plan and stores TPS, DPS or HPS. A change to scoring then shows as a readable diff. Risk:
  snapshots change with every data update, so they must be regenerated by the data workflows, not by hand.

### P2: structure, step by step

- **PR-5: `tsconfig.tsbuildinfo` out of the repository** and into `.gitignore`. Risk: none.
- **PR-6: move the three decorative animation components out of `App.tsx`** into their own file. No logic change; `App.tsx`
  drops to about 750 lines.
- **PR-7: split `scoring.ts` by concern behind an unchanged public API** (`availability`, `filter`, `sets`,
  `enchants`, `candidates`, `optimize`, re-exported from `scoring.ts`). Only after PR-4, so the snapshots prove
  the results did not move.
- **PR-8: split `styles.css`** by tab into files imported from one entry. Check with before and after
  screenshots; no visual change intended.
- **PR-9: measurement provenance.** Add to each measured file the simulator commit, the preset name and the
  standard error per value; show "measured / estimated / stale" per number in the lists, not only in a notice.
- **PR-10: three or four Playwright smoke tests** (page loads, example character loads, plan appears, share
  link round-trips). The simulator run stays out: it is slow and already covered in Node.
- **Repository size: analysis is done (D1); the fix is a decision.** Options: (a) stop committing the binary
  and fetch it at build time from the WoWSims deployment by commit hash, which stops the growth but keeps the
  900 MB of history; (b) the same plus a one-time history rewrite, which brings the repository to about 20 MB
  and invalidates every clone and commit hash. Git LFS would move the problem, not solve it.

### P3: hygiene

- **Dependabot** for npm and Actions, weekly, grouped.
- **Pin Actions to commit hashes** (7 first-party `actions/*` on major tags, 38 uses, plus one local action from the WoWSims checkout).
- **`THIRD_PARTY_NOTICES.md`** from the README's credits section; add a license file for the project's own
  code (there is none).
- **Issues:** make the "held back" check update one open issue per build instead of opening a new one each
  run, then close the 136 duplicates after reading them. The 16 issues under the owner's account and the one user report
  stay open and get labels.
- **One module for storage keys** with a version each.

## 8. Open decisions (not guessed)

1. **"No direct commits to `main`" against the data bots.** The bots pushed to `main` 333 times in the last seven days.
   Proposal: pull requests for every change by a person or coding agent; the data workflows keep pushing
   directly, and only they. Needs branch protection with a bypass for the Actions bot, which is a repository
   setting for the owner to change.
2. **Review.** There is one maintainer. Proposal: the check must pass and the owner merges; the implementing
   agent never merges its own pull request.
3. **Formatting.** The code uses tabs and was never run through a formatter. Proposal: no Prettier pass; an
   `.editorconfig` and ESLint only. A one-time reformat would touch every file and bury the history.
4. **History rewrite for the repository size** (option b above): yes or no.
5. **Live-first workflow.** Until now changes went to `main` and then to `dev`. With pull requests, `dev`
   could become the preview of an open pull request instead. To be decided.

## 9. Where this differs from the reviewer's plan

- **Order:** reference characters (PR-4) come before any refactoring, and before most documentation polish,
  because they are what makes the later steps safe.
- **`App.tsx`:** the cheap win is moving the decorative components out, not introducing hooks and state layers.
- **Beam search:** not proposed. First the reference characters have to show a case where the current search
  loses to the simulator because of the search and not because of the estimate.
- **Git LFS:** not recommended; see the repository size options.
- **Browser tests:** kept to smoke tests, after the unit-level safety net.
