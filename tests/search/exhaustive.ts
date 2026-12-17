// An exhaustive search over a deliberately small pool of items, to measure the planner's own search against.
//
// It shares nothing with the production search but the objective: `scoreSet`/`fitOf` (what a set is worth) and
// `withItem` (how a piece goes into a slot, with its enchant). It enumerates every combination of the pool, drops
// the illegal ones, and returns the best. So it answers one question only: does the search find the best set
// under the planner's own estimate? Whether the estimate is right is a different question, answered by the
// simulator (tests/reference/README.md).
import { GEAR_SLOTS } from '../../src/lib/constants';
import type { GameData } from '../../src/lib/gameData';
import { type CandidateOptions, clash, fitOf, type Gear, pairedSlot, scoreSet, withItem } from '../../src/lib/scoring';

export interface Bounded {
	options: CandidateOptions;
	/** The slots the search may change; every other slot is locked. */
	open: number[];
}

/** The same character with the data cut down to `pool` (item ids per open slot) and everything else locked. */
export function bounded(options: CandidateOptions, pool: Record<number, number[]>): Bounded {
	const open = Object.keys(pool).map(Number);
	const keep = new Set<number>(Object.values(pool).flat());
	for (const piece of options.character.gear) if (piece) keep.add(piece.id);
	const itemById = new Map([...options.data.itemById].filter(([id]) => keep.has(id)));
	const data: GameData = { ...options.data, itemById };
	const locked = GEAR_SLOTS.map((_, index) => index).filter(index => !open.includes(index));
	return { options: { ...options, data, locked }, open };
}

const MAIN_HAND = GEAR_SLOTS.findIndex(slot => slot.key === 'mainHand');
const OFF_HAND = GEAR_SLOTS.findIndex(slot => slot.key === 'offHand');

/** True for a set a character could really wear: no unique item twice, nothing in the off hand beside a two-hander. */
export function legal(gear: Gear, data: GameData): boolean {
	for (let slot = 0; slot < gear.length; slot++) {
		const other = pairedSlot(slot);
		if (other === undefined || other < slot) continue;
		const a = gear[slot] && data.itemById.get(gear[slot]!.id);
		const b = gear[other] && data.itemById.get(gear[other]!.id);
		if (a && b && clash(a, b)) return false;
	}
	const main = gear[MAIN_HAND] && data.itemById.get(gear[MAIN_HAND]!.id);
	if (main?.weapon?.hand === 'twoHand' && gear[OFF_HAND]) return false;
	return true;
}

/** `gear` with these items in these slots, put in slot by slot in a fixed order. */
export function withItems(gear: Gear, items: Record<number, number | undefined>, { options }: Bounded): Gear {
	let result = gear;
	for (const slot of Object.keys(items).map(Number).sort((a, b) => a - b)) {
		const id = items[slot];
		if (id !== undefined && result[slot]?.id !== id) result = withItem(result, slot, id, options.data, { character: options.character, spec: options.spec });
	}
	return result;
}

export interface Exhausted {
	gear: Gear;
	fit: number;
	evaluated: number;
}

/** The best legal set of the pool, by trying all of them. The worn piece of each open slot is always one of the choices. */
export function exhaustive(pool: Record<number, number[]>, problem: Bounded): Exhausted {
	const { options } = problem;
	const { character, data, spec } = options;
	const slots = Object.keys(pool).map(Number).sort((a, b) => a - b);
	const choices = slots.map(slot => [...new Set([character.gear[slot]?.id, ...pool[slot]])]);
	let best: Exhausted = { gear: character.gear, fit: fitOf(scoreSet(character.gear, character, data, spec)), evaluated: 0 };
	let evaluated = 0;
	const pick = (index: number, chosen: Record<number, number | undefined>) => {
		if (index === slots.length) {
			const gear = withItems(character.gear, chosen, problem);
			// A two-hander pushes the off hand out, an off hand a two-hander: only count a set that holds what was chosen.
			if (slots.some(slot => gear[slot]?.id !== chosen[slot]) || !legal(gear, data)) return;
			evaluated++;
			const fit = fitOf(scoreSet(gear, character, data, spec));
			if (fit > best.fit + 1e-9) best = { gear, fit, evaluated };
			return;
		}
		for (const id of choices[index]) pick(index + 1, { ...chosen, [slots[index]]: id });
	};
	pick(0, {});
	return { ...best, evaluated };
}
