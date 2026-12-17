// Run with vite-node scripts/check-held.ts -- warrior-fury. No writes or acceptance.
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { GEAR_SLOTS } from '../src/lib/constants';
import { loadGameData } from '../src/lib/gameData';
import { buildPlan } from '../src/lib/plan';
import { DEFAULT_FILTER, plannedGear, type Gear } from '../src/lib/scoring';
import { buildSimRequest, indexSimDb, readSimResult, type SimDb, type SimTemplate } from '../src/lib/sim/request';
import { previewMeasurement, SPECS } from '../src/lib/specs';
import type { Character, SpecConfig } from '../src/lib/types';

const spec = SPECS.find(s => s.id === process.argv.at(-1));
if (!spec || spec.role) throw new Error('Supply a DPS build ID.');
const read = (file: string) => JSON.parse(readFileSync(file, 'utf8'));
const pending = read('src/data/weights/' + spec.id + '.json');
if (!pending.held) process.exit(0);
const preview = previewMeasurement(read('src/specs/' + spec.id + '.json'), pending);
const template: SimTemplate = read('public/sim/template.' + spec.id + '.json');
const index = indexSimDb(read('public/sim/db.json') as SimDb, template);
const player = template.raid.parties[0].players[0];
const character: Character = {
	specId: spec.id, race: player.race, talents: player.talentsString ?? '', professions: [], level: 60,
	gear: GEAR_SLOTS.map((_, i) => player.equipment.items[i]?.id ? player.equipment.items[i] : null),
};
const data = await loadGameData(spec);
const plan = (build: SpecConfig) => plannedGear({ ...character, ...buildPlan({ character, data, spec: build, filter: DEFAULT_FILTER }) }, data);
const active = plan(spec);
const candidate = plan(preview);
const iterations = Number(process.env.CHECK_ITERATIONS ?? 2000);
if (!Number.isInteger(iterations) || iterations < 100) throw new Error('Invalid simulation budget');
const report = { build: spec.id, engine: read('public/sim/setup.json').simVersion.commit, inputs: pending.inputs,
	scenario: 'Preset gear, no professions, default content', active, candidate, iterations };
if (JSON.stringify(active) === JSON.stringify(candidate)) {
	console.log(JSON.stringify({ ...report, samePlan: true }));
	process.exit(0);
}

type Runtime = typeof globalThis & {
	Go: new () => { importObject: WebAssembly.Imports; run(instance: WebAssembly.Instance): Promise<void> };
	wasmready: () => void;
	raidSimJson(input: string): string;
};
const runtime = globalThis as Runtime;
createRequire(import.meta.url)(resolve('public/sim/wasm_exec.js'));
const ready = new Promise<void>(resolve => { runtime.wasmready = resolve; });
const go = new runtime.Go();
const wasm = await WebAssembly.instantiate(new Uint8Array(gunzipSync(readFileSync('public/sim/lib.wasm.gz'))), go.importObject);
void go.run(wasm.instance);
await ready;
function measure(gear: Gear, randomSeed: string) {
	const { request, missingItems } = buildSimRequest(character, gear, index, iterations);
	if (missingItems.length) throw new Error('Missing items: ' + missingItems.join(', '));
	request.simOptions = { iterations, randomSeed };
	const result = readSimResult(runtime.raidSimJson(JSON.stringify(request)), iterations);
	if (![result.dps, result.error].every(Number.isFinite)) throw new Error('Invalid simulation result');
	return { dps: result.dps, standardError: result.error };
}
const runs = ['17', '53'].map(seed => ({ seed, active: measure(active, seed), candidate: measure(candidate, seed) }));
console.log(JSON.stringify({ ...report, runs }));
process.exit(0);
