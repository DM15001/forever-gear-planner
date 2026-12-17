import { describe, expect, it } from 'vitest';
import { isPlannerKey, STORAGE } from './storageKeys';

// These strings are in every visitor's browser. A changed one silently loses what is saved under it, so each is
// written out here a second time: renaming a key takes a deliberate change to this test and a migration.
describe('storage keys', () => {
	it('are the ones visitors already have data under', () => {
		expect(STORAGE.roster).toBe('forever-gear-planner.characters.v1');
		expect(STORAGE.legacyCharacter).toBe('forever-gear-planner.character.v1');
		expect(STORAGE.legacyFilter).toBe('forever-gear-planner.content.v1');
		expect(STORAGE.filterDefaults).toBe('forever-gear-planner.filter.defaults');
		expect(STORAGE.weights('mage-fire')).toBe('forever-gear-planner.weights.mage-fire.v2');
		expect(STORAGE.newsSeen).toBe('forever-gear-planner.news-seen');
		expect(STORAGE.groups).toBe('fgp.groups');
		expect(STORAGE.groupView).toBe('fgp.group');
		expect(STORAGE.options).toBe('fgp.options2');
		expect(STORAGE.theme).toBe('fgp.theme');
		expect(STORAGE.channelSwitch).toBe('fgp.channelSwitch');
		expect(STORAGE.contentOpen).toBe('fgp.contentOpen');
		expect(STORAGE.tour('main')).toBe('fgp.tour2');
		expect(STORAGE.tour('group')).toBe('fgp.tour2.group');
		expect(STORAGE.legacyRefineDepth).toBe('fgp.refineDepth');
	});

	it('every key counts as the planner\'s own, and nothing else does', () => {
		const keys = Object.values(STORAGE).map(key => (typeof key === 'function' ? key('x') : key));
		for (const key of keys) expect(isPlannerKey(key)).toBe(true);
		expect(isPlannerKey('theme')).toBe(false);
		expect(isPlannerKey('other-site.fgp.x')).toBe(false);
	});
});
