import { tankArmorFits, tankFeasible, tankPenalty, tankStandings, withTankSetStats, type TankStanding } from './tank';
import { GEAR_SLOTS } from './constants';
import type { GameData } from './gameData';
import notAvailable from '../config/not-available.json';
import simIssues from '../config/sim-issues.json';
import unknownProcs from '../data/unknownProcs.json';
import zonesData from '../data/zones.json';
import quests from '../config/quests.json';
import tierSetsJson from '../config/tierSets.json';
import vendors from '../config/vendors.json';
import { addStats, type HitSummary, hitSummary, pieceStats, vendorCurrency, vendorReputation } from './stats';

/** Every raid the data knows: the simulator's zones, and the planner's own for raids WoWSims has no zone for yet. */
export const RAID_ZONES: { id: number; name: string }[] = [...(zonesData as { id: number; name: string; kind: string }[]).filter(zone => zone.kind === 'raid'), ...(notAvailable.ownRaidZones as { id: number; name: string }[])];
const RAID_QUESTS: Record<string, string> = quests.raidQuests;
const CLOSED_NPCS: Record<string, string> = notAvailable.npcs;
const CLOSED_ZONES: Record<string, string> = notAvailable.zones;
/** Factions that cannot be gained in the game yet: left out of every content choice, whatever was saved. */
export const CLOSED_REPUTATIONS: string[] = Object.keys(notAvailable.reputations);
/** Factions whose reputation is only gained inside one raid, with that raid's zone id: their rewards need the raid switched on. */
export const RAID_REPUTATIONS: Record<string, number> = Object.fromEntries(Object.entries(notAvailable.raidReputations as Record<string, number | string>).filter((entry): entry is [string, number] => typeof entry[1] === 'number'));
const CLOSED_TAGS: Record<string, string> = notAvailable.tags;
const CLOSED_ICON_WORDS = Object.entries(notAvailable.iconWords as Record<string, string>);
/** The raids that are open in the game, by zone id (src/config/not-available.json). The others stay "coming soon". */
export const OPEN_RAIDS: number[] = notAvailable.openRaids;
/** Artwork of raids that are open: such an icon no longer marks an item as out of reach. Pattern -> the raid's zone id. */
export const OPEN_RAID_ICONS: [RegExp, number][] = Object.entries(notAvailable.openRaidIcons as Record<string, string | number>)
	.filter((entry): entry is [string, number] => typeof entry[1] === 'number')
	.map(([pattern, zoneId]) => [new RegExp(pattern), zoneId]);
/** The raid an item's artwork belongs to, where that raid is open. */
export const openRaidOf = (icon: string | undefined): number | undefined => (icon ? OPEN_RAID_ICONS.find(([pattern]) => pattern.test(icon))?.[1] : undefined);
const RAID_PATTERN_TAGS = notAvailable.raidPatternTags as Record<string, string | number>;
/**
 * The raid an item's pattern comes from, for a crafted item: by its tag (the crafted class sets) or by the raid's
 * artwork as its icon. Such an item is made, not looted, but it counts only with that raid switched on.
 */
export function raidPatternOf(item: Item): number | undefined {
	const byTag = item.tag ? RAID_PATTERN_TAGS[item.tag] : undefined;
	if (typeof byTag === 'number') return byTag;
	return (item.sources ?? []).some(s => s.kind === 'crafted') ? openRaidOf(item.icon) : undefined;
}
const CLOSED_ITEMS: Record<string, string> = notAvailable.items;
/** Items whose effect has no known trigger rate in WoWSims (src/data/unknownProcs.json, from scripts/build-data.mjs). */
const UNKNOWN_PROCS: Record<string, string> = unknownProcs;
/** Items whose simulated value is known to be wrong (src/config/sim-issues.json, kept by hand). */
const WRONG_IN_SIM: Record<string, string> = simIssues.wrong;

/** True for an item whose simulated value cannot be trusted: no known trigger rate, or a known error in the simulator. */
export const simUnsure = (item: Item): boolean => Boolean(UNKNOWN_PROCS[item.id] || WRONG_IN_SIM[item.id]);

/** Why an item cannot be had in the game yet, or undefined when nothing is known against it. */
export function notYetAvailable(item: Item): string | undefined {
	if (CLOSED_ITEMS[item.id]) return CLOSED_ITEMS[item.id];
	if (WRONG_IN_SIM[item.id]) return `The simulator values this item wrongly: ${WRONG_IN_SIM[item.id]}`;
	if (UNKNOWN_PROCS[item.id]) return 'WoWSims does not know yet how often its effect triggers and counts it on every hit or cast, so the simulated value is far too high. It is kept out of the lists until WoWSims has the real rate';
	if (item.unreleased) return 'WoWSims does not list this item as released yet (later raids and events, old PvP ranks). If you can get it in the game, tell us';
	if (item.tag && CLOSED_TAGS[item.tag]) return CLOSED_TAGS[item.tag];
	const byIcon = item.icon && openRaidOf(item.icon) === undefined ? CLOSED_ICON_WORDS.find(([word]) => item.icon!.includes(word)) : undefined;
	if (byIcon) return byIcon[1];
	const sources = item.sources ?? [];
	if (sources.length === 0) return undefined;
	const closed = sources.map(source => (source.npcId ? CLOSED_NPCS[source.npcId] : undefined) ?? (source.kind === 'drop' && source.zoneId ? CLOSED_ZONES[source.zoneId] : undefined));
	return closed.every(Boolean) ? closed[0] : undefined;
}
import type { Character, Enchant, Faction, GearPiece, Item, ItemSource, SpecConfig, Stats } from './types';

export type Gear = (GearPiece | null)[];

const MAIN_HAND = GEAR_SLOTS.findIndex(s => s.key === 'mainHand');
const OFF_HAND = GEAR_SLOTS.findIndex(s => s.key === 'offHand');
const RANGED = GEAR_SLOTS.findIndex(s => s.key === 'ranged');
/** Slots that come in pairs; a unique item can only sit in one of them. */
const PAIRED: Record<number, number> = { 10: 11, 11: 10, 12: 13, 13: 12, [MAIN_HAND]: OFF_HAND, [OFF_HAND]: MAIN_HAND };

/** True if the two items cannot be worn at the same time: the same unique item, or one limit category. */
export function clash(a: Item | undefined, b: Item | undefined): boolean {
	if (!a || !b) return false;
	if (a.id === b.id) return Boolean(a.unique || a.limitCategory);
	return a.limitCategory !== undefined && a.limitCategory === b.limitCategory;
}

/**
 * The gear the plan aims for: equipped gear with the planned items swapped in and the planned
 * enchants applied. A swapped-in item keeps the slot's enchant unless the plan names another.
 */
/** In a plan: the slot is to be left empty (a two-hander takes the place of main hand and off hand). */
export const EMPTY_SLOT = 0;

