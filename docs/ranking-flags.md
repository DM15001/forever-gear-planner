# Ranking flags

Items below item level 50 that are among a slot's 3 best for a build, starting from empty gear. Each is either
truly special or valued wrongly by the simulator: look at how its effect works before trusting it. Written by
`scripts/check-rankings.ts` after every measurement; do not edit by hand. An item that is fine goes into
`src/config/sim-issues.json` under "fine" and leaves this list; one that is wrong goes under "wrong" and is kept out of the lists.

- Oathbound Bracers (274599, rare 39, wrist): top 3 for 9 builds (Enhancement Shaman #3, Rogue: Combat SS #3, Rogue: Combat BS #3, …)
- Flurry Axe (871, epic 47, weapon): top 3 for 6 builds (Warrior: Fury (Pre-BiS) #1, Rogue: Combat SS #1, Rogue: Combat Venom #2, …); its effect is measured at up to 32.1
- Gloves of Holy Might (867, epic 42, hands): top 3 for 3 builds (Rogue: Combat BS #2, Rogue: Combat Venom #3, Rogue: Asn Muti #2); its effect is measured at up to 8.2
- Gloves of the Greatfather (17721, uncommon 38, hands): top 3 for 2 builds (Elemental Shaman #3, Druid: Balance #1)
- Gut Ripper (2164, epic 45, weapon): top 3 for 2 builds (Rogue: Combat BS #3, Hunter: Survival (melee) #2); its effect is measured at up to 8.5
- Precisely Calibrated Boomstick (2100, epic 48, ranged): top 3 for 1 build (Warrior: Fury (Pre-BiS) #1)
