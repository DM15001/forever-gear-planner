import { describe, expect, it } from 'vitest';

import specJson from '../specs/enhancement-shaman.json';
import simExport from './__fixtures__/sim-export.json';
import { importCharacter } from './importCharacter';
import { addCharacter, characterLabel, decodeShare, EMPTY_ROSTER, encodeShare, removeActive, replaceActive, selectCharacter, sharedCharacter, shareUrl } from './roster';
import { GEAR_SLOTS } from './constants';
import type { Character, SpecConfig } from './types';

const spec = specJson as unknown as SpecConfig;
const base = importCharacter(JSON.stringify(simExport), spec).character;
const dwarf = { ...base, race: 'RaceDwarf', plan: { 0: 13404 }, planEnchants: { 0: 2543 } };
const orc = { ...base, race: 'RaceOrc', name: 'Thrallson' };

describe('roster', () => {
	it('adds, switches, replaces and removes characters', () => {
		let roster = addCharacter(addCharacter(EMPTY_ROSTER, dwarf), orc);
		expect(roster.active).toBe(1);
		roster = selectCharacter(roster, 0);
		roster = replaceActive(roster, { ...dwarf, name: 'Bronzebeard' });
		expect(roster.characters.map((c, i) => characterLabel(c, i, spec))).toEqual(['Bronzebeard', 'Thrallson']);
		roster = removeActive(roster);
		expect(roster.characters).toHaveLength(1);
		expect(characterLabel(roster.characters[roster.active], roster.active, spec)).toBe('Thrallson');
		expect(removeActive(roster)).toEqual(EMPTY_ROSTER);
	});

	it('names an unnamed character after its race and position', () => {
		expect(characterLabel(dwarf, 1, spec)).toBe('Dwarf 2');
		expect(characterLabel({ ...dwarf, race: null }, 0, spec)).toBe('Character 1');
	});
});

describe('share links', () => {
	it('carries a character and its plan through a link', () => {
		const url = shareUrl(dwarf, 'https://example.test/planner/#old');
		expect(url.startsWith('https://example.test/planner/#share=')).toBe(true);
		const back = sharedCharacter(new URL(url).hash)!;
		expect(back.gear).toEqual(dwarf.gear);
		expect(back.plan).toEqual({ 0: 13404 });
		expect(back.planEnchants).toEqual({ 0: 2543 });
		expect(back.race).toBe('RaceDwarf');
	});

	it('keeps names with non-Latin letters', () => {
		expect(decodeShare(encodeShare({ ...dwarf, name: 'Größenwahn Żubr' }))!.name).toBe('Größenwahn Żubr');
	});

	it('rejects broken codes and wrong shapes', () => {
		expect(decodeShare('not-a-code')).toBeNull();
		expect(decodeShare(btoa(JSON.stringify({ v: 1, c: { gear: [] } })))).toBeNull();
		expect(decodeShare(btoa(JSON.stringify({ v: 99, c: dwarf })))).toBeNull();
		expect(sharedCharacter('#tab=plan')).toBeNull();
	});

	it('drops fields the app does not know', () => {
		const code = btoa(JSON.stringify({ v: 1, c: { ...dwarf, extra: '<script>' } }));
		expect(decodeShare(code)).not.toHaveProperty('extra');
	});
});

describe('characterFromShareText', () => {
	it('reads a pasted share link and the bare code, and nothing else', async () => {
		const { characterFromShareText, encodeShare, shareUrl } = await import('./roster');
		const character = { name: 'Bogdan', race: 'RaceDwarf', level: 60, talents: '', professions: [], gear: Array.from({ length: 17 }, (_, i) => (i === 0 ? { id: 12640 } : null)), plan: { 1: 19491 } } as never;
		expect(characterFromShareText(shareUrl(character, 'https://example.org/planner/'))?.name).toBe('Bogdan');
		expect(characterFromShareText(` ${encodeShare(character)} `)?.gear[0]?.id).toBe(12640);
		expect(characterFromShareText('{ "class": "shaman" }')).toBeNull();
		expect(characterFromShareText('hello')).toBeNull();
	});
});

describe('a group link', () => {
	it('carries every character and survives the round trip', async () => {
		const { groupUrl, groupFromShareText, addGroup } = await import('./roster');
		const one = { name: 'Bogdan', specId: 'warrior-fury', race: 'dwarf', level: 60, talents: '', professions: [], gear: GEAR_SLOTS.map((_, i) => (i === 0 ? { id: 12345 } : null)), plan: { 1: 222 }, planEnchants: {} } as unknown as Character;
		const two = { ...one, name: 'Friend' };
		const url = await groupUrl([one, two], 'https://example.test/planner/#old');
		expect(url.startsWith('https://example.test/planner/#group=')).toBe(true);
		const back = await groupFromShareText(url);
		expect(back?.map(c => c.name)).toEqual(['Bogdan', 'Friend']);
		expect(back?.[0].gear[0]).toEqual({ id: 12345 });
		const first = addGroup(EMPTY_ROSTER, back!);
		expect(first.added).toBe(2);
		expect(addGroup(first.roster, back!).added).toBe(0);
		expect(await groupFromShareText('https://example.test/#group=nonsense')).toBeNull();
	});
});

describe('a share link carries what the plan was made with', () => {
	it('keeps the content choice, locks, enemy and sim setup, and drops what does not hold up', async () => {
		const { decodeShare, encodeShare } = await import('./roster');
		const { DEFAULT_FILTER } = await import('./scoring');
		const gear = Array.from({ length: 17 }, () => null);
		const character = { race: 'RaceGnome', level: 60, talents: '', professions: [], gear, plan: { 12: 16022 }, planEnchants: {}, planLocks: [12, 99], hitTarget: 12, fight: { mobType: 'Dragonkin' }, consumables: { foodId: 1, elixirIds: [2, 3] } } as never;
		const back = decodeShare(encodeShare(character, { ...DEFAULT_FILTER, raids: [2159], ownCraftsOnly: true }))!;
		expect(back.content?.raids).toEqual([2159]);
		expect(back.content?.ownCraftsOnly).toBe(true);
		expect(back.planLocks).toEqual([12]);
		expect(back.hitTarget).toBe(12);
		expect(back.fight).toEqual({ mobType: 'Dragonkin' });
		expect(back.consumables).toEqual({ foodId: 1, elixirIds: [2, 3] });
		// A link from before carries none of it and still opens.
		expect(decodeShare(encodeShare({ race: null, level: null, talents: '', professions: [], gear } as never))?.content).toBeUndefined();
	});
});
