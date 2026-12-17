// What could go in a slot, and what the set would be worth with it.
// Part of the scoring module: import from '../scoring', not from this file.
import { GEAR_SLOTS } from '../constants';
import type { GameData } from '../gameData';
import type { Character, Item, SpecConfig } from '../types';
import { bestEnchantFor, carriedEnchant } from './enchants';
import { type SourceFilter, isObtainable } from './filter';
import { type Gear, MAIN_HAND, OFF_HAND, PAIRED, clash } from './gear';
import { fitOf, scoreSet } from './score';
import { fitsSlot } from './slots';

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
	/** Tank builds: the change in threat alone, with no requirement counted. What the item would be worth if another slot made up for what it breaks. */
	offenseDelta?: number;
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
			...(totals.offense !== undefined && worn.offense !== undefined ? { offenseDelta: totals.offense - worn.offense } : {}),
			...(breaks?.length ? { breaks } : {}),
		});
	}
	const order = (candidate: Candidate) => candidate.fitDelta ?? candidate.delta;
	return result.sort((a, b) => order(b) - order(a) || a.item.name.localeCompare(b.item.name));
}
