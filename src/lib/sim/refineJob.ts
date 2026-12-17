import { useSyncExternalStore } from 'react';

import { unit } from '../format';
import type { CandidateOptions } from '../scoring';
import { simClient } from './client';
import { type RefineResult, REFINE_DEPTHS, FINAL_ITERATIONS, refinePlan } from './live';
import { plannedGear } from '../scoring';
import { simInputs, simKey } from './request';

/**
 * The simulator check of a plan as a job that outlives the page it was started on: it keeps running while the
 * visitor looks at another tab, and the app, not the tab, takes its result. One job at a time.
 */
export interface RefineJobState {
	inputKey?: string;
	finals?: (NonNullable<RefineResult['finals']>[number] & { key: string })[];
	running: boolean;
	/** Where the check is, in words. */
	label: string | null;
	done: number;
	total: number;
	/** What the last check found, or why it failed. */
	note: string | null;
	/** A finished plan the app has not taken yet. */
	result: { plan: Record<number, number>; planEnchants: Record<number, number> } | null;
	/** The worn gear and plan the last check left: until either changes, the plan counts as checked. */
	checkedKey: string | null;
}

let state: RefineJobState = { running: false, label: null, done: 0, total: 1, note: null, result: null, checkedKey: null };
const listeners = new Set<() => void>();
let stopAsked = false;
let cancelSearch: (() => void) | undefined;
const set = (patch: Partial<RefineJobState>) => {
	state = { ...state, ...patch };
	for (const listener of listeners) listener();
};
const subscribe = (listener: () => void) => {
	listeners.add(listener);
	return () => listeners.delete(listener);
};

/**
 * What a check with the simulator was made for: everything the simulation depends on for the worn gear
 * (`simInputs`: the pieces with their enchants and random suffixes, race, professions, talents, buffs, consumables,
 * spell ranks, the fight, the healing scenario), the plan, and what the check kept to (a tank's requirements, the
 * content choice). A change to any of it asks for a new check.
 */
export const planKeyOf = (character: CandidateOptions['character'], plan = character.plan ?? {}, planEnchants = character.planEnchants ?? {}) =>
	JSON.stringify([simInputs(character, character.gear), plan, planEnchants, character.tank ?? 0, character.content ?? 0, character.planLocks ?? [], character.hitTarget ?? null]);

export const refineJob = {
	get: () => state,
	stop: () => {
		stopAsked = true;
		cancelSearch?.();
	},
	/** The app took the result and wrote it into the character. */
	taken: () => set({ result: null }),
	async start(options: CandidateOptions, depth: number) {
		if (state.running || !REFINE_DEPTHS.some(x => x.depth === depth)) return;
		stopAsked = false;
		set({ checkedKey: null, finals: [], inputKey: planKeyOf(options.character), running: true, note: null, result: null, label: 'Starting the simulator…', done: 0, total: 1 });
		try {
			const extras = options.spec.role ? Promise.resolve([]) : new Promise<ReturnType<typeof import('../dpsChoices').automaticChoices>>((resolve, reject) => {
				const w = new Worker(new URL('../dpsChoices.worker.ts', import.meta.url), { type: 'module' });
				cancelSearch = () => { w.terminate(); resolve([]); };
				w.onmessage = ({ data }) => { w.terminate(); data.error ? reject(new Error(data.error)) : resolve(data.result); };
				w.onerror = e => { w.terminate(); reject(new Error(e.message || 'Plan search failed')); };
				w.postMessage({ automatic: true, options });
			});
			// Start the independent search alongside the simulation. Await it in the final comparison.
			void extras.catch(() => {});
			if (stopAsked) return;
			const result = await refinePlan(
				options,
				options.spec.role ? simClient : { run: simClient.compareDps.bind(simClient) },
				p => set({ done: p.done, total: p.total, label: `${p.slot}, step ${p.done + 1} of ${p.total} (${p.dps.toFixed(0)} ${unit()} so far)` }),
				() => stopAsked,
				depth, extras,
			);
			if (stopAsked) return;
			if (!options.spec.role) {
				const c = options.character;
				const key = (gear: typeof c.gear) => simKey(c, gear, FINAL_ITERATIONS);
				const written = plannedGear({ ...c, plan: result.plan, planEnchants: result.planEnchants }, options.data);
				if (!result.finals?.length || key(written) !== key(result.finals[0].gear)) throw Error('Could not reproduce the winning loadout.');
				if (!result.finals.some(x => key(x.gear) === key(c.gear))) {
					const outcome = await simClient.compareDps(c, c.gear, FINAL_ITERATIONS);
					result.finals.push({ label: 'Equipped (comparison only)', gear: c.gear, outcome });
				}
			}
			if (stopAsked) return;
			const kept = Object.keys(result.plan).length + Object.keys(result.planEnchants).length === 0;
			const second = result.runnerUp
				? result.runnerUp.equal
					? ` Next best: ${result.runnerUp.label} at ${result.runnerUp.dps.toFixed(0)} ${unit()}. The gap is small: take whichever is easier to get.`
					: ` Next best: ${result.runnerUp.label} at ${result.runnerUp.dps.toFixed(0)} ${unit()}.`
				: '';
			set({
				finals: result.finals?.map(row => ({ ...row, key: simKey(options.character, row.gear, FINAL_ITERATIONS) })),
				result: { plan: result.plan, planEnchants: result.planEnchants },
				// The plan as the check left it counts as checked; any later change asks for it again.
				checkedKey: planKeyOf(options.character, result.plan, result.planEnchants),
				note:
					(kept && result.changes > 0
						? `The simulator found nothing better than what you wear (${result.after.toFixed(0)} ${unit()}; the plan came to ${result.before.toFixed(0)}). The plan is empty now.`
						: result.changes === 0
							? `The simulator agrees with the plan (${result.after.toFixed(0)} ${unit()}): it kept the original set among the finalists.`
							: `The simulator changed the plan in ${result.changes} ${result.changes === 1 ? 'place' : 'places'}: ${result.before.toFixed(0)} to ${result.after.toFixed(0)} ${unit()}${result.startedFrom === 'the plan' ? '' : `, starting from ${result.startedFrom}`}.`) + second,
			});
		} catch (err) {
			set({ note: `The check failed: ${err instanceof Error ? err.message : 'the simulator did not answer'}` });
		} finally {
			cancelSearch?.();
			cancelSearch = undefined;
			set({ running: false, label: null, ...(stopAsked ? { note: 'Calculation stopped.' } : {}) });
		}
	},
};

export const useRefineJob = () => useSyncExternalStore(subscribe, refineJob.get);
