// Who hit what in one fight of a public report: every player's damage by enemy, and which abilities they used on
// the enemies whose name contains a given word (for example the totems of a boss). Players are named by
// Class-Spec only; no player, guild or server names are printed.
//   node scripts/wcl/targets.mjs <report code> <fight id> <word in the enemy name>
import { wcl } from './lib.mjs';
const [code, fightText, word] = process.argv.slice(2);
const fight = Number(fightText);
if (!/^[A-Za-z0-9]{10,24}$/.test(code ?? '') || !Number.isInteger(fight) || !/^[A-Za-z]{3,20}$/.test(word ?? '')) throw new Error('usage: targets.mjs <report code> <fight id> <word in the enemy name>');
const head = await wcl('query($code: String!, $fights: [Int]!) { reportData { report(code: $code) { fights(fightIDs: $fights) { name startTime endTime } table(dataType: DamageDone, fightIDs: $fights) } } }', { code, fights: [fight] });
const span = head.reportData.report.fights[0];
const seconds = (span.endTime - span.startTime) / 1000;
const per = n => Math.round(n / seconds);
console.log('TARGETS', JSON.stringify({ boss: span.name, seconds: Math.round(seconds), word }));
for (const player of head.reportData.report.table?.data?.entries ?? []) {
	if (!/^[A-Za-z]+-[A-Za-z]+$/.test(player.icon ?? '')) continue;
	const data = await wcl(
		'query($code: String!, $fights: [Int]!, $source: Int!, $filter: String!) { reportData { report(code: $code) { targets: table(dataType: DamageDone, fightIDs: $fights, sourceID: $source, viewBy: Target) on: table(dataType: DamageDone, fightIDs: $fights, sourceID: $source, filterExpression: $filter) } } }',
		{ code, fights: [fight], source: player.id, filter: `target.name like "%${word}%"` },
	);
	const r = data.reportData.report;
	const targets = (r.targets?.data?.entries ?? []).map(e => [e.name, per(e.total)]).sort((a, b) => b[1] - a[1]);
	const on = (r.on?.data?.entries ?? []).map(e => [e.name, per(e.total), e.hitCount ?? e.uses ?? 0, e.tickCount ?? 0]).sort((a, b) => b[1] - a[1]);
	console.log('PLAYER', JSON.stringify({ who: player.icon, total: per(player.total), targets, onWord: on.reduce((s, e) => s + e[1], 0), abilities: on }));
}
