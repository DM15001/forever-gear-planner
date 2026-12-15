import { describe, expect, it } from 'vitest';

import specJson from '../specs/enhancement-shaman.json';
import simExport from './__fixtures__/sim-export.json';
import { GEAR_SLOTS } from './constants';
import { dataFor, type GameData, loadGameData } from './gameData';
import { importCharacter } from './importCharacter';
import { clash, DEFAULT_FILTER, EVERYTHING, isObtainable, isRareRaidDrop, notYetAvailable, OPEN_RAIDS, raidPatternOf, type Gear, oneRandomRoll, plannableEnchants, plannedGear, planWithCost, scoreSet, setChanges, setStandings, slotCandidates, type SourceFilter, suggestPlan, tierSets, untangledPlan, usableSources } from './scoring';
import { vendorReputation } from './stats';
import type { Character, Item, SpecConfig } from './types';

const spec = specJson as unknown as SpecConfig;
// These tests count in the build file's own points (the spec is read raw, not turned into DPS), with numbers
// checked by hand. Whole-weapon values are in DPS and would mix units here, so they are left out; the test
// "scores a weapon the simulator measured as a whole" puts its own in.
const loaded = await loadGameData();
const imported = importCharacter(JSON.stringify(simExport), spec).character;
// The measured values change with every measurement (GitHub Actions rewrites src/data/simValues), so nothing the
// test character wears may carry one: its hand-checked numbers would move with them. Tests that are about a
// measured value put the item or set on themselves.
const wornIds = new Set(imported.gear.flatMap(p => (p ? [p.id] : [])));
const wornSets = new Set([...wornIds].map(id => loaded.itemById.get(id)?.setId).filter((id): id is number => id !== undefined));
const data = {
	...loaded,
	simValues: {
		...loaded.simValues,
		weapons: undefined,
		items: new Map([...loaded.simValues.items].filter(([id]) => !wornIds.has(id))),
		sets: new Map([...loaded.simValues.sets].filter(([id]) => !wornSets.has(id))),
	},
};
const dwarf: Character = { ...imported, race: 'RaceDwarf', professions: ['Skinning', 'Leatherworking'], gear: imported.gear.map(p => (p ? { id: p.id } : null)) };
const options = { character: dwarf, data, spec, filter: DEFAULT_FILTER };
const HEAD = 0;
const MAIN_HAND = 14;

describe('scoreSet', () => {
	it('matches the hand-checked score of the test character', () => {
		// 1291 from the stat weights, checked by hand when the data script was written.
		expect(Math.round(scoreSet(dwarf.gear, dwarf, data, spec).score)).toBe(1291);
	});

	it('stops valuing hit rating at the cap', () => {
		// Two made-up items with 50 hit rating each. A Dwarf needs 7% from gear, so only 70 of the 100 count.
		const fake = (id: number, slot: 'neck' | 'back') => ({ id, name: `Fake ${id}`, slot, quality: 'rare', stats: { hitRating: 50 } });
		const fakeData = { ...data, itemById: new Map([[1, fake(1, 'neck')], [2, fake(2, 'back')]]) } as typeof data;
		const gearOf = (...ids: (number | null)[]) => GEAR_SLOTS.map((_, i) => (ids[i] ? { id: ids[i]! } : null));
		const weight = spec.weights.stats.hitRating;
		expect(scoreSet(gearOf(null, 1), dwarf, fakeData, spec).score).toBeCloseTo(50 * weight);
		const both = scoreSet(gearOf(null, 1, null, 2), dwarf, fakeData, spec);
		expect(both.score).toBeCloseTo(70 * weight);
		expect(both.hit.ratingOver).toBe(30);
		// An Orc has no racial hit and needs the full 8%.
		expect(scoreSet(gearOf(null, 1, null, 2), { ...dwarf, race: 'RaceOrc' }, fakeData, spec).score).toBeCloseTo(80 * weight);
	});
});

describe('slotCandidates', () => {
	const head = slotCandidates(HEAD, dwarf.gear, options);

	it('only offers items for that slot, best first, without the equipped one', () => {
		expect(head.length).toBeGreaterThan(50);
		expect(head.every(c => c.item.slot === 'head')).toBe(true);
		expect(head.some(c => c.item.id === dwarf.gear[HEAD]!.id)).toBe(false);
		expect(head[0].delta).toBeGreaterThanOrEqual(head[1].delta);
		expect(head[0].delta).toBeGreaterThan(0);
	});

	it('hides Horde-only items from an Alliance character and the reverse', () => {
		const horde = slotCandidates(HEAD, dwarf.gear, { ...options, character: { ...dwarf, race: 'RaceOrc' } });
		const skyfury = 20134; // Skyfury Helm, Horde quest reward
		expect(head.some(c => c.item.id === skyfury)).toBe(false);
		expect(horde.some(c => c.item.id === skyfury)).toBe(true);
	});

	it('leaves out PvP rewards unless asked for', () => {
		const withPvp = slotCandidates(MAIN_HAND, dwarf.gear, { ...options, filter: { ...DEFAULT_FILTER, pvp: true } });
		const without = slotCandidates(MAIN_HAND, dwarf.gear, options);
		expect(withPvp.length).toBeGreaterThan(without.length);
		expect(without.every(c => c.item.sources?.some(s => s.kind !== 'pvp') ?? true)).toBe(true);
	});

	it('offers only two-handers for the main hand and nothing for the off hand', () => {
		expect(slotCandidates(MAIN_HAND, dwarf.gear, options).every(c => c.item.weapon?.hand === 'twoHand')).toBe(true);
		expect(slotCandidates(15, dwarf.gear, options)).toEqual([]);
	});

	it('does not offer a unique ring that already sits in the other ring slot', () => {
		const uniqueRing = slotCandidates(10, dwarf.gear, options).find(c => c.item.unique)!.item;
		const wearingIt = dwarf.gear.map((p, i) => (i === 11 ? { id: uniqueRing.id } : p));
		expect(slotCandidates(10, wearingIt, options).some(c => c.item.id === uniqueRing.id)).toBe(false);
	});
});

