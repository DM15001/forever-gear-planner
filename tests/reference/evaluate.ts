// What the planner makes of a reference character: its automatic plan and the estimate for it.
// Used by scripts/reference.ts (compare with what was accepted) and by tests/reference/reference.test.ts
// (rules that hold whatever the data says). See tests/reference/README.md.
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { GEAR_SLOTS } from '../../src/lib/constants';
import { dataFor, type GameData, loadGameData } from '../../src/lib/gameData';
import { buildPlan } from '../../src/lib/plan';
import { type CandidateOptions, clash, DEFAULT_FILTER, fitOf, type Gear, isObtainable, plannedGear, scoreSet, setStandings, slotCandidates, type SourceFilter, withItem } from '../../src/lib/scoring';
import { healingChoice, scenarioKey } from '../../src/lib/sim/healing';
import { castingShare, countsMending, mendingWeights } from '../../src/lib/sim/mending';
import { specById } from '../../src/lib/specs';
import { normalFilter } from '../../src/lib/storage';
import type { Character, SpecConfig } from '../../src/lib/types';

const ROOT = new URL('../../', import.meta.url).pathname;
const HERE = ROOT + 'tests/reference/';

export interface ReferenceCharacter {
	id: string;
	title: string;
	/** What this character is there to catch. */
	covers: string[];
	character: Character;
	/** Sets somebody put together by hand, by name: the plan is compared with them and with what a simple climb from them reaches. */
	knownSets?: Record<string, Gear>;
}

export interface PlanLine {
	slot: string;
	id: number | null;
	item: string | null;
	enchant: string | null;
	/** False where the plan keeps what the character wears. */
	changed: boolean;
}

export interface ReferenceResult {
	id: string;
	unit: 'DPS' | 'HPS' | 'TPS';
	/** The estimate for the worn gear and for the plan, in the unit, from the list numbers (no simulation). */
	estimate: { equipped: number; planned: number; gain: number };
	/** A tank's plan can give up threat to hold a requirement: `estimate` is the threat alone, this is what the search compares. */
	fit?: number;
	hitPercent: { equipped: number; planned: number };
	requirements?: { name: string; value: number; min: number; hard: boolean; met: boolean }[];
	sets: { name: string; pieces: number }[];
	plan: PlanLine[];
	knownSets?: Record<string, { estimate: number; fit: number; holdsRequirements: boolean }>;
	/** The best `fit` a one-slot-at-a-time climb from a known set reaches, minus the plan's. Above zero: the search missed a better set. */
	searchGap?: { from: string; gap: number; fit: number; gear: Gear };
}

export interface Versions {
	/** The WoWSims commit the simulator and item data were built from. */
	simulator: string;
	/** When src/data was last rebuilt from WoWSims. */
	dataBuiltAt: string;
	/** A hash of everything the result depends on besides the code: item data, measured values, the build, hand-kept config. */
	inputs: string;
}

export const referenceIds = (): string[] =>
	readdirSync(HERE + 'characters')
		.filter(name => name.endsWith('.json'))
		.map(name => name.replace(/\.json$/, ''))
		.sort();

export const readCharacter = (id: string): ReferenceCharacter => JSON.parse(readFileSync(`${HERE}characters/${id}.json`, 'utf8'));

/** The spec with the weights the app would use for this character (src/App.tsx does the same for a healer's scenario). */
export function specFor(character: Character): SpecConfig {
	const base = specById(character.specId);
	if (!base.healing) return base;
	const key = scenarioKey(healingChoice(character));
	const measured = base.healing.scenarios[key];
	if (!measured) return base;
	const stats = countsMending(character, base.talents) ? mendingWeights(measured.weights, castingShare({ healing: { pressure: key.split('.')[1] } })) : measured.weights;
	return { ...base, weights: { ...base.weights, stats } };
}

export const filterOf = (character: Character): SourceFilter => (character.content ? (normalFilter(character.content) ?? DEFAULT_FILTER) : DEFAULT_FILTER);

export function versionsFor(specId: string): Versions {
	const hash = createHash('sha256');
	const add = (path: string) => {
		if (existsSync(ROOT + path)) hash.update(path).update(readFileSync(ROOT + path));
	};
	for (const file of ['items.json', 'enchants.json', 'zones.json', 'npcs.json', 'randomSuffixes.json', 'simValues.json', 'setValues.json', 'unknownProcs.json']) add('src/data/' + file);
	for (const folder of ['weights', 'simValues', 'weaponValues']) add(`src/data/${folder}/${specId}.json`);
	add(`src/specs/${specId}.json`);
	const config = (folder: string) => {
		for (const name of readdirSync(ROOT + folder).sort()) {
			if (name.endsWith('.json')) add(`${folder}/${name}`);
			else if (!name.includes('.')) config(`${folder}/${name}`);
		}
	};
	config('src/config');
	const setup = JSON.parse(readFileSync(ROOT + 'public/sim/setup.json', 'utf8'));
	const meta = JSON.parse(readFileSync(ROOT + 'src/data/meta.json', 'utf8'));
	return { simulator: String(setup.simVersion?.commit ?? '').slice(0, 10), dataBuiltAt: meta.generatedAt, inputs: hash.digest('hex').slice(0, 12) };
}

const round = (value: number) => Math.round(value * 10) / 10;

export interface Evaluated {
	result: ReferenceResult;
	character: Character;
	spec: SpecConfig;
	data: GameData;
	options: CandidateOptions;
	equipped: Gear;
	planned: Gear;
}

