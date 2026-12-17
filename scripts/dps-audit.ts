// Fixed-seed request parity against the native WoWSims preset runner.
// Set WOW_DB to the full database from the same pages-deploy revision.
import { readFileSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { SPECS } from '../src/lib/specs';
import { buildSimRequest, indexSimDb, readSimResult, type SimDb, type SimTemplate } from '../src/lib/sim/request';
import { GEAR_SLOTS } from '../src/lib/constants';
import type { Character } from '../src/lib/types';
import { DEFAULT_FILTER, plannedGear, slotCandidates, planWithCost, fitOf, scoreSet, type Gear } from '../src/lib/scoring';
import { loadGameData } from '../src/lib/gameData';
import { bounded, exhaustive, withItems, legal } from '../tests/search/exhaustive';
const read = (file: string) => JSON.parse(readFileSync(file, 'utf8'));
const db: SimDb = read('public/sim/db.json');
const profiles = SPECS.filter(s => !s.role);
if (profiles.length < 32 || !process.env.WOW_DB) throw Error('Missing DPS builds or WOW_DB');
const dir = mkdtempSync(resolve(tmpdir(), 'dps-audit-'));
const wasm = resolve(dir, 'sim.wasm');
writeFileSync(wasm, gunzipSync(readFileSync('public/sim/lib.wasm.gz')));
process.env.WASM_EXEC = resolve('public/sim/wasm_exec.js');
const modulePath = resolve('scripts/presets/sim.mjs');
const { loadSim } = await import(modulePath);
const native = await loadSim(wasm, process.env.WOW_DB);
rmSync(dir, { recursive: true });
const runtime = globalThis as typeof globalThis & { raidSimJson(s: string): string };
const iterations = Number(process.env.FIGHTS ?? 100);
if (!Number.isSafeInteger(iterations) || iterations < 20) throw Error('Invalid FIGHTS');
const failures: string[] = [];
for (const spec of profiles) {
	const id = spec.id;
	const template: SimTemplate = read('public/sim/template.' + id + '.json');
	const preset = read(read('src/specs/' + id + '.json').simBuilds[0].local);
	const player = preset.player;
	const character: Character = {
		specId: id, race: player.race, talents: player.talentsString ?? '', level: 60,
		professions: [player.profession1, player.profession2].filter(Boolean),
		gear: GEAR_SLOTS.map((_, i) => player.equipment.items[i]?.id ? player.equipment.items[i] : null),
	};
	const index = indexSimDb(db, template);
	const simulate = (gear: Gear) => {
		const { request, missingItems } = buildSimRequest(character, gear, index, iterations);
		if (missingItems.length) throw Error(id + ' missing ' + missingItems);
		return readSimResult(runtime.raidSimJson(JSON.stringify(request)), iterations).dps;
	};
	const reference = structuredClone(template);
	const party = reference.raid.parties[0];
	party.players[0] = { ...party.players[0], ...player };
	party.buffs = preset.partyBuffs ?? {};
	reference.raid.buffs = preset.raidBuffs ?? {};
	reference.raid.debuffs = preset.debuffs ?? {};
	reference.encounter = preset.encounter;
	const expected = native.run(reference, iterations);
	const actual = simulate(character.gear);
	if (expected.error || expected.missing?.length || !Number.isFinite(expected.dps) || !Number.isFinite(actual) || Math.abs(expected.dps - actual) > 0.00001) failures.push(id);
	console.log(JSON.stringify({ id, expected: expected.dps, actual, iterations, error: expected.error, missing: expected.missing }));
	if (!process.env.POOLS?.split(',').includes(id)) continue;
	const data = await loadGameData(spec);
	const options = { character, data, spec, filter: DEFAULT_FILTER };
	const slots = [0, 1, 4];
	const pool = Object.fromEntries(slots.map(slot => [slot, slotCandidates(slot, character.gear, options).filter(c => c.item.id !== character.gear[slot]?.id).slice(0, 2).map(c => c.item.id)]));
	const problem = bounded(options, pool);
	const best = exhaustive(pool, problem);
	const { plan } = planWithCost(problem.options);
	const chosen = plannedGear({ ...character, plan }, problem.options.data);
	const score = fitOf(scoreSet(chosen, character, problem.options.data, spec));
	let top = -Infinity, count = 0;
	let winner: Gear = [];
	for (const a of [undefined, ...pool[0]]) for (const b of [undefined, ...pool[1]]) for (const c of [undefined, ...pool[4]]) {
		const gear = withItems(character.gear, { 0: a, 1: b, 4: c }, problem);
		if (!legal(gear, data)) continue;
		count++;
		const value = simulate(gear);
		if (value > top) { top = value; winner = gear; }
	}
	if (!count || count !== best.evaluated || !legal(chosen, data)) throw Error('Invalid search fixture ' + id);
	const ids = (gear: Gear) => slots.map(i => gear[i]?.id);
	console.log(JSON.stringify({ pool: id, count, scoreGap: best.fit - score, chosen: ids(chosen), chosenDps: simulate(chosen), winner: ids(winner), top }));
}
console.log('DPS builds:', profiles.length, 'mismatches:', failures);
process.exit(failures.length ? 1 : 0);
