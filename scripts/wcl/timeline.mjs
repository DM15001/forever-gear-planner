// The timeline of a few named spells and buffs for the top players of a class and spec on given bosses: every cast
// start, cast, damage tick and buff change, as [seconds, kind, spell]. One JSON line per ranked fight, no names of
// players, guilds or servers.
//   node scripts/wcl/timeline.mjs <encounter ids> <how many per boss> <class> <spec> <spell names, comma separated, _ for spaces>
import { wcl } from './lib.mjs';
const [encounterList, count = '5', className = 'Warlock', specName = 'Affliction', spellList = 'Wrack,Shadow_Bolt,Shadow_Trance'] = process.argv.slice(2);
const spells = spellList.split(',').map(name => name.replaceAll('_', ' '));
if (spells.some(name => !/^[A-Za-z' :-]{2,40}$/.test(name))) throw new Error('not a spell name');
const KIND = { begincast: 'b', cast: 'c', damage: 'd', applybuff: 'a', removebuff: 'r', refreshbuff: 'f', applydebuff: 'A', removedebuff: 'R', refreshdebuff: 'F', applybuffstack: 's', removebuffstack: 't' };
for (const id of encounterList.split(',').map(Number)) {
	const ranked = await wcl('query($id: Int!, $className: String!, $specName: String!) { worldData { encounter(id: $id) { name characterRankings(className: $className, specName: $specName, metric: dps, page: 1) } } }', { id, className, specName });
	const encounter = ranked.worldData.encounter;
	const rows = encounter.characterRankings?.rankings ?? [];
	console.log('BOSS', JSON.stringify({ id, name: encounter.name, ranked: rows.length, top: Math.round(rows[0]?.amount ?? 0), tenth: Math.round(rows[9]?.amount ?? 0) }));
	for (const [index, row] of rows.slice(0, Number(count)).entries()) {
		const code = row.report?.code;
		const fight = row.report?.fightID;
		try {
			const first = await wcl('query($code: String!, $fights: [Int]!) { reportData { report(code: $code) { fights(fightIDs: $fights) { startTime endTime } table(dataType: DamageDone, fightIDs: $fights) } } }', { code, fights: [fight] });
			const span = first.reportData.report.fights[0];
			const entries = first.reportData.report.table?.data?.entries ?? [];
			const me = entries.find(e => e.name === row.name && e.type === className) ?? entries.find(e => e.name === row.name);
			if (!me) {
				console.log('TIMELINE', JSON.stringify({ boss: encounter.name, rank: index + 1, missing: true }));
				continue;
			}
			const filter = `ability.name IN (${spells.map(name => `"${name}"`).join(',')})`;
			const events = [];
			let from = span.startTime;
			let spent;
			for (let page = 0; page < 6 && from; page++) {
				const data = await wcl('query($code: String!, $fights: [Int]!, $source: Int!, $start: Float!, $end: Float!, $filter: String!) { rateLimitData { pointsSpentThisHour } reportData { report(code: $code) { events(dataType: All, fightIDs: $fights, sourceID: $source, startTime: $start, endTime: $end, filterExpression: $filter, limit: 10000, includeResources: false) { data nextPageTimestamp } } } }', { code, fights: [fight], source: me.id, start: from, end: span.endTime, filter });
				const chunk = data.reportData.report.events;
				events.push(...(chunk.data ?? []));
				from = chunk.nextPageTimestamp;
				spent = data.rateLimitData.pointsSpentThisHour;
			}
			// A proc buff on the player himself: asked for by its id, the name filter above does not always find it.
			const buffId = Number(process.env.WCL_BUFF_ID ?? 17941);
			const buffs = await wcl('query($code: String!, $fights: [Int]!, $source: Int!, $start: Float!, $end: Float!, $ability: Float!) { reportData { report(code: $code) { events(dataType: Buffs, fightIDs: $fights, sourceID: $source, startTime: $start, endTime: $end, abilityID: $ability, limit: 10000) { data } } } }', { code, fights: [fight], source: me.id, start: span.startTime, end: span.endTime, ability: buffId });
			events.push(...(buffs.reportData.report.events.data ?? []));
			events.sort((x, y) => x.timestamp - y.timestamp);
			const names = new Map();
			const abilities = (me.abilities ?? []).concat(...entries.filter(e => e.id === me.id).map(e => e.abilities ?? []));
			for (const ability of abilities) names.set(ability.guid, ability.name);
			const short = new Map();
			const line = events
				.filter(e => KIND[e.type])
				.map(e => {
					const guid = e.abilityGameID;
					if (!short.has(guid)) short.set(guid, short.size);
					return [Math.round((e.timestamp - span.startTime) / 10) / 100, KIND[e.type], short.get(guid), ...(e.type === 'damage' ? [e.tick ? 1 : 0, e.amount ?? 0, e.hitType ?? 0] : [])];
				});
			console.log('TIMELINE', JSON.stringify({ boss: encounter.name, rank: index + 1, dps: Math.round(row.amount), seconds: Math.round((span.endTime - span.startTime) / 1000), spells: [...short.entries()].map(([guid, key]) => [key, guid, names.get(guid)]), spent, events: line }));
		} catch (error) {
			console.log('TIMELINE', JSON.stringify({ boss: encounter.name, rank: index + 1, failed: String(error).slice(0, 300) }));
		}
	}
}
