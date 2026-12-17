# Working model

How a change reaches the live site, who may write to `main`, and which GitHub
settings that needs. The decisions behind it are D-001 to D-003 and D-010 in
`docs/decisions.md`. The rules for agents are in `AGENTS.md`.

## The path of a change

1. **Branch** from `main`: `feat/…`, `fix/…`, `docs/…`, `test/…` or `chore/…`.
2. **One change per pull request.** A refactoring and a change in results are never
   in the same one.
3. **Before opening it:** `npm test` and `npm run build` pass locally.
4. **Open the pull request** with `.github/pull_request_template.md` filled in: what
   changed, which files, risks, tests run, and whether any result changes.
5. **The owner reads it and merges,** or tells the agent to merge that one. Nobody
   merges their own pull request unasked.
6. **After the merge** `pages.yml` tests, builds and publishes. The change is live when
   that run for the merged commit has finished successfully.

Every pull request is checked by `.github/workflows/pr.yml`, in two jobs:

- **check:** lint, unit tests, type check and build. It has to be green before a merge.
- **reference:** runs the reference characters on the base branch and on the pull
  request, on the same data, and compares. It is red when a plan or an estimate changes.
  Red here does not mean broken: it means "results change", the pull request has to say
  why, and the owner decides. It is never made a required check.

Lint findings are warnings for now (93 in the existing code on 17 December 2026) and
do not fail the check. New code adds none.

## Who must use a pull request

Everything a person or a coding agent changes:

- Code under `src/`, `scripts/` and `.github/`.
- Build files in `src/specs/` when changed by hand.
- Hand-kept data in `src/config/`.
- Documentation, `AGENTS.md`, `README.md`.
- The planner's own changelog entries in `src/data/news/`.

## Who may push to `main` directly

Only these workflows, all running as `github-actions[bot]` with the repository's own
token. Each runs `npm test` and `npm run build` before it commits and commits nothing
when they fail.

| Workflow | What it commits | Paths |
|---|---|---|
| `engine.yml` "Keep the simulator current" | The simulator and the data rebuilt from WoWSims | `public/sim/`, `src/data/`, `docs/item-changes.md`, `docs/items-to-check.md` |
| `presets.yml` "Read the WoWSims presets" | Builds brought in line with the WoWSims presets | `scripts/builds/`, `public/sim/template.*.json`, `src/specs/`, `src/data/` |
| `measure.yml` "Measure item effects and set bonuses" | Measured values | `src/data/simValues/`, `src/data/measureQueue.json`, `src/data/measurementStatus.json`, `docs/ranking-flags.md` |
| `weights.yml` "Measure stat weights" | Measured stat weights | `src/data/weights/`, queue and status files |
| `weapons.yml` "Measure weapons as a whole" | Measured weapon values | `src/data/weaponValues/`, queue and status files |
| `atlasloot.yml` "Refresh the AtlasLoot sources" | Imported item sources | `src/config/atlasloot/sources.json` |

The daily news entry (`src/data/news/`) is written by a scheduled agent session, not
by a workflow. It commits one data file and is treated like the data workflows.

`pages.yml`, `dev.yml` and `wcl.yml` commit nothing.

## The `dev` branch

`dev` is published as a test copy under `/dev/` by `pages.yml` and tested by `dev.yml`.
It stays as it is (D-010). A change that should be tried before it goes live can be
pushed to `dev` from its pull-request branch; `dev` is then reset to `main` after the
merge. Nothing reaches `main` from `dev` without a pull request.

## GitHub settings

Checked on 17 December 2026. **Nothing below has been changed**; these are findings
and a proposal for the owner.

### As it is

- `main` has no branch protection and the repository has no rulesets.
- All workflows that commit push with the built-in token (`github.token`).
- There has never been a pull request in this repository.

### What protecting `main` would need

The aim: no direct push by a person or an agent, while the data workflows keep working.

- **The built-in token cannot be exempted.** GitHub offers no way to put the Actions
  token on a ruleset's bypass list. A rule "changes need a pull request" on `main`
  would therefore stop every data workflow at its next push.
- **Ways for a workflow to keep pushing**, each to be tried on a test branch first:
  1. A deploy key with write access, added to the ruleset's bypass list; the committing
     workflows check out with that key. No extra account, scoped to this repository.
  2. A GitHub App owned by the owner, installed on this repository and put on the
     bypass list; workflows fetch a short-lived token for it.
  3. A personal access token of the owner in a repository secret. Simplest, but the
     token can do everything the owner can in the repository.
- **The owner's own bypass matters.** Coding agents push with the owner's credentials.
  If the repository admin role is on the bypass list, the rule does not stop an agent.
  The admin role should be able to bypass for pull requests only, or not at all.
- **Pushes from a workflow token do not start other workflows.** The chain today works
  because `engine.yml` starts the others with `gh workflow run`. A deploy key or App
  token would start `pages.yml` on push as well; the explicit starts then need a look so
  nothing runs twice.
- **The check to require is the job `check` of `pr.yml`,** not `reference`.

### Proposed order

1. Add the pull-request check. Done: `pr.yml`; the job to require is `check`.
2. Try option 1 on a throwaway branch with a copy of one data workflow.
3. Only then: a ruleset on `main` with "require a pull request", "block force pushes",
   the deploy key as the only bypass, and the check required. Switched on by the owner.

Until then the rule "no direct pushes by people or agents" is kept by `AGENTS.md`
and by habit, not by GitHub.
