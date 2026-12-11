// A healer's boss fights: healing by spell with overheal, casts, buffs with their times, deaths, the raid's other
// healers, and what was worn and active at the pull. Either one player's fights in one public report, or the ranked
// healers of a class and spec on given bosses. One JSON line per fight; no player, guild or server names.
//   node scripts/wcl/healer.mjs report <report code> <Class-Spec>
//   node scripts/wcl/healer.mjs top <encounter ids> <how many per boss> <class> <spec> [from rank]
import { wcl } from './lib.mjs';
const [mode, ...rest] = process.argv.slice(2);

async function fight(code, span, source, label) {
	const data = await wcl(
		`query($code: String!, $fights: [Int]!, $source: Int!, $start: Float!, $end: Float!) { rateLimitData { pointsSpentThisHour } reportData { report(code: $code) {
			all: table(dataType: Healing, fightIDs: $fights)
			spells: table(dataType: Healing, fightIDs: $fights, sourceID: $source)
			targets: table(dataType: Healing, fightIDs: $fights, sourceID: $source, viewBy: Target)
			casts: table(dataType: Casts, fightIDs: $fights, sourceID: $source)
			buffs: table(dataType: Buffs, fightIDs: $fights, sourceID: $source)
			deaths: table(dataType: Deaths, fightIDs: $fights)
			damage: table(dataType: DamageDone, fightIDs: $fights, sourceID: $source)
			info: events(dataType: CombatantInfo, fightIDs: $fights, sourceID: $source, startTime: $start, endTime: $end, limit: 5) { data }
		} } }`,
		{ code, fights: [span.id], source, start: span.startTime, end: span.endTime },
	);
	const r = data.reportData.report;
	const ms = span.endTime - span.startTime;
	const seconds = ms / 1000;
	const entries = (r.all?.data?.entries ?? []).filter(e => e.type !== 'Pet');
	const me = entries.find(e => e.id === source);
	const info = r.info?.data?.[0] ?? {};
	const per = total => Math.round((total ?? 0) / seconds);
	console.log(
		'HEAL',
		JSON.stringify({
			...label,
			seconds: Math.round(seconds),
			size: span.size,
			hps: per(me?.total),
			overhealPercent: me ? Math.round(((me.overheal ?? 0) / Math.max(1, (me.total ?? 0) + (me.overheal ?? 0))) * 100) : undefined,
			activePercent: me?.activeTime ? Math.round((me.activeTime / ms) * 100) : undefined,
			healers: entries.map(e => [per(e.total), e.icon, Math.round(((e.overheal ?? 0) / Math.max(1, (e.total ?? 0) + (e.overheal ?? 0))) * 100), e.id === source ? 1 : 0]).sort((a, b) => b[0] - a[0]).slice(0, 6),
			raidDeaths: (r.deaths?.data?.entries ?? []).length,
			ownDeaths: (r.deaths?.data?.entries ?? []).filter(d => d.id === source).map(d => Math.round((d.timestamp - span.startTime) / 1000)),
			spells: (r.spells?.data?.entries ?? []).map(e => [e.name, per(e.total), Math.round(((e.overheal ?? 0) / Math.max(1, (e.total ?? 0) + (e.overheal ?? 0))) * 100), e.hitCount ?? e.uses, e.critHitCount]).sort((a, b) => b[1] - a[1]).slice(0, 14),
			targets: (r.targets?.data?.entries ?? []).map(e => [e.icon ?? e.type, per(e.total)]).sort((a, b) => b[1] - a[1]).slice(0, 10),
			casts: (r.casts?.data?.entries ?? []).map(e => [e.name, e.total]).sort((a, b) => b[1] - a[1]).slice(0, 25),
			buffs: (r.buffs?.data?.auras ?? []).map(a => [a.name, Math.round((a.totalUptime / ms) * 100), (a.bands ?? []).slice(0, 6).map(b => Math.round((b.startTime - span.startTime) / 1000))]),
			damage: (r.damage?.data?.entries ?? []).map(e => [e.name, per(e.total)]).slice(0, 5),
			atPull: { auras: (info.auras ?? []).map(a => a.name ?? a.ability), gear: (info.gear ?? []).map(g => [g.id, g.itemLevel, g.permanentEnchant].filter(v => v !== undefined && v !== null)), talentTree: info.talentTree?.map?.(t => [t.id, t.rank]) },
			spent: data.rateLimitData.pointsSpentThisHour,
		}),
	);
}

