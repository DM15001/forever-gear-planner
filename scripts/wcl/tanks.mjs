// How the top tanks of one class and spec stood on each boss: what they wore, their stats and health at the pull,
// how the boss's melee swings landed on them (and how that changes while Shield Block is up), their cooldowns and
// whether they died. One JSON line per ranked fight. Prints no player, guild or server names.
//   node scripts/wcl/tanks.mjs <zone ids> <how many per boss> [encounter ids or "all"] [class] [spec] [from rank]
import { wcl } from './lib.mjs';
const [zoneList = '3001,3002,3003', count = '6', only = 'all', className = 'Warrior', specName = 'Protection', fromRank = '1'] = process.argv.slice(2);
const zones = zoneList.split(',').map(Number);
const wanted = only === 'all' ? null : only.split(',').map(Number);
const BLOCK_BUFFS = ['Shield Block'];
const world = await wcl('{ worldData { expansions { zones { id name encounters { id name } } } } }');
for (const zone of world.worldData.expansions.flatMap(e => e.zones ?? []).filter(z => zones.includes(z.id))) {
	for (const encounter of (zone.encounters ?? []).filter(e => !wanted || wanted.includes(e.id))) {
		let rows = [];
		try {
			const ranked = await wcl('query($id: Int!, $className: String!, $specName: String!) { worldData { encounter(id: $id) { characterRankings(className: $className, specName: $specName, metric: dps, page: 1) } } }', { id: encounter.id, className, specName });
			rows = ranked.worldData.encounter.characterRankings?.rankings ?? [];
		} catch (error) {
			console.log('FAILED', encounter.name, String(error).slice(0, 200));
		}
		console.log('BOSS', JSON.stringify({ zone: zone.name, id: encounter.id, name: encounter.name, ranked: rows.length }));
		const first = Math.max(1, Number(fromRank)) - 1;
		for (const [offset, row] of rows.slice(first, first + Number(count)).entries()) {
			const rank = first + offset + 1;
			const code = row.report?.code;
			const fight = row.report?.fightID;
			try {
				const head = await wcl('query($code: String!, $fights: [Int]!) { reportData { report(code: $code) { fights(fightIDs: $fights) { id startTime endTime kill size } taken: table(dataType: DamageTaken, fightIDs: $fights) deaths: table(dataType: Deaths, fightIDs: $fights) } } }', { code, fights: [fight] });
				const report = head.reportData.report;
				const span = report.fights[0];
				const seconds = (span.endTime - span.startTime) / 1000;
				const takers = (report.taken?.data?.entries ?? []).filter(e => e.type !== 'Pet' && e.type !== 'NPC').sort((a, b) => b.total - a.total);
				const me = takers.find(e => e.name === row.name);
				if (!me) {
					console.log('TANK', JSON.stringify({ boss: encounter.name, rank, missing: 'player not in the damage-taken table' }));
					continue;
				}
				const body = await wcl(
					`query($code: String!, $fights: [Int]!, $who: Int!, $start: Float!, $end: Float!) { rateLimitData { pointsSpentThisHour } reportData { report(code: $code) {
						taken: table(dataType: DamageTaken, fightIDs: $fights, sourceID: $who)
						buffs: table(dataType: Buffs, fightIDs: $fights, sourceID: $who)
						swings: events(dataType: DamageTaken, fightIDs: $fights, sourceID: $who, startTime: $start, endTime: $end, limit: 3000, includeResources: true, filterExpression: "ability.id = 1") { data }
						info: events(dataType: CombatantInfo, fightIDs: $fights, sourceID: $who, startTime: $start, endTime: $end, limit: 5) { data }
					} } }`,
					{ code, fights: [fight], who: me.id, start: span.startTime, end: span.endTime },
				);
				const r = body.reportData.report;
				const auras = r.buffs?.data?.auras ?? [];
				const bands = auras.filter(a => BLOCK_BUFFS.includes(a.name)).flatMap(a => a.bands ?? []);
				const blocking = time => bands.some(band => time >= band.startTime && time <= band.endTime);
				// Boss melee on this player by how it landed (Warcraft Logs' hitType numbers), with Shield Block up and without.
				const landed = { up: {}, down: {} };
				let [biggest, health, healthAtPull] = [0, 0, 0];
				for (const swing of r.swings?.data ?? []) {
					const side = blocking(swing.timestamp) ? landed.up : landed.down;
					side[swing.hitType] = (side[swing.hitType] ?? 0) + 1;
					biggest = Math.max(biggest, swing.amount ?? 0);
					health = Math.max(health, swing.maxHitPoints ?? swing.targetResources?.maxHitPoints ?? 0);
					// The first swing is before Last Stand and the like: the health the tank walked in with.
					if (!healthAtPull) healthAtPull = swing.maxHitPoints ?? swing.targetResources?.maxHitPoints ?? 0;
				}
				const info = r.info?.data?.[0] ?? {};
				const plain = Object.fromEntries(Object.entries(info).filter(([key, value]) => typeof value === 'number' && !['timestamp', 'sourceID', 'fight', 'specID', 'faction', 'sourceInstance'].includes(key)));
				const uptime = name => Math.round(((auras.find(a => a.name === name)?.totalUptime ?? 0) / (span.endTime - span.startTime)) * 100);
				console.log(
					'TANK',
					JSON.stringify({
						boss: encounter.name,
						rank,
						seconds: Math.round(seconds),
						size: span.size,
						// 1 = took the most damage in the raid.
						takenPlace: takers.indexOf(me) + 1,
						dtps: Math.round(me.total / seconds),
						meleeDtps: Math.round(((r.taken?.data?.entries ?? []).find(e => e.guid === 1)?.total ?? 0) / seconds),
						died: (report.deaths?.data?.entries ?? []).some(e => e.name === row.name),
						health,
						healthAtPull,
						biggest,
						landed,
						shieldBlock: uptime('Shield Block'),
						cooldowns: ['Shield Wall', 'Last Stand', 'Greater Stoneshield', 'Lifegiving Gem'].map(name => [name, uptime(name)]).filter(entry => entry[1] > 0),
						stats: plain,
						gear: (info.gear ?? []).map(g => [g.id, g.itemLevel, g.permanentEnchant].filter(v => v !== undefined && v !== null)),
						auras: (info.auras ?? []).map(a => a.name ?? a.ability),
						talents: info.talents,
						spent: body.rateLimitData.pointsSpentThisHour,
					}),
				);
			} catch (error) {
				console.log('TANK', JSON.stringify({ boss: encounter.name, rank, failed: String(error).slice(0, 300) }));
			}
		}
	}
}
