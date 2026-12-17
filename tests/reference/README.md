# Reference characters

Eight characters with fixed gear and settings, and what the planner made of each
when a person last looked: the plan, the estimate, and what the simulator said.
They exist so that a change to scoring, the search or the data shows up as a
readable difference instead of going unnoticed.

## What is here

| Folder | Holds | Written by |
|---|---|---|
| `characters/` | The input: a character as the site saves it, with its content choice. Never changes unless a person edits it. | By hand |
| `accepted/` | The plan and estimate a person accepted, with the data version they were accepted on. | `npm run reference -- --accept`, on the owner's yes only |
| `simulated/` | What the simulator measured for the worn gear, the plan and the known sets, with the simulator version and iteration count. | `npm run reference -- --simulate`, by hand |
| `evaluate.ts` | How a character is turned into a result. | |
| `reference.test.ts` | Rules that hold whatever the data says. Part of `npm test`. | |

## The characters

| Id | What it is | What it is there to catch |
|---|---|---|
| `tank-raid-hard` | Protection Warrior, real gear, Raid gear profile, hit, expertise and 350 Defense as hard limits | Hard requirements, threat as the measure, set bonuses that count for requirements, the ranking case below |
| `tank-standard` | The same warrior with the default Standard profile | Requirements as penalties |
| `healer-holy-priest` | Holy Priest, real gear, tank healing | Healing per second, scenario weights, Prayer of Mending |
| `enhancement-fresh` | Enhancement Shaman from empty gear, default content | A plan from nothing, melee hit cap, weapons valued as a whole |
| `fury-raid` | Fury Warrior in the WoWSims preset gear, every raid open | Dual wield, raid set bonuses, an already well geared character |
| `mage-fire-strict` | Fire Mage from empty gear, no crafting, reputations, PvP or raids | Spell hit cap, a narrow content choice |
| `hunter-mm-onyxia` | Marksmanship Hunter in the preset gear, only Onyxia's Lair open | Ranged weapons, one raid |
| `rogue-tier-minimum` | Combat Rogue from empty gear, four dungeon set pieces asked for, PvP gear to rank 10 | Forced set pieces, PvP ranks, unique weapons |

The two real characters are stored without their names.

## The commands

```
npm run reference                          compare every character with what was accepted
npm run reference -- tank-raid-hard        one character
npm run reference -- --out now.json        also write today's results to a file
npm run reference -- --against base.json   compare with such a file instead
npm run reference -- --accept <id>         make today's result the accepted one
npm run reference -- --simulate <id>       run the simulator and store the numbers
```

It takes about 40 seconds. `--simulate --all` takes about 8 minutes.

## Reading the output

- **unchanged:** the plan and every number are what was accepted.
- **CHANGED … the code did this:** the result differs and the data is byte for byte the
  data it was accepted with (the `inputs` hash matches). Only the code can have done it.
  The command exits with 1.
- **drifted:** the result differs and the data moved since. That is normal: item data
  and measured values change several times a day. It is listed, with the old and new
  simulator version, and does not fail.

## Rules

1. **Nothing is accepted automatically.** No workflow runs `--accept`. The data
   workflows update measured values; they never touch `accepted/` (D-011).
2. **An agent does not accept on its own.** It shows the difference in the pull
   request, says why it is right, and the owner decides. The accepted files change in
   that pull request, so the change is a readable diff of item names and numbers.
3. **To see what a code change does while the data keeps moving,** compare the two
   versions of the code on the same data: on `main`, `npm run reference -- --out base.json`;
   on the branch, `npm run reference -- --against base.json`. Every line it prints is the
   change's doing.
4. **A drift is accepted from time to time,** by the owner, so that the accepted plans
   stay close to what the site shows. Before that, read the lines: a drift can also be a
   wrong measurement.
5. **Simulated numbers belong to one simulator version and one plan.** Each file names
   both. They are not compared automatically; they are the record of how far the
   estimate was from the simulator on that day.

`npm test` does not compare with the accepted results. It runs in the data workflows
too, and a plan that legitimately changes with new data must not stop them. It only
checks, for every character: every planned item can be had with the character's
content choice, two unique items are not planned together, and the plan does not
score below the gear already worn.

## The tank case

On 15 December 2026 the tank build's plan was compared with a set a player had put
together by hand. The estimate put the plan's set 83 TPS ahead; the simulator had it
10 TPS behind. `tank-raid-hard` carries both sets as `knownSets` ("planner-15-dec" and
"hand-built"), and the check does two things with them.

**Is the estimate wrong, or the search?** Both, measured on 17 December 2026
(WoWSims 90ac634298, 5,000 fights each, standard error 1.3 TPS):

| Set | Estimate | Simulator |
|---|---|---|
| Today's automatic plan | 822.1 | 2216.3 TPS |
| The plan of 15 December | 777.3 | 2162.2 TPS |
| The hand-built set | 772.9 | 2186.9 TPS |
| A climb from the hand-built set | 843.5 | 2236.3 TPS |

- **Scoring.** The estimate puts the plan of 15 December 4 ahead of the hand-built set;
  the simulator puts it 25 behind. On 15 December that gap was 93, because nothing was
  measured for the build yet (set bonuses, the shield's proc, weapons). Measuring closed
  most of it. What is left is most likely the stat weights, which are measured on the
  pre-raid preset and overvalue Strength and crit in raid gear.
- **Search.** Starting from the hand-built set and taking the single best swap of one
  slot until nothing improves reaches a set the automatic plan did not find: 21.4 better
  by the planner's own estimate and 20.0 better in the simulator, with every requirement
  held. The search stops in a local best.

**What the check records.** For `tank-raid-hard` the accepted result holds the estimate
of both known sets and the `searchGap`: the best such climb minus the plan, 21.4 today.
A change to the search that finds the better set brings it to zero or below, and that
shows as a change to accept. A change that makes it larger shows too.

**What the search was missing (found 17 December, later the same day).** The better set
differs from the plan in eight slots, and the first step towards it takes two swaps at
once: gloves and boots. On their own the better gloves break a hard requirement, so
among the single swaps they ranked 12th, and the pair search only looked at the best six
per slot. By threat alone they ranked first. The pair search now also takes, per slot,
the three best candidates by what they add before any requirement is counted
(`pairCandidates` in `src/lib/scoring/optimize.ts`). `tests/search/` holds the case with
made-up items, checked against an exhaustive search: it fails without the change.

**What that showed about the estimate.** With the change the plan's estimate goes from
822.1 to 855.5 and the search gap from 21.4 to -12: the search now beats the climb. The
simulator has the new plan at 2199.9 TPS, the old one at 2216.3: 16 lower, with 30 more
Stamina, 14 more Defense and less damage taken. So the search is now right about the estimate
and the estimate is wrong about this set. The likely cause, not yet proven: the new plan
carries 10.4% expertise against 7.7%, and the score has no cap for expertise (it has one
for hit), so every point counts at the build's highest weight. That is the next thing to
check, in the score, not in the search.

Not recorded as a failing test on purpose: the number depends on data that moves
daily, and a failing test in `npm test` would stop the data workflows.