describe('suggestPlan', () => {
	const plan = suggestPlan(options);
	const planned = plannedGear({ ...dwarf, plan });
	const totals = scoreSet(planned, dwarf, data, spec);

	it('improves the set and leaves no single swap that helps', () => {
		expect(totals.score).toBeGreaterThan(scoreSet(dwarf.gear, dwarf, data, spec).score + 500);
		for (let slot = 0; slot < GEAR_SLOTS.length; slot++) {
			const top = slotCandidates(slot, planned, options)[0];
			if (top) expect(top.delta).toBeLessThanOrEqual(0.01);
		}
	});

	it('does not stack hit far past the cap', () => {
		expect(totals.hit.ratingOver).toBeLessThan(10);
	});

	it('never plans the same unique item twice', () => {
		const ids = planned.filter(p => p && data.itemById.get(p.id)?.unique).map(p => p!.id);
		expect(new Set(ids).size).toBe(ids.length);
	});
});

describe('Tier 0.5 filter', () => {
	const setId = spec.tier05Set!.setId;
	const without = { ...options, filter: { ...DEFAULT_FILTER, tierSlots: [] } };

	it('offers the set by default and hides it when switched off', () => {
		const SHOULDER = 2;
		expect(slotCandidates(SHOULDER, dwarf.gear, options).some(c => c.item.setId === setId)).toBe(true);
		expect(slotCandidates(SHOULDER, dwarf.gear, without).some(c => c.item.setId === setId)).toBe(false);
	});

	it('leaves the Tier 0.5 set out when its questline is switched off, and keeps Tier 0', () => {
		const SHOULDER = 2;
		const noQuest = { ...options, filter: { ...DEFAULT_FILTER, tier05: false } };
		const list = slotCandidates(SHOULDER, dwarf.gear, noQuest);
		expect(list.some(c => c.item.setId === setId)).toBe(false);
		expect(list.some(c => c.item.setId === tierSets(spec)!.tier0)).toBe(true);
	});

	it('allows set pieces only in the ticked slots, Tier 0 included', () => {
		const SHOULDER = 2;
		const WRIST = 5;
		const wristsOnly = { ...options, filter: { ...DEFAULT_FILTER, tierSlots: ['wrist'] } };
		const tier0 = tierSets(spec)!.tier0;
		const sets = (slot: number, o: typeof options) => slotCandidates(slot, dwarf.gear, o).filter(c => c.item.setId === setId || c.item.setId === tier0);
		expect(sets(WRIST, wristsOnly).length).toBeGreaterThan(0);
		expect(sets(SHOULDER, wristsOnly)).toHaveLength(0);
		expect(sets(SHOULDER, options).some(c => c.item.setId === tier0)).toBe(true);
		for (const id of Object.values(suggestPlan(wristsOnly))) {
			const item = data.itemById.get(id)!;
			if (item.setId === setId || item.setId === tier0) expect(item.slot).toBe('wrist');
		}
	});

	it('holds at least the number of set pieces asked for, and says what that costs', () => {
		const count = (plan: Record<number, number>) => {
			const gear = plannedGear({ ...dwarf, plan }, data);
			const tiers = tierSets(spec)!;
			return Math.max(...[tiers.tier0, tiers.tier05].map(id => gear.filter(p => p && data.itemById.get(p.id)?.setId === id).length));
		};
		const forced = planWithCost({ ...options, filter: { ...DEFAULT_FILTER, tierMinimum: 8 } });
		expect(count(forced.plan)).toBe(8);
		expect(forced.tierCount).toBe(8);
		expect(forced.tierCost).toBeGreaterThanOrEqual(0);
		// Only three slots ticked: no more than three can be reached, and the result says so.
		const three = planWithCost({ ...options, filter: { ...DEFAULT_FILTER, tierMinimum: 4, tierSlots: ['wrist', 'waist', 'feet'] } });
		expect(three.tierCount).toBe(3);
		expect(planWithCost(options).tierCount).toBeUndefined();
	});

	it('plans a set without any Tier 0.5 piece when switched off', () => {
		const plan = suggestPlan(without);
		expect(Object.values(plan).some(id => data.itemById.get(id)?.setId === setId)).toBe(false);
		expect(Object.values(suggestPlan(options)).some(id => data.itemById.get(id)?.setId === setId)).toBe(true);
	});
});

