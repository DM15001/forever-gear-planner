import { describe, expect, it } from 'vitest';
import { brokenRules, evaluate, readCharacter, referenceIds } from './evaluate';

// Part of `npm test`, so it also runs in the workflows that update the data. It therefore checks only what
// must hold whatever the data says. What exactly is planned is compared by `npm run reference`, which no
// workflow runs: see tests/reference/README.md.
describe('reference characters', () => {
	const ids = referenceIds();

	it('there are some', () => {
		expect(ids.length).toBeGreaterThanOrEqual(6);
	});

	it.each(ids)('%s: the plan keeps the rules that never change', async id => {
		const evaluated = await evaluate(readCharacter(id));
		expect(brokenRules(evaluated)).toEqual([]);
		expect(evaluated.result.plan).toHaveLength(17);
		expect(evaluated.result.estimate.planned).toBeGreaterThan(0);
	});
});