if (mode === 'report') {
	const [code, icon] = rest;
	if (!/^[A-Za-z0-9]{10,24}$/.test(code ?? '') || !/^[A-Za-z]+-[A-Za-z]+$/.test(icon ?? '')) throw new Error('usage: healer.mjs report <report code> <Class-Spec>');
	const head = await wcl('query($code: String!) { reportData { report(code: $code) { fights(killType: Encounters) { id encounterID name kill startTime endTime fightPercentage size } } } }', { code });
	const fights = head.reportData.report.fights;
	const kill = fights.find(f => f.kill) ?? fights[0];
	const table = await wcl('query($code: String!, $fights: [Int]!) { reportData { report(code: $code) { table(dataType: Healing, fightIDs: $fights) } } }', { code, fights: [kill.id] });
	const matches = (table.reportData.report.table?.data?.entries ?? []).filter(e => e.icon === icon);
	if (matches.length !== 1) throw new Error(`${matches.length} players are ${icon} in fight ${kill.id}`);
	for (const span of fights) {
		try {
			await fight(code, span, matches[0].id, { boss: span.name, encounter: span.encounterID, fight: span.id, result: span.kill ? 'kill' : `wipe ${Math.round(span.fightPercentage ?? 0)}%` });
		} catch (error) {
			console.log('HEAL', JSON.stringify({ boss: span.name, fight: span.id, failed: String(error).slice(0, 300) }));
		}
	}
} else if (mode === 'top') {
	const [encounterList, count = '3', className = 'Priest', specName = 'Holy', fromRank = '1'] = rest;
	for (const id of encounterList.split(',').map(Number)) {
		const ranked = await wcl('query($id: Int!, $className: String!, $specName: String!) { worldData { encounter(id: $id) { name characterRankings(className: $className, specName: $specName, metric: hps, page: 1) } } }', { id, className, specName });
		const encounter = ranked.worldData.encounter;
		const rows = encounter.characterRankings?.rankings ?? [];
		const all = rows.map(r => Math.round(r.amount));
		console.log('BOSS', JSON.stringify({ id, name: encounter.name, ranked: rows.length, hps: { top: all[0], tenth: all[9], fiftieth: all[49], hundredth: all[99] } }));
		const first = Math.max(1, Number(fromRank)) - 1;
		for (const [offset, row] of rows.slice(first, first + Number(count)).entries()) {
			const code = row.report?.code;
			const fightId = row.report?.fightID;
			try {
				const head = await wcl('query($code: String!, $fights: [Int]!) { reportData { report(code: $code) { fights(fightIDs: $fights) { id startTime endTime size } table(dataType: Healing, fightIDs: $fights) } } }', { code, fights: [fightId] });
				const span = head.reportData.report.fights[0];
				const entries = head.reportData.report.table?.data?.entries ?? [];
				const me = entries.find(e => e.name === row.name && e.type === className) ?? entries.find(e => e.name === row.name);
				if (!me) throw new Error('player not in the healing table');
				await fight(code, span, me.id, { boss: encounter.name, rank: first + offset + 1, ranked: Math.round(row.amount) });
			} catch (error) {
				console.log('HEAL', JSON.stringify({ boss: encounter.name, rank: first + offset + 1, failed: String(error).slice(0, 300) }));
			}
		}
	}
} else throw new Error('usage: healer.mjs report|top ...');