describe('reputation filter', () => {
	const noRep = { ...options, filter: { ...DEFAULT_FILTER, rep: false } };
	const DON_JULIOS_BAND = 19325; // sold by the Alterac Valley quartermasters, listed as a plain vendor item

	const withPvp = { ...options, filter: { ...DEFAULT_FILTER, pvp: true } };
	const has = (list: { item: { id: number } }[], id: number) => list.some(c => c.item.id === id);

	it('treats battleground quartermasters as PvP: the PvP switch decides, the reputation switch does not', () => {
		expect(has(slotCandidates(10, dwarf.gear, withPvp), DON_JULIOS_BAND)).toBe(true);
		expect(has(slotCandidates(10, dwarf.gear, { ...withPvp, filter: { ...withPvp.filter, rep: false } }), DON_JULIOS_BAND)).toBe(true);
		expect(has(slotCandidates(10, dwarf.gear, { ...withPvp, filter: { ...withPvp.filter, excludedReputations: ['Stormpike Guard'] } }), DON_JULIOS_BAND)).toBe(false);
		// Without the PvP switch nothing from a battleground is offered.
		expect(has(slotCandidates(10, dwarf.gear, options), DON_JULIOS_BAND)).toBe(false);
	});

	it('does not let a vendor entry bring a PvP item back', () => {
		// Highlander's Mail Pauldrons: League of Arathor at Exalted, also listed under the quartermaster as a vendor item.
		const pauldrons = data.itemById.get(20056);
		if (pauldrons) {
			expect(usableSources(pauldrons, 'alliance', DEFAULT_FILTER)).toHaveLength(0);
			expect(usableSources(pauldrons, 'alliance', withPvp.filter).length).toBeGreaterThan(0);
		}
		for (const item of data.itemById.values()) {
			if (item.sources?.some(s => s.kind === 'pvp')) expect(usableSources(item, undefined, DEFAULT_FILTER).filter(s => s.kind === 'vendor')).toHaveLength(0);
		}
	});

	it('does not offer a crafted item through the drop of its pattern', () => {
		// Gloves of Spell Mastery: tailored; the data also lists the creature that drops the pattern.
		const gloves = data.itemById.get(14146);
		if (!gloves) return;
		expect(usableSources(gloves, 'alliance', { ...DEFAULT_FILTER, crafted: false, drop: true })).toHaveLength(0);
		expect(usableSources(gloves, 'alliance', { ...DEFAULT_FILTER, crafted: true }).map(s => s.kind)).toEqual(['crafted']);
	});

	it('leaves out a battleground reward when that battleground is switched off, PvP on or not', () => {
		// Outrider's Plate Legguards: sold by the Warsong Outriders' quartermaster, and also listed as plain "PvP".
		const pants = [...data.itemById.values()].find(item => item.sources?.some(s => s.kind === 'vendor' && s.npcId === 14754) && item.sources.some(s => s.kind === 'pvp'));
		if (!pants) return;
		const pvpOn = { ...DEFAULT_FILTER, pvp: true };
		expect(usableSources(pants, 'horde', pvpOn).length).toBeGreaterThan(0);
		expect(usableSources(pants, 'horde', { ...pvpOn, excludedReputations: [...pvpOn.excludedReputations, 'Warsong Outriders'] })).toHaveLength(0);
		expect(usableSources(pants, 'horde', DEFAULT_FILTER)).toHaveLength(0);
	});

	it('counts quests done inside a battleground as PvP of that battleground', () => {
		// Alterac Valley quest rewards, listed as plain quests: Ice Barbed Spear, Cold Forged Hammer.
		const spear = [19106, 20648].map(id => data.itemById.get(id)).find(Boolean)!;
		expect(usableSources(spear, 'alliance', DEFAULT_FILTER)).toHaveLength(0);
		expect(usableSources(spear, 'alliance', withPvp.filter).length).toBeGreaterThan(0);
		expect(usableSources(spear, 'alliance', { ...withPvp.filter, excludedReputations: ['Stormpike Guard'] })).toHaveLength(0);
	});

	it('scores a weapon the simulator measured as a whole by that number, not by its stats', () => {
		const weapons = [...data.itemById.values()].filter(i => i.slot === 'weapon' && i.weapon?.hand === 'twoHand');
		const [reference, other] = weapons;
		const gearWith = (id: number): Gear => GEAR_SLOTS.map((_, i) => (i === MAIN_HAND ? { id } : null));
		const plain = scoreSet(gearWith(other.id), dwarf, data, spec).score - scoreSet(gearWith(reference.id), dwarf, data, spec).score;
		const measured = { ...data, simValues: { ...data.simValues, weapons: { byItem: new Map([[other.id, { mainHand: plain - 40 }]]), reference: { mainHand: reference.id } } } };
		const whole = scoreSet(gearWith(other.id), dwarf, measured, spec).score - scoreSet(gearWith(reference.id), dwarf, measured, spec).score;
		// 40 DPS below what its DPS and stats promise: the measured number wins, and the reference stays the zero point.
		expect(whole).toBeCloseTo(plain - 40, 5);
		// The weapon's stats still show in the totals.
		expect(scoreSet(gearWith(other.id), dwarf, measured, spec).stats).toEqual(scoreSet(gearWith(other.id), dwarf, data, spec).stats);
	});

	it('leaves a set bonus out of the score when the set is switched off', () => {
		const setId = [...data.simValues.sets.keys()][0];
		const step = Math.min(...data.simValues.sets.get(setId)!.keys());
		const pieces = [...data.itemById.values()].filter(i => i.setId === setId);
		const bySlot = new Map<number, number>();
		for (const item of pieces) {
			const slot = GEAR_SLOTS.findIndex((s, i) => s.kind === item.slot && !bySlot.has(i));
			if (slot >= 0 && bySlot.size < step) bySlot.set(slot, item.id);
		}
		const gear: Gear = GEAR_SLOTS.map((_, i) => (bySlot.has(i) ? { id: bySlot.get(i)! } : null));
		const off = dataFor(data, undefined, [setId]);
		const worth = data.simValues.sets.get(setId)!.get(step)!;
		expect(scoreSet(gear, dwarf, data, spec).score - scoreSet(gear, dwarf, off, spec).score).toBeCloseTo(worth, 5);
		expect(setStandings(gear, off).get(setId)).toMatchObject({ ignored: true, reached: 0 });
	});

	it('says when a swap breaks or activates a set bonus', () => {
		const setItems = [...data.itemById.values()].filter(i => i.setId !== undefined && data.simValues.sets.has(i.setId!));
		const setId = setItems[0].setId!;
		const steps = [...data.simValues.sets.get(setId)!.keys()].sort((a, b) => a - b);
		const pieces = setItems.filter(i => i.setId === setId);
		const bySlot = new Map<number, number>();
		for (const item of pieces) {
			const slot = GEAR_SLOTS.findIndex((s, i) => s.kind === item.slot && !bySlot.has(i));
			if (slot >= 0 && bySlot.size < steps[0]) bySlot.set(slot, item.id);
		}
		expect(bySlot.size).toBe(steps[0]);
		const full: Gear = GEAR_SLOTS.map((_, i) => (bySlot.has(i) ? { id: bySlot.get(i)! } : null));
		const oneOut = full.map((piece, i) => (i === [...bySlot.keys()][0] ? null : piece));
		expect(setStandings(full, data).get(setId)?.reached).toBe(steps[0]);
		expect(setChanges(full, oneOut, data)).toMatchObject([{ kind: 'breaks', step: steps[0] }]);
		expect(setChanges(oneOut, full, data)).toMatchObject([{ kind: 'activates', step: steps[0] }]);
		expect(setChanges(full, full, data)).toEqual([]);
	});

	it('keeps one row for random-suffix items and holds the others of level 50 to 60 for it', () => {
		const row = (id: number, delta: number, random: boolean, reqLvl = 55) => ({ item: { id, reqLvl, ...(random ? { randomSuffixOptions: [1] } : {}) } as unknown as Item, delta, incomplete: false });
		const { list, others } = oneRandomRoll([row(1, 9.04, true), row(2, 9.01, true), row(3, 8, false), row(4, 7.5, true), row(7, 7.2, true, 44), row(5, 7, false), row(6, 1, true)], 6);
		expect(list.map(c => c.item.id)).toEqual([1, 3, 5, 6]);
		expect(others.get(1)?.map(c => c.item.id)).toEqual([2, 4]);
	});

	it('keeps plain vendors when reputation is off', () => {
		const ARCANOWEAVE_CLOAK = 272411; // Pix Xizzix, a currency vendor
		expect(slotCandidates(3, dwarf.gear, noRep).some(c => c.item.id === ARCANOWEAVE_CLOAK)).toBe(true);
	});

	it('plans a set without reputation rewards when switched off', () => {
		const plan = suggestPlan(noRep);
		for (const id of Object.values(plan)) {
			const sources = data.itemById.get(id)?.sources ?? [];
			if (sources.length) expect(sources.some(s => s.kind !== 'rep' && !vendorReputation(s))).toBe(true);
		}
	});
});

