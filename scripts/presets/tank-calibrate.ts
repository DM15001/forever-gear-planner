// Measures, with the simulator, how a tank build's gear turns into the numbers its minimums are about, and writes
// them as `tank` into src/specs/<build>.json: what one point of a gear stat adds (Stamina to Health, Agility to
// Armor ...) and what talents, raid buffs and consumables give before gear. Run it again when the preset's
// talents, buffs or consumables change.
//
// It also checks the health formula the requirements were first written with against the simulator, and writes
// what it found into `tank.hpCheck`.
//
//   WASM=<lib.wasm, unzipped> npx vite-node scripts/presets/tank-calibrate.ts -- warrior-prot
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadGameData } from '../../src/lib/gameData';
import { scoreSet, type Gear } from '../../src/lib/scoring';
import { SPECS } from '../../src/lib/specs';
import type { Character } from '../../src/lib/types';

const ROOT = new URL('../..', import.meta.url).pathname;
const [specId] = process.argv.slice(2).filter(arg => arg !== '--');
const spec = SPECS.find(s => s.id === specId);
if (!spec) throw new Error(`no build "${specId}"`);
process.env.WASM_EXEC ??= join(ROOT, 'public/sim/wasm_exec.js');
const { loadSim } = await import('./sim.mjs');
const log = console.log;
console.log = () => {}; // the simulator logs every request
const sim = await loadSim(process.env.WASM ?? '/tmp/lib.wasm', join(ROOT, 'public/sim/db.json'));
const template = JSON.parse(readFileSync(join(ROOT, `public/sim/template.${specId}.json`), 'utf8'));
const data = await loadGameData(spec);

// Indexes into the simulator's stat arrays (proto/common.proto).
const STAT = { agility: 1, stamina: 2, hitRating: 17, expertiseRating: 21, defenseRating: 22, armor: 27, bonusArmor: 28, health: 29 };
const PSEUDO = { meleeHit: 12, expertise: 27 };
type Final = { stats: number[]; pseudoStats: number[] };
const finalOf = (request: unknown): Final => sim.stats(request).raidStats.parties[0].players[0].finalStats;
const round = (value: number, digits = 3) => Math.round(value * 10 ** digits) / 10 ** digits;
const player = () => template.raid.parties[0].players[0];
/** The same request without raid buffs, party buffs, the player's own buffs and consumables: what the character has alone. */
const unbuffed = (request: any, race?: string) => {
	const bare = structuredClone(request);
	bare.raid.buffs = {};
	bare.raid.debuffs = {};
	bare.raid.parties[0].buffs = {};
	const p = bare.raid.parties[0].players[0];
	p.buffs = {};
	p.consumables = {};
	if (race) p.race = race;
	return bare;
};
const withGear = (items: unknown[]) => {
	const request = structuredClone(template);
	request.raid.parties[0].players[0].equipment = { items };
	return request;
};
const bonus = (request: any, index: number, amount: number) => {
	const next = structuredClone(request);
	const p = next.raid.parties[0].players[0];
	p.bonusStats = { apiVersion: 4, stats: Array(40).fill(0), pseudoStats: Array(40).fill(0) };
	p.bonusStats.stats[index] = amount;
	return next;
};
const slope = (request: any, stat: keyof typeof STAT, amount: number, of: (final: Final) => number) => round((of(finalOf(bonus(request, STAT[stat], amount))) - of(finalOf(request))) / amount);

const character = { race: player().race, level: 60, talents: '', professions: [], gear: [] } as unknown as Character;
const gearOf = (items: { id?: number; enchant?: number; randomSuffix?: number }[]) => scoreSet(items.map(piece => (piece?.id ? { id: piece.id, ...(piece.enchant ? { enchant: piece.enchant } : {}), ...(piece.randomSuffix ? { randomSuffix: piece.randomSuffix } : {}) } : null)) as Gear, character, data, spec).stats;
const sum = (stats: Record<string, number>, each: Record<string, number>) => Object.entries(each).reduce((total, [stat, value]) => total + (stats[stat] ?? 0) * value, 0);

const presetItems = player().equipment.items;
const preset = gearOf(presetItems);
const bare = unbuffed(template);
const buffedFinal = finalOf(template);
const bareFinal = finalOf(bare);

