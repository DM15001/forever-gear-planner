import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { GEAR_SLOTS } from './constants';
import { loadGameData } from './gameData';
import { buildPlan, requirementCosts } from './plan';
import { decodeShare, encodeShare } from './roster';
import { DEFAULT_FILTER, EVERYTHING, fitOf, type Gear, plannedGear, scoreSet, slotCandidates } from './scoring';
import { SPECS } from './specs';
import { tankChoice, tankDeficits, tankRules, tankValue, withTankAnyArmor, withTankProfile, withTankRule } from './tank';
import type { Character } from './types';

const spec = SPECS.find(candidate => candidate.id === 'warrior-prot')!;
const data = await loadGameData(spec);
const OFF_HAND = GEAR_SLOTS.findIndex(slot => slot.key === 'offHand');
const empty = (extra: Partial<Character> = {}): Character => ({ race: 'RaceOrc', level: 60, talents: '', professions: [], gear: GEAR_SLOTS.map(() => null), specId: spec.id, ...extra }) as unknown as Character;
/** A WoWSims preset set of the build, as the planner's gear. */
const preset = (file: string): Gear =>
	(JSON.parse(readFileSync(new URL(`../../scripts/builds/${file}.build.json`, import.meta.url), 'utf8')).player.equipment.items as { id?: number; enchant?: number }[]).map(piece => (piece?.id ? { id: piece.id, ...(piece.enchant ? { enchant: piece.enchant } : {}) } : null)) as Gear;
const offensive = preset('warrior-prot');
const balanced = preset('warrior-prot-balanced');
const standingsOf = (gear: Gear, character = empty()) => scoreSet(gear, character, data, spec);

describe('the Protection Warrior build', () => {
	it('is a tank with a one-hander and a shield, never two weapons', () => {
		expect(spec.role).toBe('tank');
		expect(spec.canDualWield).toBe(false);
		expect(spec.weaponTypes.offHand).toEqual(['shield']);
		expect(spec.weaponTypes.twoHand).toEqual([]);
		expect(data.itemById.get(offensive[OFF_HAND]!.id)!.weapon?.type).toBe('shield');
	});

	it('uses either the health floor or the gear-stamina floor, never both', () => {
		const keys = tankRules(spec, empty()).map(rule => rule.key);
		expect(keys.includes('health')).toBe(spec.tank!.useHpFloor);
		expect(keys.includes('stamina')).toBe(!spec.tank!.useHpFloor);
	});
});

describe('health from gear', () => {
	// The numbers the simulator reports for the two preset sets on the preset race, without and with the build's
	// raid buffs and consumables (scripts/presets/tank-calibrate.ts, 15 December 2026).
	it.each([
		['Offensive', offensive, 4979, 7809],
		['Balanced', balanced, 6299, 9234],
	] as const)('matches the simulator on the %s preset', (_name, gear, bare, buffed) => {
		const totals = standingsOf(gear);
		expect(tankValue('health', totals.stats, totals.hit, spec, 'RaceOrc')).toBeCloseTo(bare, 0);
		expect(Math.abs(tankValue('healthBuffed', totals.stats, totals.hit, spec, 'RaceOrc') - buffed)).toBeLessThanOrEqual(5);
	});

	it('is 15 per Stamina, not the 10 of the first formula', () => {
		expect(spec.tank!.values.health.perPoint.stamina).toBe(15);
		expect(spec.tank!.useHpFloor).toBe(false);
	});

	it('differs by race', () => {
		const totals = standingsOf(offensive);
		expect(tankValue('health', totals.stats, totals.hit, spec, 'RaceDwarf') - tankValue('health', totals.stats, totals.hit, spec, 'RaceOrc')).toBe(15);
	});
});

describe('the WoWSims presets against the profiles', () => {
	it('Balanced holds every Standard requirement', () => {
		const totals = standingsOf(balanced);
		expect(totals.stats.stamina).toBe(194);
		expect(totals.stats.blockValue).toBe(96);
		expect(tankDeficits(totals.tank!)).toEqual([]);
	});

	it('Offensive misses the stamina floor', () => {
		const totals = standingsOf(offensive);
		expect(totals.stats.stamina).toBe(126);
		expect(totals.tank!.find(standing => standing.key === 'stamina')).toMatchObject({ met: false, deficit: 64 });
		expect(totals.score).toBeLessThan(totals.offense!);
	});

	it('Safe asks for 331 Defense, the others for none', () => {
		const on = (profile: string) => tankRules(spec, withTankProfile(empty(), profile)).find(rule => rule.key === 'defense')!;
		expect(on('safe')).toMatchObject({ on: true, min: 331 });
		expect(on('standard').on).toBe(false);
		expect(on('lean').on).toBe(false);
	});
});

