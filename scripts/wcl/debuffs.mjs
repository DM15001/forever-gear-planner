// Which debuffs sat on the enemies in every boss fight of one public report, and when: uptime and the spans
// they were up, so a debuff that fell off shows as a gap. No player, guild or server names are printed.
//   node scripts/wcl/debuffs.mjs <report code> <debuff names, spaces as underscores, comma separated>
import { wcl } from './lib.mjs';
const [code, namesText] = process.argv.slice(2);
if (!/^[A-Za-z0-9]{10,24}$/.test(code ?? '') || !namesText) throw new Error('usage: debuffs.mjs <report code> <debuff names with underscores, comma separated>');
const wanted = namesText.split(',').map(n => n.replaceAll('_', ' ').toLowerCase());
const head = await wcl('query($code: String!) { reportData { report(code: $code) { fights(killType: Encounters) { id encounterID name kill startTime endTime } } } }', { code });
for (const span of head.reportData.report.fights) {
	if (span.encounterID > 10000) continue;
	const data = await wcl('query($code: String!, $fights: [Int]!) { reportData { report(code: $code) { debuffs: table(dataType: Debuffs, fightIDs: $fights, hostilityType: Enemies) } } }', { code, fights: [span.id] });
	const seconds = t => Math.round((t - span.startTime) / 1000);
	const auras = (data.reportData.report.debuffs?.data?.auras ?? []).filter(a => wanted.includes(String(a.name).toLowerCase()));
	console.log('DEBUFF', JSON.stringify({
		boss: span.name, fight: span.id, kill: span.kill, seconds: seconds(span.endTime),
		debuffs: auras.map(a => [a.name, a.guid, Math.round((a.totalUptime / (span.endTime - span.startTime)) * 100), (a.bands ?? []).map(b => [seconds(b.startTime), seconds(b.endTime)])]),
	}));
}
