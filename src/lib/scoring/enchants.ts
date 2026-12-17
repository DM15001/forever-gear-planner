// Enchants per slot, and the best one for a piece.
// Part of the scoring module: import from '../scoring', not from this file.
import { GEAR_SLOTS } from '../constants';
import type { GameData } from '../gameData';
import type { Character, Enchant, Item, SpecConfig } from '../types';
import { type Gear } from './gear';
import { scoreSet } from './score';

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