/** The best set a climb reaches that only ever takes the single best swap of one slot, starting from `start`. */
function climb(start: Gear, options: CandidateOptions): Gear {
	let gear = start;
	for (let round = 0; round < 80; round++) {
		let best: { slot: number; id: number; gain: number } | null = null;
		for (let slot = 0; slot < GEAR_SLOTS.length; slot++) {
			const top = slotCandidates(slot, gear, options)[0];
			const gain = top ? (top.fitDelta ?? top.delta) : 0;
			if (gain > (best?.gain ?? 1e-9)) best = { slot, id: top.item.id, gain };
		}
		if (!best) break;
		gear = withItem(gear, best.slot, best.id, options.data, { character: options.character, spec: options.spec });
	}
	return gear;
}

export async function evaluate(reference: ReferenceCharacter): Promise<Evaluated> {
	// The plan is always built from scratch: what the file holds as a plan is not looked at.
	const character: Character = { ...reference.character, plan: {}, planEnchants: {}, planLocks: undefined } as Character;
	const spec = specFor(character);
	const filter = filterOf(character);
	const data = dataFor(await loadGameData(spec), character.fight, filter.ignoredSets, filter.hiddenEnchants);
	const options: CandidateOptions = { character, data, spec, filter };
	const planned = plannedGear({ ...character, ...buildPlan(options) }, data);
	const equipped = character.gear;
	const perPoint = spec.weights.dpsPerPoint ?? 1;
	const before = scoreSet(equipped, character, data, spec);
	const after = scoreSet(planned, character, data, spec);
	const worth = (totals: typeof after) => round((totals.offense ?? totals.score) * perPoint);
	const enchantName = (id: number | undefined) => (id ? ([...data.enchantsBySlot.values()].flat().find(enchant => enchant.effectId === id)?.name ?? `enchant ${id}`) : null);
	const result: ReferenceResult = {
		id: reference.id,
		unit: spec.role === 'healer' ? 'HPS' : spec.role === 'tank' ? 'TPS' : 'DPS',
		estimate: { equipped: worth(before), planned: worth(after), gain: round(worth(after) - worth(before)) },
		...(spec.tank ? { fit: round(fitOf(after) * perPoint) } : {}),
		hitPercent: { equipped: round(before.hit.total), planned: round(after.hit.total) },
		...(after.tank ? { requirements: after.tank.map(standing => ({ name: standing.label, value: round(standing.value), min: standing.min, hard: Boolean(standing.hard), met: standing.met })) } : {}),
		sets: [...setStandings(planned, data).values()].filter(standing => standing.count > 1).map(standing => ({ name: standing.name, pieces: standing.count })).sort((a, b) => a.name.localeCompare(b.name)),
		plan: GEAR_SLOTS.map((slot, index) => {
			const piece = planned[index];
			return { slot: slot.label, id: piece?.id ?? null, item: piece ? (data.itemById.get(piece.id)?.name ?? `item ${piece.id}`) : null, enchant: enchantName(piece?.enchant), changed: (piece?.id ?? null) !== (equipped[index]?.id ?? null) };
		}),
	};
	if (reference.knownSets) {
		result.knownSets = {};
		const planFit = fitOf(after);
		for (const [name, gear] of Object.entries(reference.knownSets)) {
			const totals = scoreSet(gear, character, data, spec);
			result.knownSets[name] = { estimate: worth(totals), fit: round(fitOf(totals) * perPoint), holdsRequirements: totals.tank ? totals.tank.every(standing => standing.met || !standing.hard) : true };
			const reached = climb(gear, options);
			const gap = fitOf(scoreSet(reached, character, data, spec)) - planFit;
			if (!result.searchGap || gap * perPoint > result.searchGap.gap) result.searchGap = { from: name, gap: round(gap * perPoint), fit: round((gap + planFit) * perPoint), gear: reached };
		}
	}
	return { result, character, spec, data, options, equipped, planned };
}

/** Rules a plan keeps whatever the data says. Returns what is broken, in words; empty when all hold. */
export function brokenRules({ result, character, spec, data, options, equipped, planned }: Evaluated): string[] {
	const broken: string[] = [];
	const faction = spec.races.find(race => race.id === character.race)?.faction;
	planned.forEach((piece, index) => {
		if (!piece || piece.id === equipped[index]?.id) return;
		const item = data.itemById.get(piece.id);
		if (!item) broken.push(`${GEAR_SLOTS[index].label}: item ${piece.id} is not in the data`);
		else if (!isObtainable(item, character, faction, options.filter, spec)) broken.push(`${GEAR_SLOTS[index].label}: ${item.name} cannot be had with this character's content choice`);
	});
	for (const [a, b] of [[10, 11], [12, 13], [14, 15]]) {
		const first = planned[a] && data.itemById.get(planned[a]!.id);
		const second = planned[b] && data.itemById.get(planned[b]!.id);
		if (first && second && clash(first, second)) broken.push(`${first.name} and ${second.name} cannot be worn together`);
	}
	const fit = (gear: Gear) => fitOf(scoreSet(gear, character, data, spec));
	if (fit(planned) < fit(equipped) - 1e-6) broken.push('the plan scores below the gear the character already wears');
	if (result.estimate.planned !== result.estimate.planned) broken.push('the estimate is not a number');
	return broken;
}
