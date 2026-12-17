// Reference characters: what the planner plans for them today, compared with what was accepted.
//
//   npm run reference                         compare every character with tests/reference/accepted
//   npm run reference -- tank-raid-hard       only these
//   npm run reference -- --out now.json       also write today's results to a file
//   npm run reference -- --against base.json  compare with such a file instead of the accepted results
//                                             (same data, two versions of the code: what a change does)
//   npm run reference -- --accept <id>...     make today's result the accepted one (--accept --all for every one)
//   npm run reference -- --simulate <id>...   run the simulator on the worn gear, the plan and the known sets,
//                                             and store the numbers in tests/reference/simulated (--all for every one)
//
// Exit code 1 when a result differs from the accepted one although the data it was accepted with is unchanged:
// then the code changed it. A difference after a data update is reported as drift and does not fail, unless
// --strict is given. Nothing is ever accepted or simulated without being asked: see tests/reference/README.md.
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { buildSimRequest, indexSimDb, isHealer, type SimDb, type SimTemplate } from '../src/lib/sim/request';
import type { Gear } from '../src/lib/scoring';
import { evaluate, type Evaluated, readCharacter, referenceIds, type ReferenceResult, type Versions, versionsFor } from '../tests/reference/evaluate';

const ROOT = new URL('..', import.meta.url).pathname;
const HERE = ROOT + 'tests/reference/';
const args = process.argv.slice(2);
const flag = (name: string) => args.includes(name);
const valueOf = (name: string) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
const named = args.filter((arg, index) => !arg.startsWith('--') && !['--out', '--against'].includes(args[index - 1]));
const all = referenceIds();
for (const id of named) if (!all.includes(id)) throw new Error(`No reference character "${id}". There are: ${all.join(', ')}`);
if ((flag('--accept') || flag('--simulate')) && !named.length && !flag('--all')) throw new Error('Name the characters, or say --all.');
const ids = named.length ? named : all;

interface Accepted {
	acceptedOn: string;
	versions: Versions;
	result: ReferenceResult;
}

const read = <T>(path: string): T | null => (existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : null);
const write = (path: string, value: unknown) => writeFileSync(path, JSON.stringify(value, null, '\t') + '\n');
const today = () => new Date().toISOString().slice(0, 10);

/** What differs between two results, one line each, in words. */
function differences(was: ReferenceResult, now: ReferenceResult): string[] {
	const lines: string[] = [];
	const unit = now.unit;
	now.plan.forEach((line, index) => {
		const before = was.plan[index];
		if (before?.id !== line.id) lines.push(`${line.slot}: ${before?.item ?? 'empty'} -> ${line.item ?? 'empty'}`);
		else if (before?.enchant !== line.enchant) lines.push(`${line.slot} enchant: ${before?.enchant ?? 'none'} -> ${line.enchant ?? 'none'}`);
	});
	const number = (label: string, a: number | undefined, b: number | undefined, suffix = '') => {
		if (a !== b) lines.push(`${label}: ${a ?? 'none'} -> ${b ?? 'none'}${suffix}`);
	};
	number('estimate, worn gear', was.estimate.equipped, now.estimate.equipped, ' ' + unit);
	number('estimate, plan', was.estimate.planned, now.estimate.planned, ' ' + unit);
	number('what the search compares (fit)', was.fit, now.fit);
	number('hit of the plan', was.hitPercent.planned, now.hitPercent.planned, '%');
	for (const requirement of now.requirements ?? []) {
		const before = was.requirements?.find(r => r.name === requirement.name);
		if (!before || before.value !== requirement.value || before.min !== requirement.min || before.met !== requirement.met) {
			lines.push(`${requirement.name}: ${before ? `${before.value} of ${before.min}${before.met ? '' : ' (missed)'}` : 'none'} -> ${requirement.value} of ${requirement.min}${requirement.met ? '' : ' (missed)'}`);
		}
	}
	const sets = (result: ReferenceResult) => result.sets.map(set => `${set.pieces} ${set.name}`).join(', ') || 'none';
	if (sets(was) !== sets(now)) lines.push(`sets: ${sets(was)} -> ${sets(now)}`);
	for (const [name, set] of Object.entries(now.knownSets ?? {})) {
		const before = was.knownSets?.[name];
		number(`known set "${name}", estimate`, before?.estimate, set.estimate, ' ' + unit);
		if (before && before.holdsRequirements !== set.holdsRequirements) lines.push(`known set "${name}": ${set.holdsRequirements ? 'now holds' : 'no longer holds'} the hard requirements`);
	}
	number('search gap', was.searchGap?.gap, now.searchGap?.gap, now.searchGap ? ` (a climb from "${now.searchGap.from}")` : '');
	return lines;
}