const values: Record<string, { constant: number; perPoint: Record<string, number>; byRace?: Record<string, number> }> = {};
const measure = (key: string, request: any, of: (final: Final) => number, stats: [keyof typeof STAT, number][], offset = 0) => {
	const perPoint = Object.fromEntries(stats.map(([stat, amount]) => [stat, slope(request, stat, amount, of)]));
	values[key] = { constant: round(of(finalOf(request)) + offset - sum(preset, perPoint), 1), perPoint };
};
// What the requirements read straight off the gear.
values.stamina = { constant: 0, perPoint: { stamina: 1 } };
values.armor = { constant: 0, perPoint: { armor: 1, bonusArmor: 1 } };
values.blockValue = { constant: 0, perPoint: { blockValue: 1 } };
// Total defense: 300 at level 60, the build's talents, and defense rating on gear.
measure('defense', bare, f => f.stats[STAT.defenseRating], [['defenseRating', 50]], 300);
// Expertise from gear alone, like hit: the flask's part differs per raid.
values.expertise = { constant: 0, perPoint: { expertiseRating: slope(bare, 'expertiseRating', 50, f => f.pseudoStats[PSEUDO.expertise]) } };
// Health without buffs, and for information with the build's raid buffs and consumables.
measure('health', bare, f => f.stats[STAT.health], [['stamina', 100], ['health', 1000]]);
measure('healthBuffed', template, f => f.stats[STAT.health], [['stamina', 100], ['health', 1000]]);
measure('armorBuffed', template, f => f.stats[STAT.armor], [['armor', 1000], ['bonusArmor', 1000], ['agility', 100]]);
// Other races: their base stamina differs by a point or three.
const byRace: Record<string, number> = {};
for (const race of spec.races) {
	const difference = round(finalOf(unbuffed(template, race.id)).stats[STAT.health] - bareFinal.stats[STAT.health], 1);
	if (difference !== 0) byRace[race.id] = difference;
}
if (Object.keys(byRace).length) values.health.byRace = byRace;

log('preset, unbuffed:', JSON.stringify({ health: bareFinal.stats[STAT.health], defense: 300 + bareFinal.stats[STAT.defenseRating] }), '| buffed:', JSON.stringify({ health: buffedFinal.stats[STAT.health], armor: buffedFinal.stats[STAT.armor], hit: buffedFinal.pseudoStats[PSEUDO.meleeHit], expertise: buffedFinal.pseudoStats[PSEUDO.expertise] }));
log('values:', JSON.stringify(values));

// Check 1: the planner's numbers against the simulator on the build's other preset sets.
const lines: string[] = [];
const model = (key: string, stats: Record<string, number>) => values[key].constant + sum(stats, values[key].perPoint);
for (const build of (spec as unknown as { simBuilds?: { label: string; local: string }[] }).simBuilds ?? []) {
	const items = JSON.parse(readFileSync(join(ROOT, build.local), 'utf8')).player.equipment.items;
	const stats = gearOf(items);
	const request = withGear(items);
	const [sim, simBare] = [finalOf(request), finalOf(unbuffed(request))];
	const row = { set: build.label, gearStamina: stats.stamina ?? 0, gearArmor: (stats.armor ?? 0) + (stats.bonusArmor ?? 0), blockValue: stats.blockValue ?? 0, healthSim: simBare.stats[STAT.health], healthPlanner: round(model('health', stats), 0), buffedSim: sim.stats[STAT.health], buffedPlanner: round(model('healthBuffed', stats), 0), defenseSim: 300 + simBare.stats[STAT.defenseRating], defensePlanner: model('defense', stats) };
	log('check:', JSON.stringify(row));
	// Check 2: the formula the floors were first written with (10 Health per Stamina beyond the first 20).
	const flat = stats.health ?? 0;
	const tenPer = 1689 + 20 + 10 * (110 + 2 + (stats.stamina ?? 0) - 20) + flat;
	lines.push(`${build.label}: simulator ${Math.round(row.healthSim)}, planner ${row.healthPlanner}, the 10-per-Stamina formula ${tenPer}`);
}
const perStamina = values.health.perPoint.stamina;
const passes = Math.abs(perStamina - 10) < 0.01;
const hpCheck = `${new Date().toISOString().slice(0, 10)}, unbuffed health of the preset sets. ${lines.join('; ')}. The simulator gives ${perStamina} Health per Stamina, not 10 (WoWSims sim/core/character.go, HealthPerStamina = 15). ${passes ? 'The formula holds.' : 'The formula the health floors were worked out with does not hold, so the gear-stamina floors stay in force (useHpFloor: false).'}`;
log(hpCheck);

const file = join(ROOT, 'src/specs', `${specId}.json`);
const json = JSON.parse(readFileSync(file, 'utf8'));
json.tank = { ...json.tank, measuredOn: new Date().toISOString().slice(0, 10), hpCheck, values };
// The measured block goes before the hand-kept requirements, which are the longer read.
const { requirements, ...rest } = json.tank;
json.tank = { ...rest, requirements };
writeFileSync(file, JSON.stringify(json, null, '\t') + '\n');
log('written:', file.replace(ROOT, ''));
process.exit(0);