describe('own crafts only', () => {
	const own = { ...options, filter: { ...DEFAULT_FILTER, ownCraftsOnly: true } };
	const BELT_OF_THE_ARCHMAGE = 18405; // Tailoring
	const SPIRITCALLER_TREADS = 273935; // Leatherworking

	it('hides crafts of other professions but keeps the character\u2019s own', () => {
		expect(slotCandidates(7, dwarf.gear, options).some(c => c.item.id === BELT_OF_THE_ARCHMAGE)).toBe(true);
		expect(slotCandidates(7, dwarf.gear, own).some(c => c.item.id === BELT_OF_THE_ARCHMAGE)).toBe(false);
		// The Spiritcaller patterns come from the new raids, so the set only shows with that raid switched on.
		expect(slotCandidates(9, dwarf.gear, { ...own, filter: { ...own.filter, raids: OPEN_RAIDS } }).some(c => c.item.id === SPIRITCALLER_TREADS)).toBe(true);
		expect(slotCandidates(9, dwarf.gear, own).some(c => c.item.id === SPIRITCALLER_TREADS)).toBe(false);
	});
});

describe('raid quest rewards', () => {
	it('are offered only with their raid switched on, like raid drops', () => {
		const ONYXIA_TOOTH_PENDANT = 18404;
		expect(data.itemById.has(ONYXIA_TOOTH_PENDANT)).toBe(true);
		expect(slotCandidates(1, dwarf.gear, options).some(c => c.item.id === ONYXIA_TOOTH_PENDANT)).toBe(false);
		expect(Object.values(suggestPlan(options))).not.toContain(ONYXIA_TOOTH_PENDANT);
		expect(slotCandidates(1, dwarf.gear, { ...options, filter: { ...DEFAULT_FILTER, raids: OPEN_RAIDS } }).some(c => c.item.id === ONYXIA_TOOTH_PENDANT)).toBe(true);
	});
});

