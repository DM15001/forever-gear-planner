# Ranking flags

Items below item level 50 that are among a slot's 3 best for a build, starting from empty gear. Each is either
truly special or valued wrongly by the simulator: look at how its effect works before trusting it. Written by
`scripts/check-rankings.ts` after every measurement; do not edit by hand. An item that is fine goes into
`src/config/sim-issues.json` under "fine" and leaves this list; one that is wrong goes under "wrong" and is kept out of the lists.

- Flurry Axe (871, epic 47, weapon): top 3 for 5 builds (Warrior: Fury (Pre-BiS) #2, Rogue: Combat SS #1, Rogue: Subtlety Hemo #1, …); its effect is measured at up to 31.5
- Oathbound Bracers (274599, rare 39, wrist): top 3 for 3 builds (Rogue: Subtlety Hemo #3, Rogue: Hemo Seal Fate #3, Hunter: Survival (melee) #3)
- Gloves of Holy Might (867, epic 42, hands): top 3 for 2 builds (Rogue: Combat BS #2, Rogue: Combat Venom #3); its effect is measured at up to 7.8
- Precisely Calibrated Boomstick (2100, epic 48, ranged): top 3 for 2 builds (Warrior: Fury (Pre-BiS) #3, Hunter: Survival (melee weave) #3)
- Gut Ripper (2164, epic 45, weapon): top 3 for 1 build (Hunter: Survival (melee) #3); its effect is measured at up to 6.8
- Phantom Blade (7961, rare 49, weapon): top 3 for 1 build (Hunter: Survival (melee) #2); its effect is measured at up to 8.0
