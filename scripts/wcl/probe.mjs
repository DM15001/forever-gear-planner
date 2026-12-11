// Asks the Warcraft Logs API which games and raids it knows, to find where WoW Forever lives there.
// Needs WCL_CLIENT_ID and WCL_CLIENT_SECRET (repository secrets). Prints names and ids only.
//   node scripts/wcl/probe.mjs
const HOSTS = (process.env.WCL_HOSTS ?? 'www,classic,fresh,sod,vanilla,forever').split(',').map(name => `https://${name}.warcraftlogs.com`);
const id = process.env.WCL_CLIENT_ID;
const secret = process.env.WCL_CLIENT_SECRET;
if (!id || !secret) {
	console.log('::error::WCL_CLIENT_ID or WCL_CLIENT_SECRET is empty: the repository secrets are missing or named differently.');
	process.exit(1);
}
const QUERY = '{ rateLimitData { limitPerHour pointsSpentThisHour } worldData { expansions { id name zones { id name frozen encounters { id name } } } } }';
for (const host of HOSTS) {
	try {
		const tokenResponse = await fetch(`${host}/oauth/token`, { method: 'POST', headers: { Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString('base64')}` }, body: new URLSearchParams({ grant_type: 'client_credentials' }) });
		if (!tokenResponse.ok) {
			console.log(`${host}: no token (HTTP ${tokenResponse.status})`);
			continue;
		}
		const { access_token: token } = await tokenResponse.json();
		const response = await fetch(`${host}/api/v2/client`, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ query: QUERY }) });
		if (!response.ok) {
			console.log(`${host}: token ok, query failed (HTTP ${response.status})`);
			continue;
		}
		const body = await response.json();
		if (body.errors) console.log(`${host}: ${JSON.stringify(body.errors).slice(0, 300)}`);
		const data = body.data;
		if (!data) continue;
		console.log(`${host}: limit ${data.rateLimitData?.limitPerHour} points an hour, ${data.rateLimitData?.pointsSpentThisHour} spent`);
		for (const expansion of data.worldData.expansions) {
			console.log(`  expansion ${expansion.id} ${expansion.name}`);
			for (const zone of expansion.zones ?? []) console.log(`    zone ${zone.id} ${zone.name}${zone.frozen ? ' (frozen)' : ''}: ${(zone.encounters ?? []).map(e => `${e.id} ${e.name}`).join(' | ')}`);
		}
	} catch (error) {
		console.log(`${host}: ${String(error).slice(0, 200)}`);
	}
}