export function plannedGear(character: Character, data?: Pick<GameData, 'itemById'> & Partial<Pick<GameData, 'enchantsBySlot' | 'closedEnchants' | 'hiddenEnchants'>>): Gear {
	const gear = character.gear.map((piece, index) => {
		const plannedId = character.plan?.[index];
		if (plannedId === EMPTY_SLOT) return null;
		const id = plannedId ?? piece?.id;
		if (!id) return null;
		// The worn enchant moves to a planned item only if it can sit on it.
		const worn = id === piece?.id || !data?.enchantsBySlot ? piece?.enchant : carriedEnchant(piece?.enchant, index, data.itemById.get(id), data as Pick<GameData, 'enchantsBySlot' | 'hiddenEnchants'>);
		// A planned enchant that has since been marked as not obtainable yet is dropped: the slot keeps what is worn.
		const asked = character.planEnchants?.[index];
		// The same goes for one the character has since left out in Content Selection, unless it is what the worn piece has.
		const dropped = asked !== undefined && (data?.closedEnchants?.get(GEAR_SLOTS[index].kind)?.has(asked) || (asked !== worn && !!data?.enchantsBySlot && enchantLeftOut(asked, index, data as Pick<GameData, 'enchantsBySlot' | 'hiddenEnchants'>)));
		const enchant = (dropped ? undefined : asked) ?? worn;
		// The equipped item keeps the suffix it has; a planned one counts with the suffix that suits the spec best.
		const randomSuffix = id === piece?.id ? piece?.randomSuffix : data?.itemById.get(id)?.bestSuffix;
		return { id, ...(enchant ? { enchant } : {}), ...(randomSuffix ? { randomSuffix } : {}) };
	});
	if (!data) return gear;
	// Two rings, trinkets or weapons that cannot be worn together: the second slot falls back to what is equipped.
	for (const [first, second] of [
		[10, 11],
		[12, 13],
		[MAIN_HAND, OFF_HAND],
	]) {
		const itemOf = (index: number) => data.itemById.get(gear[index]?.id ?? -1);
		if (!clash(itemOf(first), itemOf(second))) continue;
		const revert = character.plan?.[second] !== undefined ? second : character.plan?.[first] !== undefined ? first : undefined;
		if (revert !== undefined) gear[revert] = character.gear[revert];
	}
	// A two-hander leaves no room for an off hand. A plan that names one of the two without clearing the other
	// (an older plan, or a pick that forgot it) is read the way it was meant: what was planned stays, the other hand goes.
	const mainPlanned = character.plan?.[MAIN_HAND] !== undefined;
	const offPlanned = character.plan?.[OFF_HAND] !== undefined && character.plan[OFF_HAND] !== EMPTY_SLOT;
	if ((mainPlanned || offPlanned) && gear[OFF_HAND] && data.itemById.get(gear[MAIN_HAND]?.id ?? -1)?.weapon?.hand === 'twoHand') {
		if (offPlanned && !mainPlanned) gear[MAIN_HAND] = null;
		else gear[OFF_HAND] = null;
	}
	return gear;
}

/**
 * A plan that asks for a ring or trinket in one slot while the very same piece is worn in the other, and plans
 * something else there, reads as "get a second one". It means: keep it and get the other piece. This puts the
 * plan that way round: the worn piece stays where it is, the new piece goes into the other slot. Locks and planned
 * enchants move with their pieces. Returns the same object when there is nothing to change.
 */
export function untangledPlan<T extends Pick<Character, 'gear' | 'plan' | 'planEnchants' | 'planLocks'>>(character: T): T {
	let plan = character.plan;
	let planEnchants = character.planEnchants;
	let planLocks = character.planLocks;
	for (const [a, b] of [[10, 11], [12, 13]]) {
		for (const [from, to] of [[a, b], [b, a]]) {
			const wornThere = character.gear[to]?.id;
			const other = plan?.[to];
			if (!plan || wornThere === undefined || plan[from] !== wornThere || other === undefined || other === wornThere) continue;
			// `from` asks for what `to` wears, and `to` is planned to change: the new piece goes to `from`, `to` keeps its own.
			const { [to]: _kept, ...rest } = plan;
			plan = { ...rest, [from]: other };
			if (planEnchants) {
				const { [from]: mine, [to]: theirs, ...others } = planEnchants;
				planEnchants = { ...others, ...(theirs !== undefined ? { [from]: theirs } : {}), ...(mine !== undefined ? { [to]: mine } : {}) };
			}
			// A lock follows the new piece; the worn piece needs none, it is not planned any more.
			if (planLocks?.some(slot => slot === from || slot === to)) planLocks = [...new Set(planLocks.filter(slot => slot !== from).map(slot => (slot === to ? from : slot)))];
			break;
		}
	}
	return plan === character.plan ? character : { ...character, plan, planEnchants, planLocks };
}

/** The slot paired with a ring or trinket slot, if any. */
export const pairedSlot = (slotIndex: number): number | undefined => PAIRED[slotIndex];

export interface SetTotals {
	stats: Stats;
	hit: HitSummary;
	/** Attack-power equivalents: stats by weight, plus measured effect, enchant-proc and set-bonus values. */
	score: number;
	/** The part of the score that comes from measured effects and set bonuses. */
	effectScore: number;
	/** A tank build's requirements and where this set stands on each. What is missed is already taken off `score`. */
	tank?: TankStanding[];
	/** The score before the requirements' penalties: what the set is worth as offense alone. */
	offense?: number;
	/** What the search compares: the score, far below every feasible set when a hard requirement is missed. Unset = the score. */
	fit?: number;
}

/** Taken off the fit of a set that misses a hard requirement, so every feasible set ranks above it whatever its score. */
const INFEASIBLE = 1_000_000;
/** What the search compares two sets by: `(feasible, score)` as one number. */
export const fitOf = (totals: SetTotals): number => totals.fit ?? totals.score;

/**
 * Whole-weapon values are DPS against the preset's weapon in that hand. Weapons nobody measured are
 * scored by weight instead, so both need one zero point: the preset weapon's own score by weight is
 * added to every measured value of its hand.
 */
function weaponAnchor(hand: 'mainHand' | 'offHand' | 'ranged', data: GameData, spec: SpecConfig): number {
	const id = data.simValues.weapons?.reference[hand];
	const item = id !== undefined ? data.itemById.get(id) : undefined;
	if (!item) return 0;
	const { weights } = spec;
	const perDps = hand === 'mainHand' ? weights.mainHandDps : hand === 'offHand' ? (weights.offHandDps ?? 0) : (weights.rangedDps ?? 0);
	let score = (item.weapon?.dps ?? 0) * perDps + (data.simValues.items.get(item.id) ?? 0);
	for (const [key, value] of Object.entries(pieceStats(item, { id: item.id }, data))) score += value * (weights.stats[key] ?? 0);
	return score;
}

/**
 * Scores a whole set, so hit rating beyond the cap is valued at the over-cap weight. Procs,
 * on-use effects, proc enchants and set bonuses count with the values the simulator measured
 * for them (data.simValues); an effect nobody measured counts as zero.
 */
