import { describe, expect, it } from 'vitest';
// @ts-expect-error a plain script without types
import { closedItems } from '../../scripts/closed-items.mjs';
import notAvailable from '../config/not-available.json';
import items from '../data/items.json';
import type { Item } from './types';
import { notYetAvailable } from './scoring';

const closed = closedItems(notAvailable, {}) as (item: { id: number; icon?: string; tag?: string; sources?: unknown[] }) => boolean;

describe('items the measurements leave out', () => {
	const config = {
		iconWords: { raid: 'artwork of a raid that is not open' },
		openRaidIcons: { _comment: 'text', 'raid[a-z]*hyjal': 9900002 },
		items: { 5: 'broken' },
		tags: { Closed: 'not yet' },
		zones: { 1377: 'closed zone' },
		npcs: {},
	};
	const rule = closedItems(config, { 6: true });

	it('measures an item with the artwork of an open raid', () => {
		expect(rule({ id: 1, icon: 'inv_staff_2h_raidhyjalc60_d_01' })).toBe(false);
	});
	it('leaves out an item with the artwork of a raid that is not open', () => {
		expect(rule({ id: 2, icon: 'inv_sword_raidnaxx_01' })).toBe(true);
	});
	it('leaves out closed items, closed tags, unknown procs and items only from closed zones', () => {
		expect(rule({ id: 5 })).toBe(true);
		expect(rule({ id: 6 })).toBe(true);
		expect(rule({ id: 7, tag: 'Closed' })).toBe(true);
		expect(rule({ id: 8, sources: [{ kind: 'drop', zoneId: 1377 }] })).toBe(true);
		expect(rule({ id: 9, sources: [{ kind: 'drop', zoneId: 1377 }, { kind: 'drop', zoneId: 2 }] })).toBe(false);
		expect(rule({ id: 10 })).toBe(false);
	});

	it('measures every item with raid artwork that the planner offers', () => {
		const offeredButSkipped = (items as unknown as Item[]).filter(item => item.icon?.includes('raid') && !item.unreleased && !notYetAvailable(item) && closed(item));
		expect(offeredButSkipped.map(item => item.name)).toEqual([]);
	});
});
