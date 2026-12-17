import { describe, expect, it } from 'vitest';
import { specById } from '../specs';
import { scenarioSpec } from './scenario';

describe('the build a character is scored with', () => {
	it('is the build itself for a damage build', () => {
		const fire = specById('mage-fire');
		expect(scenarioSpec(fire, { talents: fire.talents ?? '' })).toBe(fire);
	});

	it('takes a healer\'s weights from the healing scenario the character picked', () => {
		const holy = specById('priest-holy');
		const tank = scenarioSpec(holy, { talents: holy.talents ?? '', healing: { style: 'tank', pressure: 'balanced', mending: false } });
		const raid = scenarioSpec(holy, { talents: holy.talents ?? '', healing: { style: 'group', pressure: 'endurance', mending: false } });
		expect(tank.weights.stats).toEqual(holy.healing!.scenarios['tank.balanced'].weights);
		expect(raid.weights.stats).not.toEqual(tank.weights.stats);
	});

	it('works the Prayer of Mending estimate into the weights while the character counts it', () => {
		const holy = specById('priest-holy');
		const without = scenarioSpec(holy, { talents: holy.talents ?? '', healing: { style: 'tank', pressure: 'balanced', mending: false } });
		const withIt = scenarioSpec(holy, { talents: holy.talents ?? '', healing: { style: 'tank', pressure: 'balanced' } });
		expect(withIt.weights.stats).not.toEqual(without.weights.stats);
	});

	it('falls back to the default scenario without a character', () => {
		const holy = specById('priest-holy');
		expect(scenarioSpec(holy, null).weights.stats).toEqual(holy.healing!.scenarios['tank.balanced'].weights);
	});
});