export function scoreSet(gear: Gear, character: Character, data: GameData, spec: SpecConfig): SetTotals {
	const stats: Stats = {};
	const { simValues } = data;
	const setCounts = new Map<number, number>();
	let mainHandDps = 0;
	let offHandDps = 0;
	let rangedDps = 0;
	let effectScore = 0;
	// Weapons the simulator measured as a whole, and their stats, which the weights must not count again.
	let weaponScore = 0;
	const unscored: Stats = {};
	let capShift = 0;
	gear.forEach((piece, index) => {
		if (!piece) return;
		const item = data.itemById.get(piece.id);
		if (item) {
			const worn = pieceStats(item, piece, data);
			addStats(stats, worn);
			const hand = index === MAIN_HAND ? 'mainHand' : index === OFF_HAND ? 'offHand' : index === RANGED ? 'ranged' : undefined;
			// The preset's own weapon is the zero point of its hand: measured too, at 0.
			const whole = hand ? (simValues.weapons?.byItem.get(item.id)?.[hand] ?? (simValues.weapons?.reference[hand] === item.id ? 0 : undefined)) : undefined;
			if (hand && whole !== undefined) {
				// Measured as a whole: its own stats, damage and proc are in that number already. What a
				// random suffix adds on top is still scored by weight.
				weaponScore += whole + weaponAnchor(hand, data, spec);
				const own = piece.randomSuffix ? pieceStats(item, { id: item.id }, data) : worn;
				for (const [key, value] of Object.entries(own)) unscored[key] = (unscored[key] ?? 0) + value;
				// For the cap, a measured weapon counts with the hit of the preset's weapon in that hand: its
				// value was measured against that weapon, in gear that had that much hit.
				const reference = data.itemById.get(simValues.weapons?.reference[hand] ?? -1);
				capShift += (reference?.stats?.hitRating ?? 0) - (own.hitRating ?? 0);
			} else {
				if (index === MAIN_HAND) mainHandDps = item.weapon?.dps ?? 0;
				if (index === OFF_HAND) offHandDps = item.weapon?.dps ?? 0;
				if (index === RANGED) rangedDps = item.weapon?.dps ?? 0;
				effectScore += simValues.items.get(item.id) ?? 0;
			}
			if (item.setId) setCounts.set(item.setId, (setCounts.get(item.setId) ?? 0) + 1);
		}
		if (piece.enchant) {
			addStats(stats, data.enchantsBySlot.get(GEAR_SLOTS[index].kind)?.find(e => e.effectId === piece.enchant)?.stats);
			// A proc on the off hand is worth less than on the main hand, where it was measured: the off hand's own
			// measurement where there is one, else scaled by what a point of weapon damage is worth in each hand.
			const measured = simValues.enchants.get(piece.enchant) ?? 0;
			const offHandShare = spec.weights.mainHandDps > 0 ? Math.min(1, (spec.weights.offHandDps ?? 0) / spec.weights.mainHandDps) : 1;
			effectScore += index === OFF_HAND && item?.slot === 'weapon' && item.weapon?.type !== 'shield' ? (simValues.enchantsOffHand?.get(piece.enchant) ?? measured * offHandShare) : measured;
		}
	});
	for (const [setId, count] of setCounts) {
		const byCount = simValues.sets.get(setId);
		if (!byCount) continue;
		// The bonuses active at this many pieces: the value measured at the highest count reached.
		let reached = 0;
		let worth = 0;
		for (const [pieces, ep] of byCount) {
			if (pieces <= count && pieces > reached) {
				reached = pieces;
				worth = ep;
			}
		}
		effectScore += worth;
	}

	const hit = hitSummary(stats, character, spec);
	const { weights } = spec;
	// An empty off hand next to a one-handed main hand, where the simulator measured what that costs.
	const mainHand = gear[MAIN_HAND] ? data.itemById.get(gear[MAIN_HAND]!.id) : undefined;
	if (!gear[OFF_HAND] && mainHand && mainHand.weapon?.hand !== 'twoHand' && simValues.weapons?.emptyOffHand !== undefined && slotInUse(OFF_HAND, spec)) {
		weaponScore += simValues.weapons.emptyOffHand + weaponAnchor('offHand', data, spec);
	}
	// A race that multiplies a stat gets that much more out of the stat on gear.
	const raceStats = character.race ? spec.raceBonuses[character.race]?.statPercent : undefined;
	let score = mainHandDps * weights.mainHandDps + offHandDps * (weights.offHandDps ?? 0) + rangedDps * (weights.rangedDps ?? 0) + effectScore + weaponScore;
	// How much of the scored hit lies past the cap, never more than there is to score.
	const over = capShift === 0 ? hit.ratingOver : Math.min(Math.max(0, (stats.hitRating ?? 0) - (unscored.hitRating ?? 0)), hitSummary({ ...stats, hitRating: (stats.hitRating ?? 0) + capShift }, character, spec).ratingOver);
	for (const [key, total] of Object.entries(stats)) {
		const value = total - (unscored[key] ?? 0);
		if (key === 'hitRating') score += (value - over) * (weights.stats.hitRating ?? 0) + over * weights.hitRatingOverCap;
		else score += value * (weights.stats[key] ?? 0) * (1 + (raceStats?.[key] ?? 0) / 100);
	}
	// A tank's requirements: what is missed comes off the score, and a set that misses a hard one is infeasible.
	if (spec.tank) {
		const tank = tankStandings(withTankSetStats(stats, setCounts, spec), hit, spec, character);
		const held = score - tankPenalty(tank);
		return { stats, hit, score: held, offense: score, fit: tankFeasible(tank) ? held : held - INFEASIBLE, effectScore: effectScore + weaponScore, tank };
	}
	return { stats, hit, score, effectScore: effectScore + weaponScore };
}

/** Where a gear set stands on one item set. */
export interface SetStanding {
	setId: number;
	name: string;
	/** Pieces worn. */
	count: number;
	/** The highest measured bonus step reached (0 = none), and what the bonuses up to it are worth. */
	reached: number;
	worth: number;
	/** The steps at which this build's measurement found a bonus worth something. */
	steps: number[];
	/** False if nobody measured this set for the build: its bonuses are not in the score. */
	measured: boolean;
	/** True if the character switched this set's bonuses off. */
	ignored: boolean;
}

/** Every item set `gear` has pieces of, with the bonus step it reaches. */
export function setStandings(gear: Gear, data: GameData): Map<number, SetStanding> {
	const out = new Map<number, SetStanding>();
	for (const piece of gear) {
		const item = piece ? data.itemById.get(piece.id) : undefined;
		if (!item?.setId) continue;
		const known = out.get(item.setId) ?? { setId: item.setId, name: item.setName ?? 'a set', count: 0, reached: 0, worth: 0, steps: [], measured: data.simValues.measuredSets.has(item.setId) || data.simValues.sets.has(item.setId), ignored: data.ignoredSets?.has(item.setId) ?? false };
		known.count++;
		out.set(item.setId, known);
	}
	for (const standing of out.values()) {
		const byCount = data.simValues.sets.get(standing.setId);
		if (!byCount) continue;
		// A step counts only where the worth changes: a measurement may list 6, 7 and 8 pieces with one value.
		let last = 0;
		for (const pieces of [...byCount.keys()].sort((x, y) => x - y)) {
			const worth = byCount.get(pieces)!;
			if (Math.abs(worth - last) < 0.05) continue;
			last = worth;
			standing.steps.push(pieces);
			if (pieces <= standing.count) {
				standing.reached = pieces;
				standing.worth = worth;
			}
		}
	}
	return out;
}

