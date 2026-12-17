import { describe, expect, it } from 'vitest';
// @ts-expect-error plain JS helper without types
import { confirms } from '../../scripts/weights-guard.mjs';

const held = { inputs: 'aaa', held: true, dpsPerPoint: 0.2, hitCapPercent: 6.1, stats: { attackPower: 1, hitRating: 4.93, critRating: 1.93, spirit: 0.05 } };
const next = (changes: object = {}) => ({ inputs: 'bbb', dpsPerPoint: 0.2, hitCapPercent: 6.1, stats: { ...held.stats }, ...changes });

describe('a held stat-weight measurement', () => {
	it('is confirmed by the next one on other inputs that says the same', () => {
		expect(confirms(held, next())).toBe(true);
		expect(confirms(held, next({ stats: { ...held.stats, hitRating: 4.6, critRating: 2.1 } }))).toBe(true);
	});

	it('is not confirmed by a repeat on the same inputs: that is the same run, not a second opinion', () => {
		expect(confirms(held, next({ inputs: 'aaa' }))).toBe(false);
	});

	it('stays held when the two runs disagree on a weight that matters', () => {
		expect(confirms(held, next({ stats: { ...held.stats, hitRating: 3.5 } }))).toBe(false);
		expect(confirms(held, next({ stats: { attackPower: 1, critRating: 1.93, spirit: 0.05 } }))).toBe(false);
	});

	it('does not mind a weight too small to matter', () => {
		expect(confirms(held, next({ stats: { ...held.stats, spirit: 0.2 } }))).toBe(true);
	});

	it('stays held when the hit cap or the worth of the unit stat moved', () => {
		expect(confirms(held, next({ hitCapPercent: 8 }))).toBe(false);
		expect(confirms(held, next({ hitCapPercent: undefined }))).toBe(false);
		expect(confirms(held, next({ dpsPerPoint: 0.3 }))).toBe(false);
	});

	it('needs a held measurement to confirm', () => {
		expect(confirms(undefined, next())).toBe(false);
		expect(confirms({ ...held, held: false }, next())).toBe(false);
	});
});
