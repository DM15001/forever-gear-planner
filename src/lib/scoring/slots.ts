// Which item fits which slot of a build.
// Part of the scoring module: import from '../scoring', not from this file.
import { GEAR_SLOTS } from '../constants';
import type { Item, SpecConfig } from '../types';
import { MAIN_HAND, OFF_HAND } from './gear';

/** False for a slot this spec never fills: the off hand of a spec that only uses two-handers. */
export const slotInUse = (slotIndex: number, spec: SpecConfig): boolean => !(spec.weaponSetup === 'twoHand' && slotIndex === OFF_HAND);

export function fitsSlot(item: Item, slotIndex: number, spec: SpecConfig): boolean {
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