/** What swapping `base` for `variant` does to set bonuses. */
export interface SetChange {
	name: string;
	/** 'breaks' a bonus that was active, 'activates' one, or 'loosens' a set nobody measured. */
	kind: 'breaks' | 'activates' | 'loosens';
	/** The bonus step lost or gained; for 'loosens' the piece count left. */
	step: number;
	/** Change in score from the bonus, already part of the swap's number. 0 for 'loosens'. */
	worth: number;
	before: number;
	after: number;
}

export function setChanges(base: Gear, variant: Gear, data: GameData): SetChange[] {
	const before = setStandings(base, data);
	const after = setStandings(variant, data);
	const changes: SetChange[] = [];
	for (const setId of new Set([...before.keys(), ...after.keys()])) {
		const was = before.get(setId);
		const now = after.get(setId);
		const name = (was ?? now)!.name;
		const counts = { before: was?.count ?? 0, after: now?.count ?? 0 };
		if (counts.before === counts.after) continue;
		const measured = (was ?? now)!.measured;
		const reachedBefore = was?.reached ?? 0;
		const reachedAfter = now?.reached ?? 0;
		if (reachedAfter < reachedBefore) changes.push({ name, kind: 'breaks', step: reachedBefore, worth: (now?.worth ?? 0) - (was?.worth ?? 0), ...counts });
		else if (reachedAfter > reachedBefore) changes.push({ name, kind: 'activates', step: reachedAfter, worth: (now?.worth ?? 0) - (was?.worth ?? 0), ...counts });
		else if (!measured && counts.after < counts.before && counts.before >= 2) changes.push({ name, kind: 'loosens', step: counts.after, worth: 0, ...counts });
	}
	return changes;
}

/** The eight slots a dungeon set has a piece for. */
export const TIER_SLOTS: [kind: string, label: string][] = [
	['head', 'Head'],
	['shoulder', 'Shoulders'],
	['chest', 'Chest'],
	['wrist', 'Wrists'],
	['hands', 'Hands'],
	['waist', 'Waist'],
	['legs', 'Legs'],
	['feet', 'Feet'],
];

const TIER_SETS: Record<string, { tier0: number; tier05: number } | undefined> = tierSetsJson.byClass;

/** The class's Tier 0 and Tier 0.5 set ids, if it has them. */
export const tierSets = (spec: Pick<SpecConfig, 'classId'>) => TIER_SETS[String(spec.classId)];

/** True for a piece of the class's Tier 0 or Tier 0.5 set. */
export function isTierPiece(item: Item, spec: Pick<SpecConfig, 'classId'>): boolean {
	const sets = tierSets(spec);
	return item.setId !== undefined && !!sets && (item.setId === sets.tier0 || item.setId === sets.tier05);
}

/** Which kinds of item sources the upgrade lists include. */
export interface SourceFilter {
	drop: boolean;
	quest: boolean;
	crafted: boolean;
	vendor: boolean; // plain vendors
	currency: boolean; // vendors that take a special currency
	rep: boolean; // reputation rewards and quartermasters
	pvp: boolean; // rank rewards and everything from battlegrounds: their reputations and quests
	/** With PvP on: the highest honor rank the character will reach (1 to 14). Rewards of a higher rank are left out; 0 = no rank rewards at all, battlegrounds only. */
	pvpMaxRank: number;
	unknown: boolean; // items the data has no source for
	/** The slots that may hold a piece of the class's Tier 0 or Tier 0.5 set (TIER_SLOTS). All = the planner takes what is best; none = no set piece at all. */
	tierSlots: string[];
	/** False = no piece of the Tier 0.5 set at all, for someone who will not do its questline. */
	tier05: boolean;
	/** Sets whose bonuses are left out of the scores, by set id: the planner will not aim for them. Their pieces stay as single items. */
	ignoredSets: number[];
	/** How many pieces of one dungeon set the plan must hold at least (0 = whatever is best), to reach a bonus the score does not value enough. */
	tierMinimum: number;
	/** Items that drop with a random suffix ("of Shadow Wrath"), counted with the suffix that suits the spec best. */
	randomSuffix: boolean;
	/** Items from content that is in the data but not open in the game yet (src/config/not-available.json). */
	notYetAvailable: boolean;
	/** Items whose effect the simulator cannot value yet (no known trigger rate, or a known error). Their number is far too high, so they are off unless asked for. */
	unknownProcs: boolean;
	/** Raids whose loot counts, by zone id. Raid loot is off unless its raid is listed here: most plans are made for the way into the raids. */
	raids: number[];
	/** The rare chase pieces of the open raids (item level 75, a few percent drop chance). False = plan without them. */
	rareRaidDrops: boolean;
	/** Items the user has hidden by hand, by id. */
	hiddenItems: number[];
	/** Enchants to leave out of the plan, by the id of the enchant's formula item: too dear, or simply not wanted. What is worn still counts. */
	hiddenEnchants: number[];
	ownCraftsOnly: boolean; // crafted items only from the character's own professions
	/** Dungeons and wings to skip, by `dungeonKey`. Dungeon drops are on unless listed here. */
	excludedDungeons: string[];
	/** Reputations to skip, by faction name. Only looked at while `rep` is on. */
	excludedReputations: string[];
}

export const DEFAULT_FILTER: SourceFilter = {
	drop: true,
	quest: true,
	crafted: true,
	vendor: true,
	currency: true,
	rep: true,
	pvp: false,
	pvpMaxRank: 14,
	// Off for a new character: an item nobody knows the source of cannot be planned for. One switch turns them on.
	unknown: false,
	tierSlots: ['head', 'shoulder', 'chest', 'wrist', 'hands', 'waist', 'legs', 'feet'],
	tier05: true,
	ignoredSets: [],
	tierMinimum: 0,
	randomSuffix: true,
	notYetAvailable: false,
	unknownProcs: false,
	raids: [],
	rareRaidDrops: true,
	hiddenItems: [],
	hiddenEnchants: [],
	ownCraftsOnly: false,
	excludedDungeons: [],
	// Off unless asked for: the grind is long and few play it.
	excludedReputations: [...CLOSED_REPUTATIONS],
};

export type SourceKindKey = Exclude<keyof SourceFilter, 'tierSlots' | 'tier05' | 'ignoredSets' | 'tierMinimum' | 'randomSuffix' | 'notYetAvailable' | 'unknownProcs' | 'rareRaidDrops' | 'hiddenItems' | 'ownCraftsOnly' | 'excludedDungeons' | 'excludedReputations'>;

/** The reputation a source needs, if any: a reputation reward or a quartermaster's goods. */
export const reputationOf = (source: ItemSource): string | undefined => (source.kind === 'rep' ? source.repFaction : vendorReputation(source));

const BATTLEGROUND_REPUTATIONS: string[] = vendors.battlegroundReputations;
const BATTLEGROUND_QUESTS: Record<string, string> = vendors.battlegroundQuests;

