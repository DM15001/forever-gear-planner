// What a set of gear is worth to a build.
// Part of the scoring module: import from '../scoring', not from this file.
import { tankFeasible, tankPenalty, tankStandings, withTankSetStats, type TankStanding } from '../tank';
import { GEAR_SLOTS } from '../constants';
import type { GameData } from '../gameData';
import { addStats, type HitSummary, hitSummary, pieceStats } from '../stats';
import type { Character, SpecConfig, Stats } from '../types';
import { type Gear, MAIN_HAND, OFF_HAND, RANGED } from './gear';
import { slotInUse } from './slots';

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