describe('items WoWSims has no icon for', () => {
	it('borrow one, so no slot shows an empty frame', () => {
		expect([...data.itemById.values()].filter(item => !item.icon).map(item => item.name)).toEqual([]);
		// The token version of a set piece takes the artwork of the crafted piece of the same name.
		expect(data.itemById.get(280954)!.icon).toBe(data.itemById.get(273932)!.icon);
	});
});

describe('a set switched off in Content Selection', () => {
	it('is left out whole: its pieces are not offered either', () => {
		const piece = data.itemById.get(280954)!; // Spiritcaller Leggings, The Spiritcaller's Rage
		const open = { ...EVERYTHING, unknown: true };
		const character = { race: 'RaceDwarf', level: 60, talents: '', professions: [], gear: [] } as unknown as Parameters<typeof isObtainable>[1];
		expect(isObtainable(piece, character, 'alliance', open, spec)).toBe(true);
		expect(isObtainable(piece, character, 'alliance', { ...open, ignoredSets: [piece.setId!] }, spec)).toBe(false);
	});
});

describe('raid drops and the raid switches', () => {
	it('a boss drop WoWSims files under its own zone id follows the planner switch of that raid', () => {
		const hatchet = data.itemById.get(278227)!; // Dreadmire Hatchet, Old Gloomlurker, Hyjal Summit
		expect(usableSources(hatchet, undefined, DEFAULT_FILTER)).toHaveLength(0);
		expect(usableSources(hatchet, undefined, { ...DEFAULT_FILTER, raids: [9900002] }).length).toBeGreaterThan(0);
		expect(usableSources(hatchet, undefined, { ...DEFAULT_FILTER, raids: [9900003] })).toHaveLength(0);
	});
	it('the rare chase pieces can be left out with one switch', () => {
		const rare = data.itemById.get(278504)!; // Gharalis' Nightmare, item level 75
		const hyjal = { ...DEFAULT_FILTER, raids: [9900002] };
		expect(isRareRaidDrop(rare)).toBe(true);
		expect(isRareRaidDrop(data.itemById.get(278227)!)).toBe(false);
		expect(usableSources(rare, undefined, hyjal).length).toBeGreaterThan(0);
		expect(usableSources(rare, undefined, { ...hyjal, rareRaidDrops: false })).toHaveLength(0);
		// Ordinary drops of the same raid stay.
		expect(usableSources(data.itemById.get(278227)!, undefined, { ...hyjal, rareRaidDrops: false }).length).toBeGreaterThan(0);
	});
	it('no raid drop is left under a zone id that no switch names', () => {
		const stranded = [...data.itemById.values()].filter(item => item.sources?.some(source => [16597, 16871].includes(source.zoneId ?? -1)));
		expect(stranded.map(item => item.name)).toEqual([]);
	});
});

describe('rewards of a reputation gained only inside a raid', () => {
	it('count with that raid switched on and not without it', () => {
		const ring = data.itemById.get(275981)!; // Warden's Signet of Ferocity, The Watchers
		expect(ring.sources?.some(source => source.repFaction === 'The Watchers')).toBe(true);
		expect(notYetAvailable(ring)).toBeUndefined();
		expect(usableSources(ring, undefined, DEFAULT_FILTER)).toHaveLength(0);
		expect(usableSources(ring, undefined, { ...DEFAULT_FILTER, raids: [9900003] }).length).toBeGreaterThan(0);
		expect(usableSources(ring, undefined, { ...DEFAULT_FILTER, raids: [9900003], excludedReputations: ['The Watchers'] })).toHaveLength(0);
	});
});

describe('custom weights', () => {
	it('change the score', () => {
		const strengthOnly = { ...spec, weights: { ...spec.weights, mainHandDps: 0, stats: { strength: 1 } } };
		expect(scoreSet(dwarf.gear, dwarf, data, strengthOnly).score).toBe(scoreSet(dwarf.gear, dwarf, data, spec).stats.strength);
	});
});