async function simulate(evaluated: Evaluated[]): Promise<void> {
	const wasm = join(mkdtempSync(join(tmpdir(), 'reference-')), 'lib.wasm');
	writeFileSync(wasm, gunzipSync(readFileSync(ROOT + 'public/sim/lib.wasm.gz')));
	process.env.WASM_EXEC = ROOT + 'public/sim/wasm_exec.js';
	// @ts-expect-error plain JS helper without types
	const { loadSim } = await import('./presets/sim.mjs');
	const sim = await loadSim(wasm, ROOT + 'public/sim/db.json');
	const db: SimDb = JSON.parse(readFileSync(ROOT + 'public/sim/db.json', 'utf8'));
	const iterations = Number(valueOf('--iterations') ?? 5000);
	for (const { result, character, spec, equipped, planned } of evaluated) {
		const template: SimTemplate = JSON.parse(readFileSync(`${ROOT}public/sim/template.${spec.id}.json`, 'utf8'));
		const index = indexSimDb(db, template);
		const healer = isHealer(template);
		const run = (gear: Gear) => {
			const { request, missingItems } = buildSimRequest(character, gear, index, iterations);
			const out = sim.run(request, iterations);
			if (out.error) return { error: String(out.error) };
			const metric = healer ? out.result.raidMetrics?.hps : { avg: out.dps, stdev: out.stdev };
			const round = (value: number) => Math.round(value * 10) / 10;
			return {
				value: round(metric.avg),
				standardError: round(metric.stdev / Math.sqrt(iterations)),
				...(spec.role === 'tank' ? { damage: round(out.damage), damageTaken: round(out.result.raidMetrics.parties[0].players[0].dtps?.avg ?? 0) } : {}),
				...(missingItems.length ? { itemsTheSimulatorDoesNotKnow: missingItems } : {}),
			};
		};
		const runs: Record<string, unknown> = { equipped: run(equipped), planned: run(planned) };
		for (const [name, gear] of Object.entries(readCharacter(result.id).knownSets ?? {})) runs[`known set: ${name}`] = run(gear);
		if (result.searchGap && result.searchGap.gap > 0) runs[`climb from: ${result.searchGap.from}`] = run(result.searchGap.gear);
		write(`${HERE}simulated/${result.id}.json`, {
			simulatedOn: today(),
			versions: versionsFor(spec.id),
			unit: result.unit,
			iterations,
			note: 'One fixed random seed, the build\'s own fight and buffs. A healer\'s number leaves out the Prayer of Mending estimate the site adds. The plan simulated is the one in "plan"; it can differ from the accepted plan if the data moved in between.',
			plan: result.plan.map(line => line.id),
			runs,
		});
		console.log(`${result.id}: simulated`, JSON.stringify(runs));
	}
}

const against = valueOf('--against') ? read<Record<string, ReferenceResult>>(valueOf('--against')!) : null;
const results: Record<string, ReferenceResult> = {};
const evaluated: Evaluated[] = [];
let changedByCode = 0;
let drifted = 0;
for (const id of ids) {
	const one = await evaluate(readCharacter(id));
	evaluated.push(one);
	results[id] = one.result;
	const versions = versionsFor(one.spec.id);
	const path = `${HERE}accepted/${id}.json`;
	if (flag('--accept')) {
		write(path, { acceptedOn: today(), versions, result: one.result } satisfies Accepted);
		console.log(`${id}: accepted`);
		continue;
	}
	const accepted = against ? null : read<Accepted>(path);
	const was = against ? against[id] : accepted?.result;
	if (!was) {
		console.log(`${id}: nothing to compare with yet`);
		continue;
	}
	const lines = differences(was, one.result);
	if (!lines.length) {
		console.log(`${id}: unchanged`);
		continue;
	}
	const sameData = against ? true : accepted!.versions.inputs === versions.inputs;
	if (sameData) changedByCode++;
	else drifted++;
	console.log(
		sameData
			? `${id}: CHANGED, and the data is the same as when it was accepted: the code did this`
			: `${id}: drifted. The data moved since it was accepted on ${accepted!.acceptedOn} (simulator ${accepted!.versions.simulator} -> ${versions.simulator}, inputs ${accepted!.versions.inputs} -> ${versions.inputs})`,
	);
	for (const line of lines) console.log(`    ${line}`);
}
if (valueOf('--out')) write(valueOf('--out')!, results);
if (flag('--simulate')) await simulate(evaluated);
if (changedByCode || drifted) console.log(`\n${changedByCode} changed by the code, ${drifted} drifted with the data. Nothing was accepted; see tests/reference/README.md.`);
process.exit(changedByCode || (flag('--strict') && drifted) ? 1 : 0);
