// What a set of gear is worth, what could go in a slot, what a character can get, and the search for the best set.
// The parts live in ./scoring/; everything else imports from here, and this list is the module's public API.

export { CLOSED_REPUTATIONS, OPEN_RAIDS, OPEN_RAID_ICONS, RAID_REPUTATIONS, RAID_ZONES, notYetAvailable, openRaidOf, raidPatternOf, simUnsure } from './scoring/availability';
export { EMPTY_SLOT, type Gear, clash, pairedSlot, plannedGear, untangledPlan } from './scoring/gear';
export { type SetTotals, fitOf, scoreSet } from './scoring/score';
export { type SetChange, type SetStanding, TIER_SLOTS, isTierPiece, setChanges, setStandings, tierSets } from './scoring/sets';
export { DEFAULT_FILTER, EVERYTHING, PVP_RANKS, type SourceFilter, type SourceKindKey, battlegroundOf, filterKey, isObtainable, isRareRaidDrop, pvpRankOf, raidOf, reputationOf, usableSources } from './scoring/filter';
export { slotInUse } from './scoring/slots';
export { applicableEnchants, bestEnchantFor, carriedEnchant, enchantLeftOut, plannableEnchants } from './scoring/enchants';
export { type Candidate, type CandidateOptions, isUnmeasured, lockedSlots, oneRandomRoll, slotCandidates, withItem } from './scoring/candidates';
export { type PlanResult, planWithCost, suggestPlan } from './scoring/optimize';