describe('measured effects in the score', () => {
	const BLACKHANDS_BREADTH = 13965;
	const worth = data.simValues.items.get(BLACKHANDS_BREADTH)!;

	it('adds the worth of an item\u2019s effect', () => {
		expect(worth).toBeGreaterThan(8);
		const withTrinket = dwarf.gear.map((p, i) => (i === 13 ? { id: BLACKHANDS_BREADTH } : p));
		const without = dwarf.gear.map((p, i) => (i === 13 ? null : p));
		const totals = scoreSet(withTrinket, dwarf, data, spec);
		expect(totals.effectScore).toBeCloseTo(worth);
		expect(totals.score - scoreSet(without, dwarf, data, spec).score).toBeCloseTo(worth);
	});

	it('adds a set bonus once enough pieces are worn', () => {
		const setId = spec.tier05Set!.setId;
		const bonus = data.simValues.sets.get(setId)!;
		const smallest = Math.min(...bonus.keys());
		const pieces = [...data.itemById.values()].filter(i => i.setId === setId);
		const bySlot = new Map(pieces.map(i => [i.slot, i]));
		const slotIndex: Record<string, number> = { head: 0, shoulder: 2, chest: 4, wrist: 5, hands: 6, waist: 7, legs: 8, feet: 9 };
		const wear = (count: number) => {
			const chosen = [...bySlot].slice(0, count);
			return dwarf.gear.map((p, i) => chosen.find(([slot]) => slotIndex[slot] === i)?.[1] ?? p).map(x => (x ? { id: x.id } : null));
		};
		expect(scoreSet(wear(smallest - 1), dwarf, data, spec).effectScore).toBe(0);
		expect(scoreSet(wear(smallest), dwarf, data, spec).effectScore).toBeCloseTo(bonus.get(smallest)!);
	});

	it('no longer flags a measured item as incomplete', () => {
		const trinkets = slotCandidates(12, dwarf.gear, options);
		expect(trinkets.find(c => c.item.id === BLACKHANDS_BREADTH)?.incomplete).toBe(false);
	});
});

describe('plannedGear', () => {
	it('keeps the enchant of the slot when an item is swapped in', () => {
		const withEnchant: Character = { ...dwarf, gear: dwarf.gear.map((p, i) => (i === HEAD && p ? { ...p, enchant: 2543 } : p)), plan: { [HEAD]: 13404 } };
		expect(plannedGear(withEnchant)[HEAD]).toEqual({ id: 13404, enchant: 2543 });
	});
});

describe('random suffix items', () => {
	it('stay out unless switched on, and count with the suffix that suits the spec best', async () => {
		const { SPECS } = await import('./specs');
		const warlock = SPECS.find(s => s.id === 'warlock-affliction')!;
		const lockData = await loadGameData(warlock);
		const TEARFALL_BRACERS = 13409;
		const bracers = lockData.itemById.get(TEARFALL_BRACERS)!;
		expect(bracers.bestSuffixName).toBe('of Shadow Wrath');
		const lock: Character = { specId: warlock.id, race: 'RaceHuman', level: 60, talents: '', professions: [], gear: GEAR_SLOTS.map(() => null) };
		const wrist = GEAR_SLOTS.findIndex(s => s.kind === 'wrist');
		const ids = (filter: SourceFilter) => slotCandidates(wrist, lock.gear, { character: lock, data: lockData, spec: warlock, filter }).map(c => c.item.id);
		expect(ids({ ...DEFAULT_FILTER, randomSuffix: false })).not.toContain(TEARFALL_BRACERS);
		expect(ids({ ...DEFAULT_FILTER, randomSuffix: true })).toContain(TEARFALL_BRACERS);
		const planned = plannedGear({ ...lock, plan: { [wrist]: TEARFALL_BRACERS } }, lockData);
		expect(planned[wrist]).toEqual({ id: TEARFALL_BRACERS, randomSuffix: bracers.bestSuffix });
		expect(scoreSet(planned, lock, lockData, warlock).stats.shadowDamage).toBeGreaterThan(10);
	});
});

describe('items that are not in the game yet', () => {
	it('stay out of every list until switched on', async () => {
		const { SPECS } = await import('./specs');
		const mage = SPECS.find(s => s.id === 'mage-fire')!;
		const mageData = await loadGameData(mage);
		const ELEMENTAL_FOCUS_BAND = 20682;
		// Closed by its boss (Skaldrenox) and, since WoWSims 010d84c, also marked unreleased by WoWSims itself.
		expect(notYetAvailable(mageData.itemById.get(ELEMENTAL_FOCUS_BAND)!)).toMatch(/Skaldrenox|not list this item as released/);
		const char: Character = { specId: mage.id, race: 'RaceHuman', level: 60, talents: '', professions: [], gear: GEAR_SLOTS.map(() => null) };
		const ring = GEAR_SLOTS.findIndex(s => s.kind === 'finger');
		const ids = (filter: SourceFilter) => slotCandidates(ring, char.gear, { character: char, data: mageData, spec: mage, filter }).map(c => c.item.id);
		expect(ids(DEFAULT_FILTER)).not.toContain(ELEMENTAL_FOCUS_BAND);
		expect(ids({ ...DEFAULT_FILTER, notYetAvailable: true })).toContain(ELEMENTAL_FOCUS_BAND);
	});

	it('counts crafts from raid patterns and raid loot only with their raid switched on', () => {
		const closed = [...data.itemById.values()].filter(item => notYetAvailable(item)).map(item => item.name);
		expect(closed).not.toContain('The Unstoppable Force');
		const withRaids = { ...DEFAULT_FILTER, raids: OPEN_RAIDS };
		const faction = spec.races.find(r => r.id === dwarf.race)?.faction;
		const axe = [...data.itemById.values()].find(item => item.name === "Forest Defender's Axe")!;
		expect(raidPatternOf(axe)).toBeDefined();
		expect(usableSources(axe, faction, DEFAULT_FILTER)).toHaveLength(0);
		expect(usableSources(axe, faction, withRaids).length).toBeGreaterThan(0);
		const raidLoot = [...data.itemById.values()].filter(item => (item.sources ?? []).some(s => s.zoneKind === 'raid') && !item.unreleased);
		expect(raidLoot.length).toBeGreaterThan(50);
		for (const item of raidLoot.filter(item => item.sources!.every(s => s.zoneKind === 'raid'))) expect(usableSources(item, faction, DEFAULT_FILTER), item.name).toHaveLength(0);
		expect(raidLoot.some(item => usableSources(item, faction, withRaids).length > 0)).toBe(true);
		// Raids that are not open stay out, whatever is switched on.
		const everything = suggestPlan({ character: dwarf, data, spec, filter: { ...EVERYTHING, notYetAvailable: false } });
		for (const id of Object.values(everything)) expect(notYetAvailable(data.itemById.get(id)!) ?? '', data.itemById.get(id)?.name).toBe('');
		const plan = suggestPlan({ character: dwarf, data, spec, filter: DEFAULT_FILTER });
		for (const id of Object.values(plan)) expect((data.itemById.get(id)!.sources ?? []).some(s => s.zoneKind === 'raid'), data.itemById.get(id)?.name).toBe(false);
	});
});