/** The battleground reputation a source belongs to: a quartermaster, a reputation reward or a quest done inside the battleground. */
export function battlegroundOf(source: ItemSource): string | undefined {
	if (source.kind === 'quest' && source.questId !== undefined) return BATTLEGROUND_QUESTS[String(source.questId)];
	const reputation = reputationOf(source);
	return reputation && BATTLEGROUND_REPUTATIONS.includes(reputation) ? reputation : undefined;
}

/** The filter switch a source falls under. `drop` stands for world drops; dungeons are switched one by one. */
export const filterKey = (source: ItemSource): SourceKindKey => {
	if (reputationOf(source)) return 'rep';
	if (source.kind === 'vendor' && vendorCurrency(source)) return 'currency';
	return source.kind;
};

/** The honor ranks, by the title a reward carries in its name: Alliance and Horde. */
export const PVP_RANKS: [rank: number, alliance: string, horde: string][] = [
	[14, 'Grand Marshal', 'High Warlord'],
	[13, 'Field Marshal', 'Warlord'],
	[12, 'Marshal', 'General'],
	[11, 'Commander', 'Lieutenant General'],
	[10, 'Lieutenant Commander', 'Champion'],
	[9, 'Knight-Champion', 'Centurion'],
	[8, 'Knight-Captain', 'Legionnaire'],
	[7, 'Knight-Lieutenant', 'Blood Guard'],
	[6, 'Knight', 'Stone Guard'],
	[5, 'Sergeant Major', 'First Sergeant'],
	[4, 'Master Sergeant', 'Senior Sergeant'],
	[3, 'Sergeant', 'Sergeant'],
	[2, 'Corporal', 'Grunt'],
	[1, 'Private', 'Scout'],
];
const RANK_BY_TITLE = new Map(PVP_RANKS.flatMap(([rank, alliance, horde]) => [[alliance, rank] as const, [horde, rank] as const]));

/**
 * The honor rank a PvP reward needs, read from its name ("Warlord's Silk Cowl", "Premier Centurion's Mail Boots");
 * 0 for a reward that needs none (battleground reputations, insignias) or whose name carries no title.
 */
export function pvpRankOf(item: Item): number {
	if (!(item.sources ?? []).some(s => s.kind === 'pvp')) return 0;
	const title = /^(?:Premier )?([A-Z][A-Za-z-]+(?: [A-Z][a-z]+)?)'s /.exec(item.name)?.[1];
	// "Scout's" and "Private's" also name plain battleground rewards; ranks 1 and 2 have no gear of their own.
	const rank = title ? (RANK_BY_TITLE.get(title) ?? 0) : 0;
	return rank >= 3 ? rank : 0;
}

/** A quest reward that needs a raid kill; treated like a raid drop. */
const isRaidQuest = (source: ItemSource) => source.kind === 'quest' && source.questId !== undefined && String(source.questId) in RAID_QUESTS;
/** The raid a source belongs to, by zone id: a drop there, or a quest that needs a kill there (src/config/quests.json names the raid first). */
export function raidOf(source: ItemSource): number | undefined {
	if (source.zoneKind === 'raid') return source.zoneId;
	if (!isRaidQuest(source)) return undefined;
	const named = RAID_QUESTS[String(source.questId)];
	return RAID_ZONES.find(zone => named.startsWith(zone.name))?.id ?? -1;
}

const RARE_RAID_DROPS = notAvailable.rareRaidDrops as { minItemLevel: number; raids: number[] };
/** A rare chase piece of the open raids: an item level 75 epic that drops there. Each boss has one, at a few percent. */
export const isRareRaidDrop = (item: Item): boolean =>
	(item.ilvl ?? 0) >= RARE_RAID_DROPS.minItemLevel && (item.sources ?? []).some(source => source.zoneKind === 'raid' && RARE_RAID_DROPS.raids.includes(source.zoneId ?? -1));

/**
 * Sources this character can actually use, given faction and the filter. Raid drops and raid
 * quest rewards count only for the raids the filter names. Pass `professions` to apply the "own crafts only" switch.
 */
export function usableSources(item: Item, faction: Faction | undefined, filter: SourceFilter, professions?: string[]): ItemSource[] {
	// What a PvP rank or a battleground pays for is PvP, and so is the vendor who hands it over.
	const pvpItem = (item.sources ?? []).some(s => s.kind === 'pvp' || battlegroundOf(s));
	// A reward of a rank above the one the character will reach is out of reach, whoever sells it.
	if (filter.pvp && pvpRankOf(item) > (filter.pvpMaxRank ?? 14)) return [];
	// A battleground's quartermaster sells it: with that battleground switched off the item is out, also by its plain "PvP" entry.
	const grounds = (item.sources ?? []).map(battlegroundOf).filter((name): name is string => name !== undefined);
	if (grounds.length > 0 && grounds.every(name => filter.excludedReputations.includes(name))) return [];
	// The rare chase pieces of the raids, for a plan that does not count on luck.
	if (filter.rareRaidDrops === false && isRareRaidDrop(item)) return [];
	// Made from a pattern that drops in a raid: out with that raid switched off, whoever makes it.
	const patternRaid = raidPatternOf(item);
	if (patternRaid !== undefined && !filter.raids.includes(patternRaid)) return [];
	// A crafted item that is also listed as a drop: the drop is where its pattern comes from, not the item. Making it is the only way to it.
	const made = (item.sources ?? []).some(s => s.kind === 'crafted');
	return (item.sources ?? []).filter(s => {
		if (made && s.kind === 'drop') return false;
		// Raid loot counts only for the raids switched on in Content Selection; nothing else decides about it.
		const raid = raidOf(s);
		if (raid !== undefined) return filter.raids.includes(raid) && !(s.faction && faction && s.faction !== faction);
		if (pvpItem && s.kind === 'vendor' && !filter.pvp) return false;
		if (s.dungeonKey) {
			if (filter.excludedDungeons.includes(s.dungeonKey)) return false;
		}
		// Everything earned in a battleground is PvP, whether a rank, a reputation or a quest pays for it: the PvP switch alone decides.
		const battleground = battlegroundOf(s);
		if (battleground) {
			if (!filter.pvp) return false;
		} else if (!s.dungeonKey && !filter[filterKey(s)]) return false;
		const reputation = reputationOf(s) ?? battleground;
		if (reputation && filter.excludedReputations.includes(reputation)) return false;
		// Reputation that is only gained inside a raid: nothing to buy without that raid.
		if (reputation && RAID_REPUTATIONS[reputation] !== undefined && !filter.raids.includes(RAID_REPUTATIONS[reputation])) return false;
		if (s.faction && faction && s.faction !== faction) return false;
		if (s.kind === 'crafted' && s.profession && filter.ownCraftsOnly && professions && !professions.includes(s.profession)) return false;
		return true;
	});
}

/** A filter that lets every source kind through. */
export const EVERYTHING: SourceFilter = { ...DEFAULT_FILTER, pvp: true, randomSuffix: true, excludedReputations: [], raids: [...OPEN_RAIDS] };

