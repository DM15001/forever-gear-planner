// A set of gear: what the plan puts on top of what is worn, and which slots belong together.
// Part of the scoring module: import from '../scoring', not from this file.
import { GEAR_SLOTS } from '../constants';
import type { GameData } from '../gameData';
import type { Character, GearPiece, Item } from '../types';
import { carriedEnchant, enchantLeftOut } from './enchants';

export type Gear = (GearPiece | null)[];

export const MAIN_HAND = GEAR_SLOTS.findIndex(s => s.key === 'mainHand');
export const OFF_HAND = GEAR_SLOTS.findIndex(s => s.key === 'offHand');
export const RANGED = GEAR_SLOTS.findIndex(s => s.key === 'ranged');
/** Slots that come in pairs; a unique item can only sit in one of them. */
export const PAIRED: Record<number, number> = { 10: 11, 11: 10, 12: 13, 13: 12, [MAIN_HAND]: OFF_HAND, [OFF_HAND]: MAIN_HAND };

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
