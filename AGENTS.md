# Forever Gear Planner

This file is the single rulebook for every AI coding agent on this project,
whatever tool or model. `CLAUDE.md` only imports it.

A gear planner for World of Warcraft: Forever. Static site built with Vite,
React and TypeScript, published on GitHub Pages. Game data, builds and the
simulator come from WoWSims; the planner scores gear with measured numbers
and checks plans with the same simulator in the browser.

The owner decides on features, architecture and what the numbers should
mean. Agents write the code. He does not review code line by line, so the
rules and checks below are what keeps the project stable. Follow them exactly.

## Start of every session

1. Read `docs/status.md`: where the project stands, what is next, what is open.
2. Read `docs/decisions.md`, so you do not re-open a settled question.
3. Read the file headers of the code you will touch, and `docs/data-sources.md`
   before you touch anything under `src/data/`, `src/config/`, `public/sim/` or `scripts/`.
4. Plan before you edit. One change, one pull request.

Branches are named `feat/<slug>`, `fix/<slug>`, `docs/<slug>`, `test/<slug>` or
`chore/<slug>`. A change of more than about 400 lines of hand-written code is split.

## Commands

| Task | Command |
|---|---|
| Install | `npm ci` |
| All unit tests (3 to 4 minutes) | `npm test` |
| One test file | `npx vitest run src/lib/tank.test.ts` |
| Lint (findings are warnings for now) | `npm run lint` |
| Type check and build | `npm run build` |
| Run the site locally | `npm run dev` |
| Reference characters: compare with what was accepted | `npm run reference` |

Before every pull request: `npm test`, `npm run build` and `npm run reference`. The same
runs on every pull request (`.github/workflows/pr.yml`). Do not add lint warnings: new code is clean.

## Architecture rules

1. Domain logic lives in `src/lib/` as pure functions. Nothing there imports React,
   touches the DOM or imports from `src/components/`.
2. A build is configuration: one file in `src/specs/`. What only one class or role
   needs goes into the spec file or a module of its own (`src/lib/tank.ts`), never
   into `if (spec.id === ...)` in shared code.
3. Components show state and call `src/lib/`. No game data and no game rules in a
   component: no item ids, stat formulas or thresholds.
4. Scoring, plan and farm functions have unit tests. A change to them comes with a test.
5. Numbers the simulator can measure are measured, not estimated by hand. Defaults
   stay as close to wowsims.com as possible: people compare with it.
6. Saved data in the browser (`localStorage`) is never broken. A changed shape is
   migrated in `src/lib/storage.ts`, and old share links keep working.
7. No new dependency, framework, backend or state library without the owner's yes.

## Hard rules

- Never push to `main` and never force-push. Changes by a person or an agent reach
  `main` through a pull request. The data workflows listed in `docs/working-model.md`
  are the only writers that push directly.
- Never merge a pull request unless the owner tells you to merge that one.
- Never rewrite git history (no rebase of pushed commits, no filter-repo) and never
  change repository settings. Propose, and wait.
- Never weaken, skip or delete a test to make it pass. If a test looks wrong, stop
  and tell the owner.
- Never accept new reference results (`npm run reference -- --accept`) on your own.
  Show the diff, explain it, and wait for the owner's yes. See `tests/reference/README.md`.
- Never edit generated files by hand. The list is in `docs/data-sources.md`. To change
  what they hold, change the script that writes them or the hand-kept file it reads.
- Never run a formatter over the code base. Tabs for indentation; follow the file you are in.
- Never cancel or re-run a measurement workflow that is in progress.
- Never put a secret in the repository, a commit message, a workflow input or a log:
  no tokens, keys or passwords. Keys live in repository secrets only.
- Never scrape Wowhead, CurseForge, Warcraft Logs or a Blizzard site in bulk, and never
  work around a bot check. Use the APIs and files named in `docs/data-sources.md`.
- Never add Blizzard artwork, screenshots, logos or copyrighted characters. Item icons
  load from Blizzard's and Wowhead's image servers at run time; own graphics are drawn
  for this project.
- Workflow logs are public. Scripts that read Warcraft Logs print no player, guild or
  server names.
- A change to scoring, the optimizer or the simulator request is its own pull request.
  A refactoring pull request changes no result: the reference characters prove it.
- Build only what was asked for. No speculative options or abstractions.
- A bug fix starts with a test that fails because of the bug.
- If the same fix has failed twice, stop and report. Do not try a third variation.
- Everything in the repository is in English: code, comments, docs, commit messages,
  texts on the site.
- Keep the project tool-neutral (D-009). Every rule, decision and piece of project
  knowledge lives in a plain file that any AI tool reads: this file or `docs/`. A feature
  of one tool may enforce or shorten a rule, but is never the only place it exists.
- One fact, one place. Do not restate a decision or a data source in a second file;
  link to it. If two files disagree, stop and tell the owner.

## When the site changes

- Every change a visitor can notice gets an entry in the planner's changelog: the
  "Gear Planner" section of the newest day in `src/data/news/<year>-<month>.json`. The
  file's `_comment` says what never goes in there. Follow it.
- A change to the interface also updates the tour (`src/components/Tour.tsx`) and the
  FAQ (`src/components/FaqTab.tsx`), and every button or text that points to a step
  that moved.
- After a merge, "live" means the "Deploy to GitHub Pages" run for that commit finished
  successfully. Check it before you say so.

## Definition of done

- `npm test`, `npm run build` and `npm run reference` are green, or the reference diff
  is explained in the pull request and waits for the owner.
- New logic has tests, and each test fails when the logic is wrong.
- `docs/status.md` is current. Decisions are appended to `docs/decisions.md`.
- A new or changed data source is described in `docs/data-sources.md`.
- The pull request follows `.github/pull_request_template.md`: what changed, which
  files, risks, tests run, and any change in results.

## Where things live

| Path | Purpose |
|---|---|
| `docs/status.md` | Where the project stands, what is next, open decisions. Updated every session. |
| `docs/decisions.md` | Append-only log of decisions with reasons. |
| `docs/working-model.md` | Pull requests, who may write to `main`, the GitHub settings this needs. |
| `docs/data-sources.md` | Where every piece of data comes from, who writes it, and how it is refreshed. |
| `docs/architecture.md` | How it is built: layers, the two kinds of numbers, the search, storage. |
| `docs/roadmap.md` | What is built, planned and deliberately left out. |
| `docs/AUDIT.md` | The foundation audit of 17 December 2026. |
| `THIRD_PARTY_NOTICES.md` | Every outside source and its license. |
| `SPEC.md` | The original plan and milestones. History; not current. |
| `src/lib/` | Domain logic: scoring, plan, farm, loot, storage, tank, simulator requests. |
| `src/components/`, `src/App.tsx`, `src/styles.css` | The interface. |
| `src/specs/` | One file per build. |
| `src/config/` | Hand-kept and imported data. |
| `src/data/`, `public/sim/` | Generated data and the simulator. Never edited by hand. |
| `scripts/` | Data build, measurements, imports, reports. |
| `tests/reference/` | Reference characters and their accepted results. |
| `.github/workflows/` | Deploy, simulator updates, measurements. |

## Working with the owner

- Explain changes in terms of what the planner does differently, not lines of code. Be brief.
- Ask when a decision affects what a number means, what data is trusted, money or
  repository settings. Otherwise decide and log it in `docs/decisions.md`.
- Say plainly what was measured, what is an estimate and what you could not check.