/** Can this character get and use the item at all, given faction, professions and the filter? */
export function isObtainable(item: Item, character: Character, faction: Faction | undefined, filter: SourceFilter, spec: SpecConfig): boolean {
	// A tank's armor rule: a Protection Warrior plans plate only, unless the character lifted it.
	if (!tankArmorFits(item, spec, character)) return false;
	// Stats the build has no use for at all: a caster's ring is not planned for a Warrior for the strength on it.
	if (spec.unwantedStats?.some(stat => (item.stats?.[stat] ?? 0) > 0)) return false;
	if (isTierPiece(item, spec) && !filter.tierSlots.includes(item.slot)) return false;
	if (!filter.tier05 && item.setId !== undefined && item.setId === tierSets(spec)?.tier05) return false;
	if (!filter.randomSuffix && item.randomSuffixOptions?.length) return false;
	// What the simulator cannot value has a switch of its own; everything else that is closed goes by "not in the game yet".
	if (simUnsure(item)) {
		if (!filter.unknownProcs) return false;
	} else if (!filter.notYetAvailable && notYetAvailable(item)) return false;
	if (filter.hiddenItems.includes(item.id)) return false;
	if (item.faction && faction && item.faction !== faction) return false;
	if (item.requiredProfession && !character.professions.includes(item.requiredProfession)) return false;
	if (!item.sources?.length) return filter.unknown;
	return usableSources(item, faction, filter, character.professions).length > 0;
}

/** False for a slot this spec never fills: the off hand of a spec that only uses two-handers. */
export const slotInUse = (slotIndex: number, spec: SpecConfig): boolean => !(spec.weaponSetup === 'twoHand' && slotIndex === OFF_HAND);

function fitsSlot(item: Item, slotIndex: number, spec: SpecConfig): boolean {
	if (item.slot !== GEAR_SLOTS[slotIndex].kind) return false;
	if (item.slot !== 'weapon') return true;
	const hand = item.weapon?.hand;
	// The build's main ability may need a weapon type in this hand.
	const needed = slotIndex === OFF_HAND ? spec.weaponNeeds?.offHand : spec.weaponNeeds?.mainHand;
	if (needed && !needed.includes(item.weapon?.type ?? '')) return false;
	if (spec.weaponSetup === 'twoHand') return slotIndex === MAIN_HAND && hand === 'twoHand';
	if (slotIndex === OFF_HAND) return hand === 'offHand' || (spec.canDualWield && hand === 'oneHand');
	return hand === 'mainHand' || hand === 'oneHand' || (spec.weaponSetup === 'either' && hand === 'twoHand');
}

/** Enchants that can go on this item in this slot. */
export function applicableEnchants(slotIndex: number, item: Item | undefined, data: Pick<GameData, 'enchantsBySlot'>): Enchant[] {
	if (!item || item.rangedType === 'totem' || item.rangedType === 'idol') return []; // relics cannot be enchanted
	const kind = GEAR_SLOTS[slotIndex].kind;
	// Scopes go on bows, guns and crossbows; wands and thrown weapons take nothing.
	if (kind === 'ranged' && !['bow', 'gun', 'crossbow'].includes(item.rangedType ?? '')) return [];
	return (data.enchantsBySlot.get(kind) ?? []).filter(enchant => {
		if (/fishing line/i.test(enchant.name)) return false; // fishing poles only
		// The data marks most two-hand enchants; the name catches the rest.
		const only = enchant.only ?? (/^Enchant 2H Weapon/.test(enchant.name) ? 'twoHand' : undefined);
		switch (only) {
			case undefined:
				// A plain weapon enchant needs a real weapon: not a shield, not an item held in the off hand.
				return kind !== 'weapon' || (!!item.weapon && item.weapon.type !== 'shield' && item.weapon.type !== 'offHand');
			case 'twoHand':
				return item.weapon?.hand === 'twoHand';
			case 'staff':
				return item.weapon?.type === 'staff';
			case 'shield':
				return item.weapon?.type === 'shield';
			case 'offHand':
				return item.weapon?.type === 'offHand';
			default:
				return false; // armor kits and anything new: not offered until checked
		}
	});
}

/** The enchants the plan may put on this item: those that fit, without the ones the character left out in Content Selection. */
export function plannableEnchants(slotIndex: number, item: Item | undefined, data: Pick<GameData, 'enchantsBySlot'> & Partial<Pick<GameData, 'hiddenEnchants'>>): Enchant[] {
	const fitting = applicableEnchants(slotIndex, item, data);
	return data.hiddenEnchants?.size ? fitting.filter(enchant => !data.hiddenEnchants!.has(enchant.itemId ?? -1)) : fitting;
}

/** True when the plan may not use this enchant in this slot: every enchant of that effect there was left out in Content Selection. */
export function enchantLeftOut(effectId: number, slotIndex: number, data: Pick<GameData, 'enchantsBySlot'> & Partial<Pick<GameData, 'hiddenEnchants'>>): boolean {
	if (!data.hiddenEnchants?.size) return false;
	const same = (data.enchantsBySlot.get(GEAR_SLOTS[slotIndex].kind) ?? []).filter(enchant => enchant.effectId === effectId);
	return same.length > 0 && same.every(enchant => data.hiddenEnchants!.has(enchant.itemId ?? -1));
}

/**
 * The enchant a slot keeps when another item goes into it: the same one if it can sit on the new
 * item, none if it cannot (a two-hand enchant on a sword, a weapon enchant on a held off-hand).
 * An enchant the data does not know for this slot at all is kept: nothing says it does not fit.
 */
export function carriedEnchant(enchant: number | undefined, slotIndex: number, item: Item | undefined, data: Pick<GameData, 'enchantsBySlot'> & Partial<Pick<GameData, 'hiddenEnchants'>>): number | undefined {
	if (!enchant) return undefined;
	// Another item would need the enchant bought again: one that was left out is not assumed on it.
	if (enchantLeftOut(enchant, slotIndex, data)) return undefined;
	const known = data.enchantsBySlot.get(GEAR_SLOTS[slotIndex].kind)?.some(e => e.effectId === enchant);
	return !known || applicableEnchants(slotIndex, item, data).some(e => e.effectId === enchant) ? enchant : undefined;
}

/**
 * `gear` with one slot changed (null empties it). The slot's enchant stays if it fits the new item. A two-hander pushes
 * the off hand out, and an off-hand item pushes a two-hander out.
 */
