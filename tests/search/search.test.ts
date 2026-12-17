import { describe, expect, it } from 'vitest';
import { GEAR_SLOTS } from '../../src/lib/constants';
import type { GameData } from '../../src/lib/gameData';
import { type CandidateOptions, DEFAULT_FILTER, fitOf, planWithCost, plannedGear, scoreSet } from '../../src/lib/scoring';
import { specById } from '../../src/lib/specs';
import type { Character, Item, SlotKind } from '../../src/lib/types';
import { bounded, exhaustive, legal, withItems } from './exhaustive';

// The search measured against an exhaustive one, on made-up items. Made up, so that the cases stay the same
// whatever the item data and the measured weights do: these tests run in the data workflows too. They compare
// the planner's search with the true best set under the planner's own estimate, and say nothing about whether
// the estimate is right.

const SLOT = Object.fromEntries(GEAR_SLOTS.map((slot, index) => [slot.key, index])) as Record<string, number>;
const QUEST = [{ kind: 'quest' as const, questId: 1, name: 'A quest' }];
let nextId = 900_000;
const item = (name: string, slot: SlotKind, stats: Record<string, number>, more: Partial<Item> = {}): Item => ({ id: nextId++, name, slot, quality: 'epic', ilvl: 70, armorType: ['finger', 'trinket', 'neck', 'back'].includes(slot) ? undefined : 'plate', stats, sources: QUEST, ...more }) as Item;

const data = (items: Item[]): GameData => ({
	itemById: new Map(items.map(entry => [entry.id, entry])),
	enchantsBySlot: new Map(),
	suffixById: new Map(),
	zoneById: new Map(),
	npcById: new Map(),
	guides: [],
	simValues: { items: new Map(), enchants: new Map(), sets: new Map() } as GameData['simValues'],
	builtAt: '',
});

const wearing = (pieces: Record<string, Item>): Character['gear'] => GEAR_SLOTS.map(slot => (pieces[slot.key] ? { id: pieces[slot.key].id } : null));

/** The search's result and the true best of the same pool, as what the search compares. */
function both(options: CandidateOptions, pool: Record<number, number[]>) {
	const problem = bounded(options, pool);
	const { character, spec } = options;
	const result = planWithCost(problem.options);
	const planned = plannedGear({ ...character, plan: result.plan, planEnchants: {} }, problem.options.data);
	const chosen = Object.fromEntries(problem.open.map(slot => [slot, planned[slot]?.id]));
	const gear = withItems(character.gear, chosen, problem);
	const best = exhaustive(pool, problem);
	return { search: fitOf(scoreSet(gear, character, problem.options.data, spec)), best: best.fit, gear, bestGear: best.gear, evaluated: best.evaluated, data: problem.options.data };
}

describe('a damage build: the search against every combination', () => {
	const spec = specById('warrior-fury');
	const character = (gear: Character['gear']): Character => ({ specId: spec.id, race: 'RaceOrc', level: 60, talents: spec.talents ?? '', professions: [], gear, content: DEFAULT_FILTER });

	it('finds the best set of a pool with a clear upgrade in every slot', () => {
		const worn = { head: item('Old Helm', 'head', { strength: 5 }), chest: item('Old Chest', 'chest', { strength: 5 }), legs: item('Old Legs', 'legs', { strength: 5 }) };
		const helms = [item('Helm A', 'head', { strength: 20 }), item('Helm B', 'head', { critRating: 14 })];
		const chests = [item('Chest A', 'chest', { strength: 30 }), item('Chest B', 'chest', { attackPower: 40 })];
		const legs = [item('Legs A', 'legs', { strength: 25, critRating: 10 }), item('Legs B', 'legs', { agility: 20 })];
		const gameData = data([...Object.values(worn), ...helms, ...chests, ...legs]);
		const options = { character: character(wearing(worn)), data: gameData, spec, filter: DEFAULT_FILTER };
		const { search, best, evaluated } = both(options, { [SLOT.head]: helms.map(i => i.id), [SLOT.chest]: chests.map(i => i.id), [SLOT.legs]: legs.map(i => i.id) });
		expect(evaluated).toBe(27);
		expect(search).toBeCloseTo(best, 6);
	});

	it('never wears one unique ring twice, and still finds the best pair of rings', () => {
		const worn = { finger1: item('Plain Band', 'finger', { strength: 1 }), finger2: item('Plain Loop', 'finger', { strength: 1 }) };
		const rings = [item('The One', 'finger', { strength: 40 }, { unique: true }), item('Second Best', 'finger', { strength: 20 }), item('Third', 'finger', { strength: 10 })];
		const gameData = data([...Object.values(worn), ...rings]);
		const options = { character: character(wearing(worn)), data: gameData, spec, filter: DEFAULT_FILTER };
		const ids = rings.map(i => i.id);
		const { search, best, gear, data: pool } = both(options, { [SLOT.finger1]: ids, [SLOT.finger2]: ids });
		expect(legal(gear, pool)).toBe(true);
		expect(gear[SLOT.finger1]!.id).not.toBe(gear[SLOT.finger2]!.id);
		expect(search).toBeCloseTo(best, 6);
	});

	it('gives the same result whatever order the items come in', () => {
		const worn = { head: item('Old Helm', 'head', { strength: 5 }), hands: item('Old Gloves', 'hands', { strength: 5 }) };
		const pool = [item('Helm A', 'head', { strength: 20 }), item('Helm B', 'head', { strength: 20, critRating: 1 }), item('Gloves A', 'hands', { hitRating: 30 }), item('Gloves B', 'hands', { strength: 18 })];
		const run = (items: Item[]) => {
			const options = { character: character(wearing(worn)), data: data(items), spec, filter: DEFAULT_FILTER };
			return both(options, { [SLOT.head]: [pool[0].id, pool[1].id], [SLOT.hands]: [pool[2].id, pool[3].id] });
		};
		const forward = run([...Object.values(worn), ...pool]);
		const backward = run([...pool].reverse().concat(Object.values(worn)));
		expect(forward.search).toBeCloseTo(backward.search, 6);
		expect(forward.gear.map(piece => piece?.id)).toEqual(backward.gear.map(piece => piece?.id));
		expect(forward.search).toBeCloseTo(forward.best, 6);
	});
});

