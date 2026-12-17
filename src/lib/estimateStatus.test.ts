import { expect, it } from 'vitest';
import { estimateStatus } from './estimateStatus';
const current = { at: '2026-12-17', current: true };
const caster = { effects: current, weapons: null, weights: current };
it('does not warn when a caster has no separate weapon measurement', () => {
	expect(estimateStatus(caster, false).map(p => p.issue)).toEqual(['', '']);
	expect(estimateStatus(caster, true)[1].issue).toBe('missing');
});
it('keeps held weights visible even on the latest engine', () => {
	expect(estimateStatus({ ...caster, weights: { ...current, held: true } }, false)[1].issue).toBe('held for review');
});
it('reports missing profiles, missing dates and outdated data separately', () => {
	expect(estimateStatus(undefined, true).map(p => p.issue)).toEqual(['missing','missing','missing']);
	expect(estimateStatus({ ...caster, weights: { ...current, at: null }, effects: { ...current, current: false } }, false).map(p => p.issue)).toEqual(['outdated','missing']);
});