export function withItem(gear: Gear, slotIndex: number, itemId: number | null, data: GameData, forWhom?: { character: Character; spec: SpecConfig }): Gear {
	const isTwoHand = (id: number | undefined) => (id !== undefined ? data.itemById.get(id)?.weapon?.hand === 'twoHand' : false);
	const next = gear.map((piece, index) => {
		if (index === slotIndex) {
			if (itemId === null) return null;
			const randomSuffix = data.itemById.get(itemId)?.bestSuffix;
			const enchant = piece?.id === itemId ? piece.enchant : carriedEnchant(piece?.enchant, slotIndex, data.itemById.get(itemId), data);
			return { id: itemId, ...(enchant ? { enchant } : {}), ...(randomSuffix ? { randomSuffix } : {}) };
		}
		if (itemId !== null && slotIndex === MAIN_HAND && index === OFF_HAND && isTwoHand(itemId)) return null;
		if (itemId !== null && slotIndex === OFF_HAND && index === MAIN_HAND && isTwoHand(piece?.id)) return null;
		return piece;
	});
	// A weapon that goes into an enchanted slot counts with the best enchant that can sit on it, not with the one the
	// old weapon had: a two-hander takes far stronger enchants than a one-hander, and a shield takes others altogether.
	const worn = gear[slotIndex];
	const placed = next[slotIndex];
	if (forWhom && placed && (slotIndex === MAIN_HAND || slotIndex === OFF_HAND) && worn?.enchant && worn.id !== itemId) {
		const best = bestEnchantFor(next, slotIndex, data, forWhom.character, forWhom.spec);
		if (best) next[slotIndex] = { ...placed, enchant: best };
	}
	return next;
}

/** The enchant that adds most to the set's score on the item in this slot, among those with stats or a measured effect. */
export function bestEnchantFor(gear: Gear, slotIndex: number, data: GameData, character: Character, spec: SpecConfig): number | undefined {
	const piece = gear[slotIndex];
	if (!piece) return undefined;
	const bare = gear.map((p, index) => (index === slotIndex ? { id: piece.id, ...(piece.randomSuffix ? { randomSuffix: piece.randomSuffix } : {}) } : p));
	// The enchant already on it stays unless another is really better.
	let best: number | undefined = piece.enchant;
	let most = scoreSet(gear, character, data, spec).score + 0.01;
	for (const enchant of plannableEnchants(slotIndex, data.itemById.get(piece.id), data)) {
		if (!Object.keys(enchant.stats ?? {}).length && !data.simValues.enchants.has(enchant.effectId)) continue;
		const score = scoreSet(bare.map((p, index) => (index === slotIndex && p ? { ...p, enchant: enchant.effectId } : p)), character, data, spec).score;
		if (score > most) [most, best] = [score, enchant.effectId];
	}
	return best;
}

/** True when part of the item's worth is unknown: an unmeasured effect or set, or a random suffix. */
export function isUnmeasured(item: Item, data: GameData): boolean {
	const { simValues } = data;
	if (item.randomSuffixOptions?.length && !item.bestSuffix) return true;
	if (item.effects?.length && !simValues.measuredItems.has(item.id) && !simValues.weapons?.byItem.has(item.id)) return true;
	return Boolean(item.setId && !simValues.measuredSets.has(item.setId));
}

export interface Candidate {
	item: Item;
	/** Change in set score when this item replaces the slot's current one. */
	delta: number;
	/** The score leaves something out: an effect or set bonus nobody measured, or an unpicked random suffix. */
	incomplete: boolean;
	/** Tank builds: the change the search goes by, where a set missing a hard requirement ranks below all others. The list is sorted by it. */
	fitDelta?: number;
	/** Tank builds: the requirements this item would break, by label. */
	breaks?: string[];
}

/** The required levels a slot's random-suffix section lists: endgame items only. */
const RANDOM_ROLL_LEVELS = [50, 60];

/**
 * A list with one row for random-suffix items ("of Shadow Wrath"). Many base items roll the same
 * suffix and would fill a short list with near-copies. The best one stays in the list; `others`
 * holds the rest for it, best first, to be shown on request: those of required level 50 to 60.
 * `keep` names an item that always stays in the list, such as the worn one.
 */
export function oneRandomRoll(list: Candidate[], keep?: number): { list: Candidate[]; others: Map<number, Candidate[]> } {
	const others = new Map<number, Candidate[]>();
	let best: Candidate | undefined;
	const out = list.filter(candidate => {
		if (!candidate.item.randomSuffixOptions?.length || candidate.item.id === keep) return true;
		if (!best) {
			best = candidate;
			return true;
		}
		const level = candidate.item.reqLvl;
		if (level === undefined || (level >= RANDOM_ROLL_LEVELS[0] && level <= RANDOM_ROLL_LEVELS[1])) others.set(best.item.id, [...(others.get(best.item.id) ?? []), candidate]);
		return false;
	});
	return { list: out, others };
}

export interface CandidateOptions {
	character: Character;
	data: GameData;
	spec: SpecConfig;
	filter: SourceFilter;
	/** Slots the plan may not change: what is in them stays, and the others are chosen around it. */
	locked?: number[];
}

/**
 * The slots a character has locked. The two hands go together: a two-hander in one would empty the other, so a lock
 * on either holds both.
 */
export function lockedSlots(character: Pick<Character, 'planLocks'>): number[] {
	const locks = new Set((character.planLocks ?? []).filter(slot => Number.isInteger(slot) && slot >= 0 && slot < GEAR_SLOTS.length));
	if (locks.has(MAIN_HAND) || locks.has(OFF_HAND)) [MAIN_HAND, OFF_HAND].forEach(slot => locks.add(slot));
	return [...locks];
}

/** All items that could go into a slot of `gear`, best first. */
export function slotCandidates(slotIndex: number, gear: Gear, { character, data, spec, filter }: CandidateOptions): Candidate[] {
	const faction = spec.races.find(r => r.id === character.race)?.faction;
	const worn = scoreSet(gear, character, data, spec);
	const base = worn.score;
	const current = gear[slotIndex];
	const pairedId = PAIRED[slotIndex] !== undefined ? gear[PAIRED[slotIndex]]?.id : undefined;
	const paired = pairedId !== undefined ? data.itemById.get(pairedId) : undefined;
	const result: Candidate[] = [];
	for (const item of data.itemById.values()) {
		if (!fitsSlot(item, slotIndex, spec) || item.id === current?.id) continue;
		if (clash(item, paired)) continue;
		if (!isObtainable(item, character, faction, filter, spec)) continue;
		const swapped = withItem(gear, slotIndex, item.id, data, { character, spec });
		const totals = scoreSet(swapped, character, data, spec);
		// A tank's requirements this piece would break: held with what is in the slot now, missed with it.
		const breaks = totals.tank?.filter((standing, index) => !standing.met && worn.tank?.[index]?.met).map(standing => standing.label);
		result.push({
			item,
			delta: totals.score - base,
			incomplete: isUnmeasured(item, data),
			...(totals.fit !== undefined ? { fitDelta: totals.fit - fitOf(worn) } : {}),
			...(breaks?.length ? { breaks } : {}),
		});
	}
	const order = (candidate: Candidate) => candidate.fitDelta ?? candidate.delta;
	return result.sort((a, b) => order(b) - order(a) || a.item.name.localeCompare(b.item.name));
}

/** How many of a slot's best candidates the pair search looks at. */
const PAIR_DEPTH = 6;
/** A set-seeded start is only followed up when it scores within this many DPS of the best set so far. */
const SEED_MARGIN = 20;
/** How many set-seeded starts get a full improvement pass. */
const SEED_STARTS = 3;

/**
 * Builds a plan in three steps. It repeatedly makes the single best swap until none helps, then
 * tries changing two slots at once (dropping a hit item because another slot now covers the cap),
 * and last restarts from every full item set to catch set bonuses. Every set is scored as a whole,
 * so hit rating is never stacked past the cap.
 */