describe('a tank with a hard requirement: the search against every combination', () => {
	const spec = specById('warrior-prot');
	// Only Defense counts, as a hard limit of 320 (300 from the level, 20 from gear). Everything else is switched off.
	const rules = Object.fromEntries((spec.tank?.requirements ?? []).map(rule => [rule.key, rule.key === 'defense' ? { on: true, min: 320, hard: true } : { on: false }]));
	const character = (gear: Character['gear']): Character => ({ specId: spec.id, race: 'RaceOrc', level: 60, talents: spec.talents ?? '', professions: [], gear, content: DEFAULT_FILTER, tank: { profile: 'lean', rules } });
	const defenseOf = (gear: Character['gear'], gameData: GameData) => 300 + gear.reduce((sum, piece) => sum + (piece ? (gameData.itemById.get(piece.id)?.stats?.defenseRating ?? 0) : 0), 0);

	it('takes the piece that breaks the requirement together with the one that restores it', () => {
		// The worn chest holds the Defense. The best chest has none, so on its own it is not allowed. A ring that
		// adds nothing but Defense makes it possible. Neither swap helps alone; both together are the best set.
		// Eight decoy chests that keep the Defense and add a little stand ahead of the best chest in the single-swap order.
		const worn = { chest: item('Warden Plate', 'chest', { defenseRating: 20 }), finger1: item('Plain Band', 'finger', {}) };
		const bestChest = item('Berserker Plate', 'chest', { strength: 80 });
		const decoys = Array.from({ length: 8 }, (_, index) => item(`Decoy Plate ${index + 1}`, 'chest', { defenseRating: 20, strength: index + 1 }));
		const defenseRing = item('Band of Vigilance', 'finger', { defenseRating: 20 });
		const gameData = data([...Object.values(worn), bestChest, ...decoys, defenseRing]);
		const options = { character: character(wearing(worn)), data: gameData, spec, filter: DEFAULT_FILTER };
		const { search, best, gear, bestGear } = both(options, { [SLOT.chest]: [bestChest.id, ...decoys.map(i => i.id)], [SLOT.finger1]: [defenseRing.id] });
		expect(bestGear[SLOT.chest]!.id).toBe(bestChest.id);
		expect(bestGear[SLOT.finger1]!.id).toBe(defenseRing.id);
		expect(defenseOf(gear, gameData)).toBeGreaterThanOrEqual(320);
		expect(gear[SLOT.chest]!.id).toBe(bestChest.id);
		expect(search).toBeCloseTo(best, 6);
	});

	it('never returns a set that misses the hard requirement when one that holds it exists', () => {
		const worn = { chest: item('Warden Plate', 'chest', { defenseRating: 20 }) };
		const tempting = item('Berserker Plate', 'chest', { strength: 200 });
		const gameData = data([...Object.values(worn), tempting]);
		const options = { character: character(wearing(worn)), data: gameData, spec, filter: DEFAULT_FILTER };
		const { gear, search, best } = both(options, { [SLOT.chest]: [tempting.id] });
		expect(gear[SLOT.chest]!.id).toBe(worn.chest.id);
		expect(defenseOf(gear, gameData)).toBeGreaterThanOrEqual(320);
		expect(search).toBeCloseTo(best, 6);
	});

	it('reaches a set that holds the requirement from gear that misses it, when that takes two swaps', () => {
		// Worn gear misses the Defense. Each of two pieces adds half of what is missing.
		const worn = { chest: item('Thin Plate', 'chest', { strength: 10 }), legs: item('Thin Legs', 'legs', { strength: 10 }) };
		const chest = item('Guard Plate', 'chest', { defenseRating: 10 });
		const legs = item('Guard Legs', 'legs', { defenseRating: 10 });
		const gameData = data([...Object.values(worn), chest, legs]);
		const options = { character: character(wearing(worn)), data: gameData, spec, filter: DEFAULT_FILTER };
		const { gear, search, best } = both(options, { [SLOT.chest]: [chest.id], [SLOT.legs]: [legs.id] });
		expect(defenseOf(gear, gameData)).toBeGreaterThanOrEqual(320);
		expect(search).toBeCloseTo(best, 6);
	});
});
