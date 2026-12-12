// Where every player's kill parses in a public report stand among everyone logged for their spec: percentile and
// rank out of all parses, damage for tanks and damage dealers, healing for healers. Players are named by
// Class-Spec only; no player, guild or server names are printed.
//   node scripts/wcl/raid-parses.mjs <report code>
import { wcl } from './lib.mjs';
const [code] = process.argv.slice(2);
if (!/^[A-Za-z0-9]{10,24}$/.test(code ?? '')) throw new Error('usage: raid-parses.mjs <report code>');
const data = await wcl('query($code: String!) { rateLimitData { pointsSpentThisHour } reportData { report(code: $code) { dps: rankings(playerMetric: dps, compare: Rankings) hps: rankings(playerMetric: hps, compare: Rankings) } } }', { code });
const report = data.reportData.report;
const row = c => [`${c.class}-${c.spec}`, Math.round(c.amount), c.rankPercent, c.rank, c.totalParses, c.bracketData];
const healing = new Map((report.hps?.data ?? []).map(f => [f.fightID, f.roles?.healers?.characters ?? []]));
for (const f of report.dps?.data ?? []) {
	console.log('PARSES', JSON.stringify({
		fight: f.fightID, boss: f.encounter?.name, seconds: Math.round((f.duration ?? 0) / 1000),
		tanks: (f.roles?.tanks?.characters ?? []).map(row),
		dps: (f.roles?.dps?.characters ?? []).map(row),
		healers: (healing.get(f.fightID) ?? []).map(row),
	}));
}
console.log('SPENT', data.rateLimitData?.pointsSpentThisHour);
