import './DpsChoices.css';
import { weightsHeld } from '../lib/specs';
import { useEffect, useRef, useState } from 'react';
import { GEAR_SLOTS } from '../lib/constants';
import { changes, type alternative, type Restrictions } from '../lib/dpsChoices';
import type { CandidateOptions, Gear } from '../lib/scoring';
import { simClient } from '../lib/sim/client';
import { FINAL_ITERATIONS } from '../lib/sim/live';
import type { SimOutcome } from '../lib/sim/request';

type Choice = ReturnType<typeof alternative>;
type Row = { title: string; choice: Choice; outcome: SimOutcome; baseline: SimOutcome };

function numbers(text: string) {
	const ids = text.trim() ? text.trim().split(/[\s,]+/).map(Number) : [];
	if (ids.some(id => !Number.isSafeInteger(id) || id <= 0)) throw new Error('Use positive item IDs separated by commas.');
	return ids;
}

const resultText = (r: SimOutcome) => r.dps.toFixed(1) + ' DPS (SE ' + r.error.toFixed(2) + ')';

export function DpsChoices({ options, gear, busy, apply }: {
	options: CandidateOptions; gear: Gear; busy: boolean; apply: (plan: Choice['plan']) => void;
}) {
	const { data, character } = options;
	const [rows, setRows] = useState<Row[]>([]);
	const [message, setMessage] = useState('');
	const [pending, setPending] = useState(false);
	const token = useRef(0);
	const worker = useRef<Worker | null>(null);
	useEffect(() => () => { token.current++; worker.current?.terminate(); }, []);
	const itemName = (id: number) => data.itemById.get(id)?.name ?? '#' + id;
	const describe = (piece: Gear[number]) => piece ? itemName(piece.id) + (piece.randomSuffix ? ' · suffix #' + piece.randomSuffix : '') + (piece.enchant ? ' · enchant #' + piece.enchant : '') : 'Empty';
	const bosses = new Map<number, string>();
	for (const p of gear) if (p) for (const s of data.itemById.get(p.id)?.sources ?? []) {
		if (s.kind === 'drop' && s.npcId) bosses.set(s.npcId, s.npcName ?? '#' + s.npcId);
	}

	async function compare(form: FormData) {
		const id = ++token.current;
		setPending(true);
		setMessage('Finding an alternative…');
		try {
			const owned = numbers(String(form.get('owned') ?? ''));
			const unknown = owned.find(n => !data.itemById.has(n));
			if (unknown) throw new Error('Unknown or unusable item #' + unknown);
			const limits: Restrictions = {
				noRaids: form.has('raids'), noRare: form.has('rare'), minPercent: Number(form.get('chance')),
				skipBosses: form.getAll('boss').map(Number), skipItems: form.getAll('item').map(Number),
				owned: owned.length ? owned : undefined,
			};
			const title = [limits.noRaids && 'No raids', limits.noRare && 'No chase drops', limits.minPercent && 'Drops ≥ ' + limits.minPercent + '%',
				...limits.skipBosses.map(n => 'Skip ' + bosses.get(n)), ...limits.skipItems.map(n => 'Skip ' + itemName(n)),
				owned.length && 'Owned IDs: ' + owned.join(', ')].filter(Boolean).join(' · ') || 'Automatic plan';
			const choice = await new Promise<Choice>((resolve, reject) => {
				const w = new Worker(new URL('../lib/dpsChoices.worker.ts', import.meta.url), { type: 'module' });
				worker.current = w;
				w.onmessage = ({ data }) => data.error ? reject(new Error(data.error)) : resolve(data.result);
				w.onerror = e => reject(new Error(e.message || 'Search failed.'));
				w.postMessage({ options, limits });
			});
			if (token.current !== id) return;
			worker.current?.terminate();
			if (!changes(gear, choice.gear).length) return setMessage('Same gear and enchants as your current plan.');
			setMessage('Running both sets in WoWSims…');
			const baseline = await simClient.compareDps(character, gear, FINAL_ITERATIONS);
			if (token.current !== id) return;
			const outcome = await simClient.compareDps(character, choice.gear, FINAL_ITERATIONS);
			if (token.current !== id) return;
			setRows(old => [{ title, choice, baseline, outcome }, ...old.filter(row => row.title !== title)].slice(0, 5));
			setMessage('');
		} catch (e) {
			if (token.current === id) setMessage(e instanceof Error ? e.message : 'Comparison failed.');
		} finally {
			if (token.current === id) { worker.current?.terminate(); setPending(false); }
		}
	}

	return <details className="fold dps-choices">
		<summary>Compare DPS alternatives</summary>
		<p>Search weights: {options.spec.weights.source} {weightsHeld(options.spec.id) && 'The latest automatic weights are under review and excluded from scoring.'}</p>
		<p>Try tighter limits on new gear. Worn items can stay. Your content settings, locks and enchant rules still apply. The search estimates a set, then WoWSims checks it against your plan.</p>
		<form onSubmit={e => { e.preventDefault(); void compare(new FormData(e.currentTarget)); }}>
			<fieldset disabled={busy || pending}>
				<legend>Extra limits for this search</legend>
				<label><input name="raids" type="checkbox" /> No raid gear to farm</label>
				<label><input name="rare" type="checkbox" /> Skip raid chase items</label>
				<label>Minimum drop chance per run (%) <input name="chance" type="number" min="0" max="100" step="any" defaultValue="0" required /></label>
				<small>Includes boss spawn chance. Above zero, unknown drops are excluded. Other eligible sources still count. Rates may use Classic data and exclude loot competition.</small>
				<label>Only consider these extra item IDs (optional) <input name="owned" placeholder="IDs separated by commas" /></label>
				<small>IDs limit the item pool. Quantities, suffix ownership and enchants are not inventory-checked.</small>
				<details><summary>Skip planned items or bosses</summary>
					{[...new Set(gear.flatMap(p => p ? [p.id] : []))].map(n => <label key={n}><input type="checkbox" name="item" value={n} /> {itemName(n)}</label>)}
					{[...bosses].map(([n, name]) => <label key={n}><input type="checkbox" name="boss" value={n} /> Boss · {name}</label>)}
				</details>
				<button type="submit" className="button button-small">Compare with WoWSims</button>
			</fieldset>
		</form>
		{pending && <button type="button" className="button button-small" onClick={() => { token.current++; worker.current?.terminate(); setPending(false); setMessage('Comparison discarded. An active fight may finish in the background.'); }}>Cancel</button>}
		<p role="status">{message}</p>
		{rows.length > 0 && <p>Your plan: {resultText(rows[0].baseline)} · {FINAL_ITERATIONS} fights per set. SE is the standard error of each mean. Small differences can be noise. Last five comparisons, newest first.</p>}
		{rows.map(({ title, choice, baseline, outcome }) => {
			const diff = outcome.dps - baseline.dps;
			return <article key={title}>
				<h4>{title}</h4>
				<strong>{resultText(outcome)} · {diff > 0 ? '+' : ''}{diff.toFixed(1)} DPS {baseline.dps > 0 && '(' + (100 * diff / baseline.dps).toFixed(2) + '%)'}</strong>
				<ul>{changes(gear, choice.gear).map(i => <li key={i}>{GEAR_SLOTS[i].label}: {describe(gear[i])} → {describe(choice.gear[i])}</li>)}</ul>
				<button type="button" disabled={busy || pending} className="button button-small" onClick={() => apply(choice.plan)}>Use this gear and clear comparisons</button>
			</article>;
		})}
	</details>;
}
