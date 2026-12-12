// Where one player's damage in each boss kill of a public report stands among everyone logged for that spec:
// the percentile Warcraft Logs gives, overall and within the item level bracket, and how many parses it is out of.
// No player, guild or server names are printed.
//   node scripts/wcl/parses.mjs <report code> <Class-Spec, when the raid has exactly one of them>
import { wcl } from './lib.mjs';
const [code, who] = process.argv.slice(2);
if (!/^[A-Za-z0-9]{10,24}$/.test(code ?? '') || !/^[A-Za-z]+-[A-Za-z]+$/.test(who ?? '')) throw new Error('usage: parses.mjs <report code> <Class-Spec>');
const [wantClass, wantSpec] = who.split('-');
const data = await wcl('query($code: String!) { rateLimitData { pointsSpentThisHour } reportData { report(code: $code) { all: rankings(playerMetric: dps, compare: Rankings) today: rankings(playerMetric: dps, compare: Rankings, timeframe: Today) } } }', { code });
const report = data.reportData.report;
const PRIVATE = new Set(['name', 'server', 'guild', 'id', 'region']);
const plain = c => Object.fromEntries(Object.entries(c).filter(([k]) => !PRIVATE.has(k)));
const pick = set => new Map((set?.data ?? []).map(f => {
	const everyone = Object.values(f.roles ?? {}).flatMap(r => r.characters ?? []);
	const mine = everyone.filter(c => c.class === wantClass && c.spec === wantSpec);
	return [f.fightID, { boss: f.encounter?.name, seconds: Math.round((f.duration ?? 0) / 1000), size: f.size, me: mine.length === 1 ? plain(mine[0]) : null, count: mine.length }];
}));
const all = pick(report.all), today = pick(report.today);
for (const [fight, row] of all) {
	if (!row.me) { console.log('PARSE', JSON.stringify({ fight, boss: row.boss, note: `${row.count} players are ${who}` })); continue; }
	console.log('PARSE', JSON.stringify({ fight, boss: row.boss, seconds: row.seconds, size: row.size, historical: row.me, today: today.get(fight)?.me ?? null }));
}
console.log('SPENT', data.rateLimitData?.pointsSpentThisHour);