describe('a worn trinket the plan moves to the other slot', () => {
	const gear = Array.from({ length: 17 }, () => null) as Gear;
	gear[12] = { id: 272438 };
	gear[13] = { id: 13968 };

	it('stays where it is, and the new piece takes the other slot', () => {
		const out = untangledPlan({ gear, plan: { 12: 16022, 13: 272438 }, planEnchants: {}, planLocks: [12] });
		expect(out.plan).toEqual({ 13: 16022 });
		expect(out.planLocks).toEqual([13]);
	});

	it('leaves other plans alone, also a second copy on purpose', () => {
		const second = { gear, plan: { 13: 272438 }, planEnchants: {} };
		expect(untangledPlan(second)).toBe(second);
		const plain = { gear, plan: { 12: 16022 }, planEnchants: {} };
		expect(untangledPlan(plain)).toBe(plain);
	});
});

describe('items that exclude each other', () => {
	it('treats two rings of one limit category as a clash', () => {
		const ring = (id: number, limitCategory?: number, unique?: boolean) => ({ id, limitCategory, unique }) as Item;
		expect(clash(ring(1, 710), ring(2, 710))).toBe(true);
		expect(clash(ring(1, 710), ring(1, 710))).toBe(true);
		expect(clash(ring(1, 710), ring(2, 475))).toBe(false);
		expect(clash(ring(1), ring(1))).toBe(false);
		expect(clash(ring(1, undefined, true), ring(1, undefined, true))).toBe(true);
	});
});

describe('PvP ranks', () => {
	it('reads the rank a reward needs from its name and leaves out what is above the chosen rank', async () => {
		const { pvpRankOf, usableSources, DEFAULT_FILTER } = await import('./scoring');
		const reward = (name: string) => ({ id: 1, name, slot: 'head', quality: 'epic', ilvl: 60, stats: {}, sources: [{ kind: 'pvp' }, { kind: 'vendor', npcId: 1 }] }) as never;
		expect(pvpRankOf(reward("Warlord's Silk Cowl"))).toBe(13);
		expect(pvpRankOf(reward("Grand Marshal's Longsword"))).toBe(14);
		expect(pvpRankOf(reward("Premier Centurion's Mail Boots"))).toBe(9);
		expect(pvpRankOf(reward("Knight-Lieutenant's Chain Boots"))).toBe(7);
		expect(pvpRankOf(reward('Stormpike Insignia Rank 6'))).toBe(0);
		const filter = { ...DEFAULT_FILTER, pvp: true };
		expect(usableSources(reward("Warlord's Silk Cowl"), undefined, { ...filter, pvpMaxRank: 12 })).toEqual([]);
		expect(usableSources(reward("Warlord's Silk Cowl"), undefined, { ...filter, pvpMaxRank: 13 }).length).toBeGreaterThan(0);
		expect(usableSources(reward("General's Silk Cowl"), undefined, { ...filter, pvpMaxRank: 12 }).length).toBeGreaterThan(0);
		expect(usableSources(reward('Stormpike Insignia Rank 6'), undefined, { ...filter, pvpMaxRank: 0 }).length).toBeGreaterThan(0);
	});
});

describe('an enchant marked as not obtainable yet', () => {
	it('is dropped from a saved plan, and the slot keeps what is worn', () => {
		const gear = GEAR_SLOTS.map((_, index) => (index === 6 ? { id: 1, enchant: 8206 } : null));
		const character = { gear, plan: {}, planEnchants: { 6: 2564 } } as unknown as Character;
		const data = { itemById: new Map(), closedEnchants: new Map([['hands', new Set([2564])]]) } as unknown as GameData;
		expect(plannedGear(character, data)[6]).toEqual({ id: 1, enchant: 8206 });
		expect(plannedGear(character, { itemById: new Map() } as unknown as GameData)[6]).toEqual({ id: 1, enchant: 2564 });
	});
});

