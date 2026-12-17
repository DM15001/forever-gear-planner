import { describe, expect, it } from 'vitest';
import { automaticChoices, alternative, changes, sourceFits, type Restrictions } from './dpsChoices';
import { filterOf, readCharacter, specFor } from '../../tests/reference/evaluate';
import { loadGameData } from './gameData';

const limits: Restrictions = { noRaids: false, noRare: false, minPercent: 5, skipBosses: [12], skipItems: [] };
describe('DPS comparisons', () => {
	it('combines spawn and drop, keeps the boundary and rejects unknown chances', () => {
		const drop = { kind: 'drop' as const, spawnChance: 0.5 };
		expect(sourceFits({ ...drop, dropChance: 0.1 }, limits)).toBe(true);
		expect(sourceFits({ ...drop, dropChance: 0.09 }, limits)).toBe(false);
		expect(sourceFits(drop, limits)).toBe(false);
		expect(sourceFits({ ...drop, dropChance: 1, npcId: 12 }, limits)).toBe(false);
		expect(sourceFits({ kind: 'quest' }, limits)).toBe(true);
		expect(sourceFits(drop, { ...limits, minPercent: 0 })).toBe(true);
	});
	it('identifies suffixes, enchants and empty slots', () => {
		expect(changes([{ id: 1 }, { id: 2 }, null, null], [{ id: 1, enchant: 4 }, { id: 2, randomSuffix: 3 }, { id: 5 }, null])).toEqual([0, 1, 2]);
	});
	it('respects the item pool and refuses conflicting locks without mutating inputs', async () => {
		const character = readCharacter('fury-raid').character;
		const spec = specFor(character);
		const data = await loadGameData(spec);
		const filter = filterOf(character);
		const before = JSON.stringify([character, filter]);
		const result = alternative({ character, data, spec, filter }, { ...limits, owned: [] });
		const worn = new Set(character.gear.map(p => p?.id));
		expect(result.gear.every(p => !p || worn.has(p.id))).toBe(true);
		const other = [...data.itemById.values()].find(item => item.slot === 'head' && !worn.has(item.id))!;
		const locked = { ...character, plan: { 0: other.id }, planLocks: [0] };
		expect(() => alternative({ character: locked, data, spec, filter }, { ...limits, skipItems: [other.id] })).toThrow(/locked/);
		expect(JSON.stringify([character, filter])).toBe(before);
	});
});

it('builds cloneable worker alternatives for a real DPS character', async () => {
	const character = readCharacter('fury-raid').character;
	const spec = specFor(character);
	const data = await loadGameData(spec);
	const rows = automaticChoices(structuredClone({ character, spec, data, filter: filterOf(character) }));
	expect(rows.length).toBeGreaterThanOrEqual(3);
	expect(rows.some(row => row.label.includes('No raids'))).toBe(true);
}, 120000);
