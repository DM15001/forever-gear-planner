import type { Character, SpecConfig } from '../types';
import { healingChoice, scenarioKey } from './healing';
import { castingShare, countsMending, mendingWeights } from './mending';

/**
 * The build with the stat weights this character is scored with. A damage or tank build is returned as it is. A
 * healer has one set of measured weights per healing scenario (spells and fight), and the character's choice picks
 * it. Prayer of Mending is not in those weights, because the engine cannot cast it, so its estimate is worked in
 * while the character counts it.
 */
export function scenarioSpec(base: SpecConfig, character: Pick<Character, 'healing' | 'talents'> | null | undefined): SpecConfig {
	if (!base.healing) return base;
	const key = scenarioKey(healingChoice(character));
	const measured = base.healing.scenarios[key];
	if (!measured) return base;
	const mending = !!character && countsMending(character, base.talents);
	const stats = mending ? mendingWeights(measured.weights, castingShare({ healing: { pressure: key.split('.')[1] } })) : measured.weights;
	return { ...base, weights: { ...base.weights, stats } };
}
