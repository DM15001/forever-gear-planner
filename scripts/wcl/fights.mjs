// What the top players of one class and spec did on a boss: damage by target and by ability, casts, buffs with
// their times, what they wore and had on them at the pull, and their first casts. One JSON line per ranked fight.
// Prints no player, guild or server names: a player is "rank 1", "rank 2".
//   node scripts/wcl/fights.mjs <zone ids> <how many per boss> [encounter ids or "all"] [class] [spec] [raw]
import { wcl } from './lib.mjs';
const [zoneList = '3001,3002,3003', count = '5', only = 'all', className = 'Shaman', specName = 'Enhancement', raw = ''] = process.argv.slice(2);
const zones = zoneList.split(',').map(Number);
const wanted = only === 'all' ? null : only.split(',').map(Number);
const OPENER_SECONDS = 45;
const cut = (value, length) => JSON.stringify(value).slice(0, length);
const world = await wcl('{ worldData { expansions { zones { id name encounters { id name } } } } }');
let rawShown = false;
for (const zone of world.worldData.expansions.flatMap(e => e.zones ?? []).filter(z => zones.includes(z.id))) {
	for (const encounter of (zone.encounters ?? []).filter(e => !wanted || wanted.includes(e.id))) {
		let rows = [];
		try {
			const ranked = await wcl('query($id: Int!, $className: String!, $specName: String!) { worldData { encounter(id: $id) { characterRankings(className: $className, specName: $specName, metric: dps, page: 1) } } }', { id: encounter.id, className, specName });
			rows = ranked.worldData.encounter.characterRankings?.rankings ?? [];
		} catch (error) {
			console.log('FAILED', encounter.name, String(error).slice(0, 200));
		}
		const all = rows.map(r => Math.round(r.amount));
		console.log('BOSS', JSON.stringify({ zone: zone.name, id: encounter.id, name: encounter.name, ranked: rows.length, dps: { top: all[0], tenth: all[9], fiftieth: all[49], hundredth: all[99] } }));
		for (const [index, row] of rows.slice(0, Number(count)).entries()) {
			const code = row.report?.code;
			const fight = row.report?.fightID;
			try {
				const first = await wcl('query($code: String!, $fights: [Int]!) { reportData { report(code: $code) { fights(fightIDs: $fights) { id startTime endTime kill size enemyNPCs { id gameID } } masterData { actors(type: "NPC") { id gameID name subType } } table(dataType: DamageDone, fightIDs: $fights) } } }', { code, fights: [fight] });
				const report = first.reportData.report;
				const span = report.fights[0];
				const entries = report.table?.data?.entries ?? [];
				const me = entries.find(e => e.name === row.name && e.type === className) ?? entries.find(e => e.name === row.name);
				if (!me) {
					console.log('FIGHT', JSON.stringify({ boss: encounter.name, rank: index + 1, dps: Math.round(row.amount), missing: 'player not in the damage table' }));
					continue;
				}
				const raidDps = entries.filter(e => e.type !== 'Pet').map(e => Math.round(e.total / ((span.endTime - span.startTime) / 1000))).sort((a, b) => b - a);
				const second = await wcl(
					`query($code: String!, $fights: [Int]!, $source: Int!, $start: Float!, $openerEnd: Float!, $end: Float!) { rateLimitData { pointsSpentThisHour } reportData { report(code: $code) {
						targets: table(dataType: DamageDone, fightIDs: $fights, sourceID: $source, viewBy: Target)
						abilities: table(dataType: DamageDone, fightIDs: $fights, sourceID: $source)
						casts: table(dataType: Casts, fightIDs: $fights, sourceID: $source)
						buffs: table(dataType: Buffs, fightIDs: $fights, sourceID: $source)
						opener: events(dataType: Casts, fightIDs: $fights, sourceID: $source, startTime: $start, endTime: $openerEnd, limit: 200) { data }
						info: events(dataType: CombatantInfo, fightIDs: $fights, sourceID: $source, startTime: $start, endTime: $end, limit: 5) { data }
					} } }`,
					{ code, fights: [fight], source: me.id, start: span.startTime, openerEnd: span.startTime + OPENER_SECONDS * 1000, end: span.endTime },
				);
				const r = second.reportData.report;
				if (raw && !rawShown) {
					rawShown = true;
					for (const key of ['targets', 'abilities', 'casts', 'buffs']) console.log('RAW', key, cut({ keys: Object.keys(r[key]?.data ?? {}), first: r[key]?.data?.entries?.[0] ?? r[key]?.data?.auras?.[0] }, 1500));
					console.log('RAW opener', cut(r.opener?.data?.slice(0, 3), 1200));
					console.log('RAW info', cut(r.info?.data?.[0], 4000));
				}
				const seconds = (span.endTime - span.startTime) / 1000;
				const names = new Map();
				for (const entry of [...(r.casts?.data?.entries ?? []), ...(r.abilities?.data?.entries ?? [])]) names.set(entry.guid, entry.name);
				for (const aura of r.buffs?.data?.auras ?? []) names.set(aura.guid, aura.name);
				const info = r.info?.data?.[0] ?? {};
				console.log(
					'FIGHT',
					JSON.stringify({
						boss: encounter.name,
						rank: index + 1,
						dps: Math.round(row.amount),
						seconds: Math.round(seconds),
						report: code,
						fight,
						size: span.size,
						raidDps: raidDps.slice(0, 5),
						placeInRaid: raidDps.indexOf(Math.round(me.total / seconds)) + 1,
						targets: (r.targets?.data?.entries ?? []).map(e => [e.name, Math.round(e.total / seconds)]).sort((a, b) => b[1] - a[1]).slice(0, 8),
						abilities: (r.abilities?.data?.entries ?? []).map(e => [e.name, Math.round(e.total / seconds), e.hitCount ?? e.uses]).sort((a, b) => b[1] - a[1]).slice(0, 14),
						casts: (r.casts?.data?.entries ?? []).map(e => [e.name, e.total]).sort((a, b) => b[1] - a[1]).slice(0, 25),
						buffs: (r.buffs?.data?.auras ?? []).map(a => [a.name, a.guid, Math.round((a.totalUptime / (span.endTime - span.startTime)) * 100), (a.bands ?? []).slice(0, 6).map(b => Math.round((b.startTime - span.startTime) / 1000))]),
						opener: (r.opener?.data ?? []).filter(e => e.type === 'cast').map(e => [Math.round((e.timestamp - span.startTime) / 100) / 10, names.get(e.abilityGameID) ?? e.abilityGameID]).slice(0, 40),
						atPull: { auras: (info.auras ?? []).map(a => a.name ?? a.ability), gear: (info.gear ?? []).map(g => [g.id, g.permanentEnchant, g.temporaryEnchant].filter(v => v !== undefined && v !== null)), talents: info.talents, talentTree: info.talentTree?.map?.(t => [t.id, t.rank]) },
						spent: second.rateLimitData.pointsSpentThisHour,
					}),
				);
			} catch (error) {
				console.log('FIGHT', JSON.stringify({ boss: encounter.name, rank: index + 1, report: code, fight, failed: String(error).slice(0, 300) }));
			}
		}
	}
}
