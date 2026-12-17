// The search for the best set.
// Part of the scoring module: import from '../scoring', not from this file.
import { GEAR_SLOTS } from '../constants';
import { type Candidate, type CandidateOptions, slotCandidates, withItem } from './candidates';
import { isObtainable } from './filter';
import { EMPTY_SLOT, type Gear, PAIRED, clash } from './gear';
import { fitOf, scoreSet } from './score';
import { tierSets } from './sets';
import { fitsSlot, slotInUse } from './slots';

/** How many of a slot's best candidates the pair search looks at. */
const PAIR_DEPTH = 6;
/** For a build with requirements: how many more candidates per slot the pair search takes for what they add before any requirement is counted. */
const PAIR_DEPTH_UNHELD = 3;

/**
 * The candidates of one slot the pair search tries: the best by what the search compares, and for a build with
 * requirements also the best by what they add with no requirement counted. Such an item breaks a requirement on
 * its own, so it ranks low, but a second swap can make up for it: the best chest with a ring that brings the
 * Defense back. Without them the search never sees that pair.
 */
export function pairCandidates(sorted: Candidate[]): Candidate[] {
	const top = sorted.slice(0, PAIR_DEPTH);
	if (sorted[0]?.offenseDelta === undefined) return top;
	const rest = sorted.slice(PAIR_DEPTH).filter(candidate => (candidate.offenseDelta ?? 0) > 0);
	rest.sort((a, b) => (b.offenseDelta ?? 0) - (a.offenseDelta ?? 0) || a.item.name.localeCompare(b.item.name));
	return [...top, ...rest.slice(0, PAIR_DEPTH_UNHELD)];
}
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
			const tops = new Map(slots.map(slot => [slot, pairCandidates(slotCandidates(slot, gear, options))]));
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
