import { describe, expect, it } from 'vitest';
import type { Character } from '../types';
import { planKeyOf } from './refineJob';

// "Checked with the simulator" is shown while the key of the character equals the key the check was made for.
// So everything the simulation or the plan depends on has to be in the key.
const character = (changes: Partial<Character> = {}): Character => ({
	specId: 'warrior-fury',
	race: 'RaceOrc',
	level: 60,
	talents: '',
	professions: ['Engineering'],
	gear: [{ id: 100, enchant: 7 }, { id: 200 }, null],
	plan: { 1: 300 },
	planEnchants: { 1: 9 },
	...changes,
});
const checked = planKeyOf(character());
const stillChecked = (changes: Partial<Character>) => planKeyOf(character(changes)) === checked;

describe('what a simulator check was made for', () => {
	it('stays valid while nothing changes', () => {
		expect(stillChecked({})).toBe(true);
		expect(stillChecked({ name: 'Another name' })).toBe(true);
	});

	it('is void when only the enchant of a worn piece changes', () => {
		expect(stillChecked({ gear: [{ id: 100, enchant: 8 }, { id: 200 }, null] })).toBe(false);
		expect(stillChecked({ gear: [{ id: 100 }, { id: 200 }, null] })).toBe(false);
		expect(stillChecked({ gear: [{ id: 100, enchant: 7 }, { id: 200, enchant: 7 }, null] })).toBe(false);
	});

	it('is void when the random suffix of a worn piece changes', () => {
		expect(stillChecked({ gear: [{ id: 100, enchant: 7 }, { id: 200, randomSuffix: 5 }, null] })).toBe(false);
	});

	it('is void when a worn item, the plan or a planned enchant changes', () => {
		expect(stillChecked({ gear: [{ id: 101, enchant: 7 }, { id: 200 }, null] })).toBe(false);
		expect(stillChecked({ plan: { 1: 301 } })).toBe(false);
		expect(stillChecked({ planEnchants: { 1: 10 } })).toBe(false);
	});

	it('is void when the race, the professions or the build changes: the simulation uses all three', () => {
		expect(stillChecked({ race: 'RaceTroll' })).toBe(false);
		expect(stillChecked({ professions: ['Blacksmithing'] })).toBe(false);
		expect(stillChecked({ specId: 'warrior-arms' })).toBe(false);
	});

	it('is void when a tank changes its requirements: the check keeps to them', () => {
		expect(stillChecked({ tank: { profile: 'raid' } })).toBe(false);
	});

	it('is void when talents, buffs, consumables or the fight change', () => {
		expect(stillChecked({ talents: '5' })).toBe(false);
		expect(stillChecked({ buffs: { off: ['x'] } as never })).toBe(false);
		expect(stillChecked({ consumables: { flask: 1 } as never })).toBe(false);
		expect(stillChecked({ fight: { enemy: 'undead' } as never })).toBe(false);
	});

	it('does not mind the order in which a piece lists its fields', () => {
		expect(stillChecked({ gear: [{ enchant: 7, id: 100 }, { id: 200 }, null] })).toBe(true);
	});
});
