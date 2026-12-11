// The top damage rankings of one class and spec on every boss of the given zones. Prints one JSON line per boss:
// rank, DPS, fight length, and the public report and fight it is from. No player or guild names.
//   node scripts/wcl/rankings.mjs <zone ids, comma separated> [class] [spec] [how many]
import { wcl } from './lib.mjs';
const [zoneList = '3004,3005,3006', className = 'Shaman', specName = 'Enhancement', count = '10'] = process.argv.slice(2);
const zones = zoneList.split(',').map(Number);
const world = await wcl('{ worldData { expansions { zones { id name encounters { id name } } } } }');
let shapeShown = false;
for (const zone of world.worldData.expansions.flatMap(e => e.zones ?? []).filter(z => zones.includes(z.id))) {
	for (const encounter of zone.encounters ?? []) {
		try {
			const data = await wcl('query($id: Int!, $className: String!, $specName: String!) { worldData { encounter(id: $id) { characterRankings(className: $className, specName: $specName, metric: dps, page: 1) } } rateLimitData { pointsSpentThisHour } }', { id: encounter.id, className, specName });
			const result = data.worldData.encounter.characterRankings;
			const rows = result?.rankings ?? [];
			if (!shapeShown && rows[0]) {
				shapeShown = true;
				console.log('SHAPE', JSON.stringify(Object.keys(rows[0])), JSON.stringify(Object.keys(result)));
			}
			console.log('BOSS', JSON.stringify({ zone: zone.id, zoneName: zone.name, id: encounter.id, name: encounter.name, total: result?.count ?? rows.length, error: result?.error, spent: data.rateLimitData.pointsSpentThisHour, top: rows.slice(0, Number(count)).map((r, i) => ({ rank: i + 1, dps: Math.round(r.amount), seconds: Math.round((r.duration ?? 0) / 1000), report: r.report?.code, fight: r.report?.fightID, start: r.report?.startTime ?? r.startTime, ilvl: r.bracketData, faction: r.faction, size: r.size })) }));
		} catch (error) {
			console.log('BOSS', JSON.stringify({ zone: zone.id, id: encounter.id, name: encounter.name, failed: String(error).slice(0, 300) }));
		}
	}
}