/** A plan and, when a number of set pieces was asked for, what that costs against the free choice. */
export interface PlanResult {
	plan: Record<number, number>;
	/** Set pieces of the chosen dungeon set in the plan, when a minimum was asked for. */
	tierCount?: number;
	/** Score given up to hold that many set pieces (0 or more). */
	tierCost?: number;
}

export function suggestPlan(options: CandidateOptions): Record<number, number> {
	return planWithCost(options).plan;
}

export function planWithCost(options: CandidateOptions): PlanResult {
	const { character, data, spec, filter } = options;
	const faction = spec.races.find(r => r.id === character.race)?.faction;
	const locked = new Set(options.locked ?? []);
	const slots = GEAR_SLOTS.map((_, slot) => slot).filter(slot => slotInUse(slot, spec) && !locked.has(slot));
	const put = (set: Gear, slot: number, id: number): Gear => withItem(set, slot, id, data, { character, spec });
	// A tank compares `(feasible, score)`: a set that misses a hard requirement ranks below every set that holds them all.
	const scoreOf = (set: Gear) => fitOf(scoreSet(set, character, data, spec));

	/** Improves a set until no single swap helps, and with `pairs` until no swap of two slots helps either. */
	const climb = (start: Gear, pairs: boolean): Gear => {
		let gear = start;
		for (let round = 0; round < 60; round++) {
			let best: { slot: number; candidate: Candidate } | null = null;
			for (const slot of slots) {
				const top = slotCandidates(slot, gear, options)[0];
				const gain = top ? (top.fitDelta ?? top.delta) : 0;
				if (top && gain > 0.01 && (!best || gain > (best.candidate.fitDelta ?? best.candidate.delta))) best = { slot, candidate: top };
			}
			if (!best) break;
			gear = put(gear, best.slot, best.candidate.item.id);
		}
		for (let round = 0; pairs && round < 20; round++) {
			const base = scoreOf(gear);
			const tops = new Map(slots.map(slot => [slot, slotCandidates(slot, gear, options).slice(0, PAIR_DEPTH)]));
			let best: { gear: Gear; score: number } | null = null;
			for (const a of slots) {
				for (const b of slots) {
					if (b <= a) continue;
					for (const first of tops.get(a)!) {
						for (const second of tops.get(b)!) {
							// The same unique ring or trinket cannot sit in both slots of a pair.
							if (PAIRED[a] === b && clash(first.item, second.item)) continue;
							const tried = put(put(gear, a, first.item.id), b, second.item.id);
							const score = scoreOf(tried);
							if (score > base + 0.01 && (!best || score > best.score)) best = { gear: tried, score };
						}
					}
				}
			}
			if (!best) break;
			gear = best.gear;
		}
		return gear;
	};

	let gear = climb(character.gear.map(piece => piece), true);
	let score = scoreOf(gear);

	// Set bonuses need several pieces at once, which swaps of one or two slots never reach. So
	// for every set the character can get, start again with all its pieces in and improve from there.
	const sets = new Map<number, Map<number, number>>();
	for (const item of data.itemById.values()) {
		if (item.setId === undefined || !isObtainable(item, character, faction, filter, spec)) continue;
		const slot = slots.find(index => fitsSlot(item, index, spec) && !sets.get(item.setId!)?.has(index));
		if (slot === undefined) continue;
		if (!sets.has(item.setId)) sets.set(item.setId, new Map());
		sets.get(item.setId)!.set(slot, item.id);
	}
	const starts: { gear: Gear; score: number }[] = [];
	for (const pieces of sets.values()) {
		if (pieces.size < 2) continue;
		let seeded = gear;
		for (const [slot, id] of pieces) seeded = put(seeded, slot, id);
		// Not every piece is worth it: hand slots back to the best set so far while that raises the score.
		let seededScore = scoreOf(seeded);
		for (;;) {
			let best: { gear: Gear; score: number } | null = null;
			for (const slot of pieces.keys()) {
				if (seeded[slot]?.id === gear[slot]?.id) continue;
				const tried = seeded.map((piece, index) => (index === slot ? gear[slot] : piece));
				const triedScore = scoreOf(tried);
				if (triedScore > seededScore + 0.01 && (!best || triedScore > best.score)) best = { gear: tried, score: triedScore };
			}
			if (!best) break;
			seeded = best.gear;
			seededScore = best.score;
		}
		if (seededScore > score - SEED_MARGIN && seeded.some((piece, index) => piece?.id !== gear[index]?.id)) starts.push({ gear: seeded, score: seededScore });
	}
	// Follow up only the most promising starts: each full improvement pass is slow.
	for (const start of starts.sort((a, b) => b.score - a.score).slice(0, SEED_STARTS)) {
		const improved = climb(start.gear, false);
		const improvedScore = scoreOf(improved);
		if (improvedScore > score + 0.01) {
			gear = improved;
			score = improvedScore;
		}
	}
	gear = climb(gear, true);

	// A number of dungeon set pieces was asked for: put the cheapest ones in until it is reached.
	let tier: { count: number; cost: number } | undefined;
	const tiers = tierSets(spec);
	if (filter.tierMinimum > 0 && tiers) {
		const free = scoreOf(gear);
		let best: { gear: Gear; count: number; score: number } | undefined;
		for (const setId of [tiers.tier05, tiers.tier0]) {
			const pieces = [...data.itemById.values()].filter(item => item.setId === setId && isObtainable(item, character, faction, filter, spec));
			let forced = gear;
			const count = () => forced.filter(piece => piece && data.itemById.get(piece.id)?.setId === setId).length;
			while (count() < filter.tierMinimum) {
				let step: { gear: Gear; score: number } | undefined;
				for (const item of pieces) {
					const slot = slots.find(index => fitsSlot(item, index, spec));
					if (slot === undefined || data.itemById.get(forced[slot]?.id ?? -1)?.setId === setId) continue;
					const tried = put(forced, slot, item.id);
					const triedScore = scoreOf(tried);
					if (!step || triedScore > step.score) step = { gear: tried, score: triedScore };
				}
				if (!step) break; // no ticked slot left for this set
				forced = step.gear;
			}
			const result = { gear: forced, count: count(), score: scoreOf(forced) };
			const reached = (r: typeof result) => Math.min(r.count, filter.tierMinimum);
			if (!best || reached(result) > reached(best) || (reached(result) === reached(best) && result.score > best.score)) best = result;
		}
		if (best) {
			gear = best.gear;
			tier = { count: best.count, cost: Math.max(0, free - best.score) };
		}
	}

	const plan: Record<number, number> = {};
	for (const slot of slots) {
		const id = gear[slot]?.id;
		if (id !== undefined && id !== character.gear[slot]?.id) plan[slot] = id;
		// A slot the plan empties: the off hand under a planned two-hander, or the reverse.
		else if (id === undefined && character.gear[slot]) plan[slot] = EMPTY_SLOT;
	}
	return { plan, ...(tier ? { tierCount: tier.count, tierCost: tier.cost } : {}) };
}