describe('an effect tied to an enemy kind', () => {
	const values = { items: new Map([[22268, 6.43]]), itemsInFight: new Map([[22268, { 'mobType:Dragonkin': 12.25 }], [13382, { 'mobType:Undead': 0 }]]) };
	const base = { simValues: values } as unknown as GameData;
	it('counts with what was measured against that enemy', () => {
		expect(dataFor(base, { mobType: 'Dragonkin' }, undefined).simValues.items.get(22268)).toBe(12.25);
	});
	it('keeps its plain worth against anything else, and with no enemy picked', () => {
		expect(dataFor(base, { mobType: 'Demon' }, undefined).simValues.items.get(22268)).toBe(6.43);
		expect(dataFor(base, undefined, undefined).simValues.items.get(22268)).toBe(6.43);
		expect(values.items.get(22268)).toBe(6.43);
	});
});

describe('a weapon with a bonus against one kind of creature', () => {
	const weapons = { byItem: new Map([[11684, { mainHand: -14.09 }]]), inFight: new Map([[11684, { 'family:Orc': { mainHand: 9.62 } }]]), reference: {} };
	const base = { simValues: { items: new Map(), weapons } } as unknown as GameData;
	it('counts with what was measured in that fight, and plainly otherwise', () => {
		expect(dataFor(base, { family: 'Orc' }, undefined).simValues.weapons?.byItem.get(11684)?.mainHand).toBe(9.62);
		expect(dataFor(base, { family: 'Troll' }, undefined).simValues.weapons?.byItem.get(11684)?.mainHand).toBe(-14.09);
		expect(dataFor(base, undefined, undefined).simValues.weapons?.byItem.get(11684)?.mainHand).toBe(-14.09);
	});
});

describe('a plan with a two-hander', () => {
	const items = new Map<number, unknown>([
		[1, { id: 1, weapon: { hand: 'oneHand' } }],
		[2, { id: 2 }],
		[3, { id: 3, weapon: { hand: 'twoHand' } }],
		[4, { id: 4 }],
	]);
	const data = { itemById: items } as unknown as GameData;
	const main = GEAR_SLOTS.findIndex(slot => slot.key === 'mainHand');
	const off = GEAR_SLOTS.findIndex(slot => slot.key === 'offHand');
	const wearing = (mainId: number, offId: number | null) => GEAR_SLOTS.map((_, index) => (index === main ? { id: mainId } : index === off && offId ? { id: offId } : null));
	it('has no off hand, even when the plan forgot to clear it', () => {
		const planned = plannedGear({ gear: wearing(1, 2), plan: { [main]: 3 } } as unknown as Character, data);
		expect(planned[main]).toEqual({ id: 3 });
		expect(planned[off]).toBeNull();
	});
	it('gives way to an off hand planned under a worn two-hander', () => {
		const planned = plannedGear({ gear: wearing(3, null), plan: { [off]: 4 } } as unknown as Character, data);
		expect(planned[main]).toBeNull();
		expect(planned[off]).toEqual({ id: 4 });
	});
	it('leaves a one-hander and its off hand alone', () => {
		const planned = plannedGear({ gear: wearing(1, 2), plan: { [off]: 4 } } as unknown as Character, data);
		expect(planned[main]).toEqual({ id: 1 });
		expect(planned[off]).toEqual({ id: 4 });
	});
});

describe('an enchant left out in Content Selection', () => {
	const main = GEAR_SLOTS.findIndex(slot => slot.key === 'mainHand');
	const staff = { id: 3, weapon: { hand: 'twoHand', type: 'staff' } };
	const otherStaff = { id: 5, weapon: { hand: 'twoHand', type: 'staff' } };
	const blast = { effectId: 900, itemId: 9000, name: 'Enchant 2H Weapon - Big', slots: ['weapon'], only: 'twoHand', stats: { spellDamage: 40 } };
	const plain = { effectId: 901, itemId: 9001, name: 'Enchant Weapon - Small', slots: ['weapon'], stats: { spellDamage: 10 } };
	const base = { itemById: new Map<number, unknown>([[3, staff], [5, otherStaff]]), enchantsBySlot: new Map([['weapon', [blast, plain]]]) } as unknown as GameData;
	const hidden = { ...base, hiddenEnchants: new Set([9000]) } as GameData;
	const wearing = (enchant?: number) => GEAR_SLOTS.map((_, index) => (index === main ? { id: 3, ...(enchant ? { enchant } : {}) } : null));
	it('is not offered for the plan, the others are', () => {
		expect(plannableEnchants(main, staff as never, base).map(e => e.effectId)).toEqual([900, 901]);
		expect(plannableEnchants(main, staff as never, hidden).map(e => e.effectId)).toEqual([901]);
	});
	it('still counts on the piece that wears it, but does not move to another item', () => {
		expect(plannedGear({ gear: wearing(900), plan: {} } as unknown as Character, hidden)[main]).toEqual({ id: 3, enchant: 900 });
		expect(plannedGear({ gear: wearing(900), plan: { [main]: 5 } } as unknown as Character, hidden)[main]).toEqual({ id: 5 });
		expect(plannedGear({ gear: wearing(900), plan: { [main]: 5 } } as unknown as Character, base)[main]).toEqual({ id: 5, enchant: 900 });
	});
	it('is dropped from a plan that named it', () => {
		expect(plannedGear({ gear: wearing(), plan: {}, planEnchants: { [main]: 900 } } as unknown as Character, hidden)[main]).toEqual({ id: 3 });
		expect(plannedGear({ gear: wearing(), plan: {}, planEnchants: { [main]: 901 } } as unknown as Character, hidden)[main]).toEqual({ id: 3, enchant: 901 });
	});
});
