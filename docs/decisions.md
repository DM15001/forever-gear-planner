# Decisions

Append-only. One entry per decision: what, why, what was rejected. If a
decision is reversed, add a new entry that refers to the old one; do not edit
history. Agents read this so they do not re-open settled questions.

D-001 to D-011 were taken by the owner on 17 December 2026, after the
foundation audit (`docs/AUDIT.md`) and an independent review of it.

## D-001 Changes by people and agents go through pull requests (2026-12-17)

- **Why:** Until now every change went straight to `main`, with no check in between and
  no record of why. A pull request gives each change a description, a check run and a
  point where the owner says yes.
- **Replaces:** the earlier habit "change on `main`, then fast-forward `dev`".

## D-002 The data workflows keep pushing to `main` directly, for now (2026-12-17)

- **Why:** They pushed 333 times in the seven days before the audit (simulator updates,
  presets, measurements). Pull requests for those would stall the pipeline. Each of them
  runs the tests before it commits.
- **Which ones:** listed in `docs/working-model.md`. No other writer pushes to `main`.

## D-003 The owner reviews and merges; no agent merges its own work (2026-12-17)

- **Why:** One maintainer. The check must pass and he decides.

## D-004 No formatter run over the code base (2026-12-17)

- **Why:** The code uses tabs and was never formatted by a tool. One pass would touch
  every file and bury the history.
- **Rejected:** Prettier.

## D-005 ESLint comes in, without blocking on existing warnings at first (2026-12-17)

- **Why:** Only the TypeScript compiler checks the code today.
- **Scope:** the recommended TypeScript and React Hooks rules. Part of the pull-request
  check, which is a later pull request.

## D-006 No rewrite of the git history (2026-12-17)

- **Why:** It invalidates every clone and commit hash. Not approved.
- **Open:** a separate proposal for or against, after the simulator binary is no longer
  committed. The decision stays with the owner.

## D-007 Git LFS is not the default answer to the repository size (2026-12-17)

- **Why:** The size comes from 197 versions of one binary. LFS would move them, not
  remove the cause.

## D-008 No rewrite of the application or its architecture (2026-12-17)

- **Why:** The domain logic is already separate from the interface and tested. The stack
  (React, Vite, TypeScript, vitest) stays. Improvements are small steps, each behind
  regression tests.
- **Rejected:** another framework, a backend, a state library, a new folder layout.

## D-009 The repository is tool-neutral (2026-12-17)

- **Why:** The owner wants to be able to continue with any AI tool. `AGENTS.md` is the
  single rulebook; `CLAUDE.md` only imports it; everything an agent needs to know is in
  plain files under `docs/`.

## D-010 `dev` stays the preview of the test copy, for now (2026-12-17)

- **Why:** It works and people use the `/dev/` copy.
- **Open:** whether it becomes the preview of open pull requests. To be looked at later.

## D-011 Reference results are accepted by a person, never by a workflow (2026-12-17)

- **Why:** The reference characters are there to make a change in results visible. If a
  workflow rewrote them, a wrong plan would become the expected plan unnoticed.
- **How:** `tests/reference/README.md`.

## D-012 WoWSims measures combat, the planner compares choices (2026-12-17, owner)

Use the Forever engine where it supports the mechanic. The planner searches
within personal constraints and explains the cost of alternatives. Estimates
screen candidates. Compare complete sets with the same fight and report
uncertainty. A comparison cannot certify a global optimum. Changing gear is
the player's choice. Start with damage builds.
