// When a held stat-weight measurement may be applied without a person.
//
// scripts/build-weights.mjs holds a measurement back when a weight that matters moved far from the one in use:
// one odd run must not change everybody's plans. But a held build keeps comparing with its old weights, so
// without a way out it stays held for good (ten builds did, from 23 November to 17 December 2026). The way
// out: the next measurement on different inputs (another simulator, item database or preset) that says the
// same as the held one confirms it. Two independent runs agreeing is the check a person would have made.
// Two runs that disagree with each other stay held: that is the case that needs somebody to look.

/** Two measurements agree when no weight that matters differs by more than this share. */
export const AGREE = 0.15;
/** A weight below this (in the build's unit stat) changes no plan worth talking about. */
export const MATTERS = 0.3;
/** Hit caps agree within this many percentage points. */
export const CAP_AGREE = 1;

const close = (a, b) => Math.abs(a - b) <= AGREE * Math.max(Math.abs(a), Math.abs(b), MATTERS);

/**
 * True when `now` confirms the held measurement `previous`: `previous` was held, was made on other inputs, and
 * both say the same within the margins above.
 * Each: { inputs, held?, stats: { stat: weight }, dpsPerPoint, hitCapPercent? }.
 */
export function confirms(previous, now) {
	if (!previous?.held || !previous.inputs || previous.inputs === now.inputs) return false;
	if (!previous.stats || !previous.dpsPerPoint) return false;
	for (const name of new Set([...Object.keys(previous.stats), ...Object.keys(now.stats)])) {
		const a = previous.stats[name] ?? 0;
		const b = now.stats[name] ?? 0;
		if (Math.max(Math.abs(a), Math.abs(b)) >= MATTERS && !close(a, b)) return false;
	}
	if (Math.abs(previous.dpsPerPoint - now.dpsPerPoint) > AGREE * Math.max(previous.dpsPerPoint, now.dpsPerPoint)) return false;
	if ((previous.hitCapPercent === undefined) !== (now.hitCapPercent === undefined)) return false;
	if (now.hitCapPercent !== undefined && Math.abs(previous.hitCapPercent - now.hitCapPercent) > CAP_AGREE) return false;
	return true;
}
