// What one player did in every boss fight of one public report: damage by target and ability, casts, buffs with
// their times, deaths, what they wore and had on them at the pull, and their first casts. One JSON line per fight.
// The player is named by the report's own source id; no player, guild or server names are printed.
//   node scripts/wcl/report.mjs <report code> <source id, or Class-Spec when the raid has exactly one of them>
import { wcl } from './lib.mjs';
const [code, sourceText] = process.argv.slice(2);
if (!/^[A-Za-z0-9]{10,24}$/.test(code ?? '') || !/^(\d+|[A-Za-z]+-[A-Za-z]+)$/.test(sourceText ?? '')) throw new Error('usage: report.mjs <report code> <source id, or Class-Spec when the raid has one of them>');
let source = Number(sourceText);
const OPENER_SECONDS = 45;
const head = await wcl('query($code: String!) { reportData { report(code: $code) { startTime zone { id name } fights(killType: Encounters) { id encounterID name kill startTime endTime fightPercentage size } } } }', { code });
const report = head.reportData.report;
console.log('REPORT', JSON.stringify({ zone: report.zone?.name, day: new Date(report.startTime).toISOString().slice(0, 10), fights: report.fights.map(f => [f.id, f.encounterID, f.name, f.kill ? 'kill' : `wipe ${Math.round(f.fightPercentage ?? 0)}%`, Math.round((f.endTime - f.startTime) / 1000)]) }));
if (!Number.isInteger(source)) {
	// Class-Spec, as the damage table names it: taken from the first kill, and only when exactly one player matches.
	const kill = report.fights.find(f => f.kill) ?? report.fights[0];
	const table = await wcl('query($code: String!, $fights: [Int]!) { reportData { report(code: $code) { table(dataType: DamageDone, fightIDs: $fights) } } }', { code, fights: [kill.id] });
	const matches = (table.reportData.report.table?.data?.entries ?? []).filter(e => e.icon === sourceText);
	if (matches.length !== 1) throw new Error(`${matches.length} players are ${sourceText} in fight ${kill.id}`);
	source = matches[0].id;
	console.log('SOURCE', source);
}
for (const span of report.fights) {
	// Dungeon runs logged in the same report are not what is asked about, and each fight costs quota.
	if (span.encounterID > 10000) continue;
	try {
		const data = await wcl(
			`query($code: String!, $fights: [Int]!, $source: Int!, $start: Float!, $openerEnd: Float!, $end: Float!) { rateLimitData { pointsSpentThisHour } reportData { report(code: $code) {
				all: table(dataType: DamageDone, fightIDs: $fights)
				targets: table(dataType: DamageDone, fightIDs: $fights, sourceID: $source, viewBy: Target)
				abilities: table(dataType: DamageDone, fightIDs: $fights, sourceID: $source)
				casts: table(dataType: Casts, fightIDs: $fights, sourceID: $source)
				taken: table(dataType: DamageTaken, fightIDs: $fights, sourceID: $source)
				buffs: table(dataType: Buffs, fightIDs: $fights, sourceID: $source)
				deaths: table(dataType: Deaths, fightIDs: $fights, sourceID: $source)
				opener: events(dataType: Casts, fightIDs: $fights, sourceID: $source, startTime: $start, endTime: $openerEnd, limit: 200) { data }
				info: events(dataType: CombatantInfo, fightIDs: $fights, sourceID: $source, startTime: $start, endTime: $end, limit: 5) { data }
			} } }`,
			{ code, fights: [span.id], source, start: span.startTime, openerEnd: span.startTime + OPENER_SECONDS * 1000, end: span.endTime },
		);
		const r = data.reportData.report;
		const seconds = (span.endTime - span.startTime) / 1000;
		const entries = (r.all?.data?.entries ?? []).filter(e => e.type !== 'Pet');
		const me = entries.find(e => e.id === source);
		const raid = entries.map(e => ({ dps: Math.round(e.total / seconds), type: e.type, spec: e.icon, me: e.id === source })).sort((a, b) => b.dps - a.dps);
		const names = new Map();
		for (const entry of [...(r.casts?.data?.entries ?? []), ...(r.abilities?.data?.entries ?? [])]) names.set(entry.guid, entry.name);
		for (const aura of r.buffs?.data?.auras ?? []) names.set(aura.guid, aura.name);
		const info = r.info?.data?.[0] ?? {};
		console.log(
			'FIGHT',
			JSON.stringify({
				boss: span.name,
				encounter: span.encounterID,
				fight: span.id,
				kill: span.kill,
				seconds: Math.round(seconds),
				size: span.size,
				dps: me ? Math.round(me.total / seconds) : 0,
				activePercent: me?.activeTime ? Math.round((me.activeTime / (span.endTime - span.startTime)) * 100) : undefined,
				raid: raid.map(e => [e.dps, e.spec, e.me ? 1 : 0]),
				deaths: (r.deaths?.data?.entries ?? []).map(d => [Math.round((d.timestamp - span.startTime) / 1000), d.killingBlow?.name]),
				targets: (r.targets?.data?.entries ?? []).map(e => [e.name, Math.round(e.total / seconds)]).sort((a, b) => b[1] - a[1]).slice(0, 8),
				abilities: (r.abilities?.data?.entries ?? []).map(e => [e.name, Math.round(e.total / seconds), e.hitCount ?? e.uses, e.critHitCount, e.missCount]).sort((a, b) => b[1] - a[1]).slice(0, 14),
				taken: (r.taken?.data?.entries ?? []).map(e => [e.name, Math.round(e.total / seconds), e.hitCount ?? e.uses]).sort((x, y) => y[1] - x[1]).slice(0, 10),
				casts: (r.casts?.data?.entries ?? []).map(e => [e.name, e.total]).sort((a, b) => b[1] - a[1]).slice(0, 25),
				buffs: (r.buffs?.data?.auras ?? []).map(a => [a.name, a.guid, Math.round((a.totalUptime / (span.endTime - span.startTime)) * 100), (a.bands ?? []).slice(0, 6).map(b => Math.round((b.startTime - span.startTime) / 1000))]),
				opener: (r.opener?.data ?? []).filter(e => e.type === 'cast').map(e => [Math.round((e.timestamp - span.startTime) / 100) / 10, names.get(e.abilityGameID) ?? e.abilityGameID]).slice(0, 40),
				atPull: { auras: (info.auras ?? []).map(a => a.name ?? a.ability), gear: (info.gear ?? []).map(g => [g.id, g.itemLevel, g.permanentEnchant, g.temporaryEnchant].filter(v => v !== undefined && v !== null)), talentTree: info.talentTree?.map?.(t => [t.id, t.rank]), stats: { int: info.intellect, sp: info.spellPower ?? info.spirit } },
				spent: data.rateLimitData.pointsSpentThisHour,
			}),
		);
	} catch (error) {
		console.log('FIGHT', JSON.stringify({ boss: span.name, fight: span.id, failed: String(error).slice(0, 300) }));
	}
}
