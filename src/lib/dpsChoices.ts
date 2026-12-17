import { previousBuild } from './specs';
import { runChance } from './loot';
import { buildPlan } from './plan';
import { isObtainable, lockedSlots, plannedGear, usableSources, type CandidateOptions, type Gear } from './scoring';
import type { ItemSource } from './types';

export interface Restrictions {
	noRaids: boolean;
	noRare: boolean;
	minPercent: number;
	skipBosses: number[];
	skipItems: number[];
	owned?: number[];
}

export function sourceFits(s: ItemSource, r: Restrictions) {
	if (s.kind === 'unknown') return r.minPercent === 0;
	if (s.kind !== 'drop') return true;
	if (s.npcId !== undefined && r.skipBosses.includes(s.npcId)) return false;
	return r.minPercent === 0 || (runChance(s) ?? -1) * 100 >= r.minPercent;
}

export function alternative(options: CandidateOptions, r: Restrictions) {
	const { character, data, spec } = options;
	const filter = { ...options.filter, raids: r.noRaids ? [] : options.filter.raids,
		rareRaidDrops: !r.noRare && options.filter.rareRaidDrops, hiddenItems: [...options.filter.hiddenItems, ...r.skipItems] };
	const faction = spec.races.find(race => race.id === character.race)?.faction;
	const allowed = new Set(r.owned);
	if (r.owned) for (const piece of character.gear) if (piece) allowed.add(piece.id);
	const pool = new Map(data.itemById);
	const worn = new Set(character.gear.map(piece => piece?.id));
	const restricted = new Set<number>();
	for (const item of data.itemById.values()) {
		const sources = usableSources(item, faction, filter, character.professions);
		if ((r.owned && !allowed.has(item.id)) ||
			((r.minPercent > 0 || r.skipBosses.length) && !sources.some(s => sourceFits(s, r)) && (r.minPercent > 0 || sources.length))) {
			restricted.add(item.id);
			if (!worn.has(item.id)) pool.delete(item.id);
		}
	}
	for (const id of restricted) if (worn.has(id)) filter.hiddenItems.push(id);
	const locks = lockedSlots(character);
	const current = plannedGear(character, data);
	for (const slot of locks) {
		const piece = current[slot];
		if (!piece || piece.id === character.gear[slot]?.id) continue;
		const item = pool.get(piece.id);
		if (!item || restricted.has(piece.id) || !isObtainable(item, character, faction, filter, spec))
			throw new Error('A locked target conflicts with these limits. Unlock it or change the limits.');
	}
	const plan = buildPlan({ ...options, data: { ...data, itemById: pool }, filter });
	if (plan.planTier && plan.planTier.count < plan.planTier.asked) throw new Error('Could not reach your set minimum.');
	const gear = plannedGear({ ...character, ...plan }, data);
	if (gear.some((p, i) => p && p.id !== character.gear[i]?.id && restricted.has(p.id)))
		throw new Error('Could not satisfy the source limits.');
	return { gear, plan };
}

export function changes(a: Gear, b: Gear) {
	return a.flatMap((p, i) => p?.id === b[i]?.id && p?.enchant === b[i]?.enchant && p?.randomSuffix === b[i]?.randomSuffix ? [] : [i]);
}


export function automaticChoices(options: CandidateOptions) {
	const entries = [
		{ label: 'Current weights', spec: options.spec },
		{ label: 'Previous or preset weights', spec: previousBuild(options.spec.id) },
	];
	const rows: (ReturnType<typeof alternative> & { label: string })[] = [];
	for (const { label, spec } of entries) {
		if (!spec) continue;
		if (spec !== options.spec && spec.hitCapPercent === options.spec.hitCapPercent &&
			JSON.stringify(spec.weights) === JSON.stringify(options.spec.weights)) continue;
		const plan = buildPlan({ ...options, spec });
		rows.push({ label, plan, gear: plannedGear({ ...options.character, ...plan }, options.data) });
	}
	for (const noRaids of [false, true]) {
		try {
			rows.push({ label: noRaids ? 'No raids · drops ≥10%' : 'No rare raid drops · drops ≥5%', ...alternative(options, {
				noRaids, noRare: true, minPercent: noRaids ? 10 : 5, skipBosses: [], skipItems: [],
			}) });
		} catch (error) {
			if (!(error instanceof Error && /^(A locked target|Could not reach|Could not satisfy)/.test(error.message))) throw error;
		}
	}
	return rows;
}
