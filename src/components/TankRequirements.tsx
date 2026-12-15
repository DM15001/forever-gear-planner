import { useMemo, useState } from 'react';
import { formatDps } from '../lib/format';
import type { GameData } from '../lib/gameData';
import { buildPlan, requirementCosts, type RequirementCost } from '../lib/plan';
import { plannedGear, scoreSet, type SourceFilter } from '../lib/scoring';
import { tankArmorRule, tankProfile, tankRules, tankShown, tankValue, withTankAnyArmor, withTankProfile, withTankRule } from '../lib/tank';
import type { Character, SpecConfig } from '../lib/types';

interface Props {
	spec: SpecConfig;
	character: Character;
	data: GameData;
	filter: SourceFilter;
	onChange: (next: Character) => void;
}

/**
 * A tank build's survival requirements: the profile, every floor with its switch, its number and whether it is
 * hard, and on request what each one costs the plan in damage. Changing anything rebuilds the plan.
 */
export function TankRequirements({ spec, character, data, filter, onChange }: Props) {
	const tank = spec.tank;
	const [costs, setCosts] = useState<{ key: string; list: RequirementCost[] } | null>(null);
	const [working, setWorking] = useState(false);
	const totals = useMemo(() => {
		const now = scoreSet(character.gear, character, data, spec);
		const planned = scoreSet(plannedGear(character, data), character, data, spec);
		return { now, planned };
	}, [character, data, spec]);
	if (!tank) return null;

	const profile = tankProfile(spec, character);
	const rules = tankRules(spec, character);
	// The costs belong to one set of requirements and one content choice; anything else makes them stale.
	const costKey = JSON.stringify([character.tank ?? null, character.gear, filter]);
	// (The armor rule is part of `character.tank`, so lifting it makes the costs stale too.)
	const shownCosts = costs?.key === costKey ? new Map(costs.list.map(cost => [cost.key, cost])) : null;
	const apply = (next: Character) => onChange({ ...next, ...buildPlan({ character: next, data, spec, filter }) });
	const standingOf = (which: 'now' | 'planned', key: string) => totals[which].tank?.find(standing => standing.key === key);
	const health = (stats: typeof totals.now) => ({
		bare: tankValue('health', stats.stats, stats.hit, spec, character.race),
		buffed: tankValue('healthBuffed', stats.stats, stats.hit, spec, character.race),
	});
	const number = (value: number) => Math.round(value).toLocaleString('en-US');
	const measure = () => {
		setWorking(true);
		// After the button has redrawn: the plans block the page for a few seconds.
		setTimeout(() => {
			setCosts({ key: costKey, list: requirementCosts({ character, data, spec, filter }) });
			setWorking(false);
		}, 30);
	};

	return (
		<section className="tank-requirements">
			<h3>Survival requirements</h3>
			<p className="hint">
				The plan is made for the most offense that still holds these floors, without paying for defensive stats past them. The check with the simulator then only takes changes that leave the set at least as sturdy as it was: it never trades survival for damage. Pick a profile, then change or switch off any single one. {tank.caution}
			</p>
			<div className="tank-profiles" role="group" aria-label="Survival profile">
				{tank.profiles.map(option => (
					<button key={option.id} type="button" className="button content-preset" aria-pressed={option.id === profile} title={option.note} onClick={() => apply(withTankProfile(character, option.id))}>
						{option.label}
					</button>
				))}
				<span className="hint">{tank.profiles.find(option => option.id === profile)?.note}</span>
			</div>
			{tank.armorTypes?.length ? (
				<p className="tank-armor">
					<label title="A tank wears its heaviest armor. Switched off, lighter pieces are planned too wherever they score better and the floors still hold.">
						<input type="checkbox" checked={tankArmorRule(spec, character)} onChange={event => apply(withTankAnyArmor(character, !event.target.checked))} /> {tank.armorTypes.map(type => type[0].toUpperCase() + type.slice(1)).join(' or ')} only: no lighter armor in the plan, even where
						the armor floor would hold without it
					</label>
				</p>
			) : null}
			<table className="tank-table">
				<thead>
					<tr>
						<th scope="col">Requirement</th>
						<th scope="col">At least</th>
						<th scope="col" title="A hard requirement is never traded away: a set that misses it ranks below every set that holds it. Without the tick, missing it costs a heavy penalty instead.">
							Hard
						</th>
						<th scope="col">Worn</th>
						<th scope="col">Plan</th>
						<th scope="col" title="The damage the plan gives up to hold this requirement: the plan made without it against the plan made with all of them.">
							Costs
						</th>
					</tr>
				</thead>
				<tbody>
					{rules.map(rule => {
						const [now, planned] = [standingOf('now', rule.key), standingOf('planned', rule.key)];
						const cost = shownCosts?.get(rule.key);
						return (
							<tr key={rule.key} className={rule.on ? '' : 'tank-off'}>
								<th scope="row" title={rule.why}>
									<label>
										<input type="checkbox" checked={rule.on} onChange={event => apply(withTankRule(character, rule.key, { on: event.target.checked }))} /> {rule.label}
									</label>
								</th>
								<td>
									<input
										type="number"
										className="tank-number"
										aria-label={`${rule.label}: at least`}
										min={0}
										step={rule.unit === '%' ? 0.5 : rule.min >= 1000 ? 50 : 1}
										// Taken over when the field is left or Enter is pressed: every change makes a new plan.
										key={`${rule.key}:${rule.min}`}
										defaultValue={rule.min}
										disabled={!rule.on}
										onKeyDown={event => {
											if (event.key === 'Enter') event.currentTarget.blur();
										}}
										onBlur={event => {
											const value = Number(event.target.value);
											if (event.target.value !== '' && Number.isFinite(value) && value >= 0 && value !== rule.min) apply(withTankRule(character, rule.key, { min: value }));
										}}
									/>
									{rule.unit}
								</td>
								<td>
									<input type="checkbox" aria-label={`${rule.label}: hard requirement`} checked={rule.hard} disabled={!rule.on} onChange={event => apply(withTankRule(character, rule.key, { hard: event.target.checked || undefined }))} />
								</td>
								<td className={`num${now && !now.met ? ' tank-miss' : ''}`}>{now ? `${tankShown(rule, now.value)}${now.met ? ' ✓' : ` ✗ (−${tankShown(rule, now.deficit)})`}` : ''}</td>
								<td className={`num${planned && !planned.met ? ' tank-miss' : ''}`}>{planned ? `${tankShown(rule, planned.value)}${planned.met ? ' ✓' : ` ✗ (−${tankShown(rule, planned.deficit)})`}` : ''}</td>
								<td className="num">{cost ? (cost.cost < 0.05 ? 'nothing' : `${formatDps(-cost.cost)} (−${cost.percent.toFixed(1)}%)`) : ''}</td>
							</tr>
						);
					})}
				</tbody>
			</table>
			<p className="tank-actions">
				<button type="button" className="button" disabled={working || rules.every(rule => !rule.on)} onClick={measure}>
					{working ? 'Planning with and without each…' : shownCosts ? 'Work out the costs again' : 'What does each requirement cost?'}
				</button>
				{character.tank?.rules && Object.keys(character.tank.rules).length > 0 && (
					<button type="button" className="button" onClick={() => apply(withTankProfile(character, profile))}>
						Back to the {tank.profiles.find(option => option.id === profile)?.label} profile
					</button>
				)}
			</p>
			<p className="hint">
				Health for information: worn {number(health(totals.now).bare)} unbuffed and {number(health(totals.now).buffed)} with the build's raid buffs and consumables; planned {number(health(totals.planned).bare)} and {number(health(totals.planned).buffed)}. The floors use
				gear numbers, because raid buffs differ per group.
			</p>
			<details className="tank-source">
				<summary>Where the numbers come from, and what this Beta leaves out</summary>
				<p className="hint">{tank.source}</p>
				<p className="hint">
					Costs are from the quick score (stat weights), not from the simulator. The weights are WoWSims' offensive preset with the survival stats taken out, an approximation of threat until they are measured. Procs, on-use effects and set bonuses are not valued for this build yet. Defense
					counts the preset's talents; the health formula was checked against the simulator ({tank.hpCheck ? '15 Health per Stamina' : 'not checked yet'}).
				</p>
			</details>
		</section>
	);
}