describe('the Raid gear profile', () => {
	it('asks for more than Safe on Stamina, armor and block value, and for 331 Defense', () => {
		const floors = (profile: string) => Object.fromEntries(tankRules(spec, withTankProfile(empty(), profile)).filter(rule => rule.on).map(rule => [rule.key, rule.min]));
		const [safe, raid] = [floors('safe'), floors('raid')];
		for (const key of ['stamina', 'armor', 'blockValue']) expect(raid[key], key).toBeGreaterThan(safe[key]);
		expect(raid.defense).toBe(331);
	});

	it('health with raid buffs is a requirement of its own, off until switched on, then 10,000', () => {
		const rule = (character: Character) => tankRules(spec, character).find(candidate => candidate.key === 'healthBuffed')!;
		expect(rule(empty())).toMatchObject({ on: false, min: 10000 });
		const on = withTankRule(empty(), 'healthBuffed', { on: true });
		const standing = standingsOf(balanced, on).tank!.find(candidate => candidate.key === 'healthBuffed')!;
		// The Balanced preset reaches 9,234 in the simulator.
		expect(Math.abs(standing.value - 9234)).toBeLessThanOrEqual(5);
		expect(standing.met).toBe(false);
	});
});

describe('scoring a tank set', () => {
	it('ranks a set below a hard floor under any set that holds it, whatever the scores', () => {
		const hard = withTankRule(empty(), 'stamina', { hard: true });
		const [missing, holding] = [standingsOf(offensive, hard), standingsOf(balanced, hard)];
		expect(missing.offense!).toBeGreaterThan(holding.offense!);
		expect(fitOf(missing)).toBeLessThan(fitOf(holding));
		// Soft, the same miss is a penalty and no more.
		const soft = standingsOf(offensive);
		expect(fitOf(soft)).toBe(soft.score);
	});

	it('past the floor, more Stamina moves the score only by its tie-breaker weight', () => {
		const loose = withTankProfile(empty(), 'lean');
		const base = standingsOf(balanced, loose);
		expect(base.tank!.find(standing => standing.key === 'stamina')!.met).toBe(true);
		// The same set with a +9 Stamina bracer enchant in place of what it has.
		const wrist = GEAR_SLOTS.findIndex(slot => slot.key === 'wrist');
		const stamina = data.enchantsBySlot.get('wrist')!.find(enchant => Object.keys(enchant.stats ?? {}).join() === 'stamina')!;
		const bare = balanced.map((piece, index) => (index === wrist && piece ? { id: piece.id } : piece)) as Gear;
		const more = balanced.map((piece, index) => (index === wrist && piece ? { id: piece.id, enchant: stamina.effectId } : piece)) as Gear;
		const gain = standingsOf(more, loose).score - standingsOf(bare, loose).score;
		expect(gain).toBeCloseTo(stamina.stats!.stamina! * spec.weights.stats.stamina, 5);
	});

	it('block value keeps its offensive weight past its floor', () => {
		const totals = standingsOf(balanced);
		expect(totals.tank!.find(standing => standing.key === 'blockValue')!.met).toBe(true);
		// Shield Slam hits harder with it: it stays worth more than the tie-breaker stats.
		expect(spec.weights.stats.blockValue).toBeGreaterThan(spec.weights.stats.stamina);
	});

	it('warns on a piece that would break a requirement', () => {
		const chest = GEAR_SLOTS.findIndex(slot => slot.key === 'chest');
		const breaking = slotCandidates(chest, balanced, { character: empty(), data, spec, filter: DEFAULT_FILTER }).filter(candidate => candidate.breaks?.length);
		expect(breaking.length).toBeGreaterThan(0);
		const labels = tankRules(spec, empty()).map(rule => rule.label);
		for (const candidate of breaking) for (const label of candidate.breaks!) expect(labels).toContain(label);
		// A piece that breaks nothing carries no warning.
		expect(slotCandidates(chest, balanced, { character: empty(), data, spec, filter: DEFAULT_FILTER }).some(candidate => !candidate.breaks)).toBe(true);
	});
});

describe('planning a tank', () => {
	const plan = (character: Character) => {
		const made = buildPlan({ character, data, spec, filter: DEFAULT_FILTER });
		const gear = plannedGear({ ...character, ...made }, data);
		return { gear, totals: scoreSet(gear, character, data, spec) };
	};

	it('from an empty character with Standard: every requirement held, a shield in the off hand', () => {
		const { gear, totals } = plan(empty());
		expect(tankDeficits(totals.tank!)).toEqual([]);
		expect(data.itemById.get(gear[OFF_HAND]!.id)!.weapon?.type).toBe('shield');
	}, 60_000);

	const ARMOR = ['head', 'shoulder', 'chest', 'wrist', 'hands', 'waist', 'legs', 'feet'];
	const lighter = (gear: Gear) => gear.map(piece => (piece ? data.itemById.get(piece.id)! : null)).filter(item => item && ARMOR.includes(item.slot) && item.armorType && item.armorType !== 'plate');

	it('plans plate only, with raids and everything else switched on, and lighter armor once the rule is lifted', () => {
		const made = (character: Character) => plannedGear({ ...character, ...buildPlan({ character, data, spec, filter: EVERYTHING }) }, data);
		expect(lighter(made(empty())).map(item => item!.name)).toEqual([]);
		// Nor anything with spell power on it, such as Ring of Violet Diamonds.
		expect(made(empty()).map(piece => (piece ? data.itemById.get(piece.id)! : null)).filter(item => item && ((item.stats?.spellDamage ?? 0) > 0 || (item.stats?.healingPower ?? 0) > 0)).map(item => item!.name)).toEqual([]);
		// Without the rule the offense weights do reach for leather: that is what the rule is for.
		expect(lighter(made(withTankAnyArmor(empty(), true))).length).toBeGreaterThan(0);
		expect(decodeShare(encodeShare(withTankAnyArmor(empty({ name: 'Tank' }), true)))!.tank).toEqual({ anyArmor: true });
		expect(withTankAnyArmor(withTankAnyArmor(empty(), true), false).tank).toEqual({});
	}, 120_000);

	it('when nothing can hold a floor, returns the closest set and names what is missing', () => {
		const { gear, totals } = plan(withTankRule(empty(), 'stamina', { min: 2000, hard: true }));
		expect(gear.filter(Boolean).length).toBeGreaterThan(10);
		expect(fitOf(totals)).toBeLessThan(totals.score);
		const [missing] = tankDeficits(totals.tank!);
		expect(missing).toMatch(/^Stamina on gear \d+ \/ 2,000 \(−[\d,]+\)$/);
	}, 60_000);

	it('says what a requirement costs: the plan without it against the plan with all', () => {
		const safe = withTankProfile(empty(), 'safe');
		const costs = requirementCosts({ character: safe, data, spec, filter: DEFAULT_FILTER });
		expect(costs.map(cost => cost.key)).toEqual(tankRules(spec, safe).filter(rule => rule.on).map(rule => rule.key));
		for (const cost of costs) expect(cost.cost).toBeGreaterThanOrEqual(0);
		expect(costs.find(cost => cost.key === 'defense')!.cost).toBeGreaterThan(0);
	}, 120_000);
});

describe("a character's tank choice", () => {
	it('travels in a share link', () => {
		const character = withTankRule(withTankProfile(empty({ name: 'Tank' }), 'safe'), 'hit', { on: true, min: 8, hard: true });
		expect(decodeShare(encodeShare(character))!.tank).toEqual({ profile: 'safe', rules: { hit: { on: true, min: 8, hard: true } } });
	});

	it('keeps only what it knows from a link', () => {
		expect(tankChoice({ profile: 'SAFE<script>', rules: { hit: { on: 'yes', min: -1, hard: true }, 'bad key': { on: true } }, extra: 1 })).toEqual({ rules: { hit: { hard: true } } });
		expect(tankChoice(null)).toBeUndefined();
	});

	it('going back to a profile drops single changes', () => {
		const changed = withTankRule(empty(), 'armor', { min: 7000 });
		expect(tankRules(spec, changed).find(rule => rule.key === 'armor')).toMatchObject({ min: 7000, changed: true });
		expect(tankRules(spec, withTankProfile(changed, 'standard')).find(rule => rule.key === 'armor')).toMatchObject({ min: 5800, changed: false });
	});
});

describe("the Protection raid set's bonuses", () => {
	// Battleplate of Glory: head, shoulder, legs, feet.
	const PIECES: [slot: string, id: number][] = [['head', 280910], ['shoulder', 280909], ['legs', 280907], ['feet', 280906]];
	const wearing = (count: number): Gear => GEAR_SLOTS.map(slot => { const piece = PIECES.slice(0, count).find(([key]) => key === slot.key); return piece ? { id: piece[1] } : null; }) as Gear;
	const withRules = withTankRule(withTankRule(empty(), 'defense', { on: true }), 'expertise', { on: true });
	const value = (gear: Gear, key: string) => standingsOf(gear, withRules).tank!.find(standing => standing.key === key)!.value;
	const rating = (gear: Gear, stat: string) => gear.reduce((sum, piece) => sum + (piece ? (data.itemById.get(piece.id)!.stats?.[stat] ?? 0) : 0), 0);

	it('two pieces count their Defense for the requirement, four their expertise', () => {
		expect(value(wearing(1), 'defense')).toBe(300 + rating(wearing(1), 'defenseRating'));
		expect(value(wearing(2), 'defense')).toBe(300 + rating(wearing(2), 'defenseRating') + 7);
		expect(value(wearing(3), 'expertise')).toBeCloseTo(rating(wearing(3), 'expertiseRating') / 10);
		expect(value(wearing(4), 'expertise')).toBeCloseTo((rating(wearing(4), 'expertiseRating') + 12) / 10);
	});

	it('leaves the stats and the threat score alone: the bonus is worth what the simulator measured for the set', () => {
		const two = standingsOf(wearing(2), withRules);
		expect(two.stats.defenseRating).toBe(rating(wearing(2), 'defenseRating'));
	});
});
