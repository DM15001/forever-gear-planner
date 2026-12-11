// Shared by the Warcraft Logs scripts: a token from the client credentials, and one GraphQL call.
export const HOST = process.env.WCL_HOST ?? 'https://forever.warcraftlogs.com';
// Two clients can be set (WCL_CLIENT_ID / _SECRET and WCL_CLIENT_ID_2 / _SECRET_2): each has its own hourly quota,
// and when one runs out (HTTP 429) the other takes over.
const CLIENTS = [
	[process.env.WCL_CLIENT_ID, process.env.WCL_CLIENT_SECRET],
	[process.env.WCL_CLIENT_ID_2, process.env.WCL_CLIENT_SECRET_2],
].filter(([id, secret]) => id && secret);
let current = 0;
const tokens = [];
async function tokenOf(index) {
	if (!tokens[index]) {
		const [id, secret] = CLIENTS[index];
		const response = await fetch(`${HOST}/oauth/token`, { method: 'POST', headers: { Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString('base64')}` }, body: new URLSearchParams({ grant_type: 'client_credentials' }) });
		if (!response.ok) throw new Error(`no token for client ${index + 1} (HTTP ${response.status})`);
		const answer = await response.json();
		if (!answer.access_token) throw new Error(`client ${index + 1} got no access token: the answer has ${Object.keys(answer).join(', ')}`);
		console.log(`NOTE client ${index + 1}: token of type ${answer.token_type}, ${String(answer.access_token).length} characters, valid ${answer.expires_in} s`);
		tokens[index] = answer.access_token;
	}
	return tokens[index];
}
export async function wcl(query, variables = {}) {
	if (!CLIENTS.length) throw new Error('WCL_CLIENT_ID or WCL_CLIENT_SECRET is empty: the repository secrets are missing or named differently.');
	for (let attempt = 0; attempt < CLIENTS.length; attempt++) {
		const response = await fetch(`${HOST}/api/v2/client`, { method: 'POST', headers: { Authorization: `Bearer ${await tokenOf(current)}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ query, variables }) });
		if (response.status === 429 && CLIENTS.length > 1 && attempt < CLIENTS.length - 1) {
			console.log(`NOTE client ${current + 1} is out of quota, switching to client ${((current + 1) % CLIENTS.length) + 1}`);
			current = (current + 1) % CLIENTS.length;
			continue;
		}
		if (!response.ok) throw new Error(`query failed (HTTP ${response.status}) with client ${current + 1}: ${(await response.text()).replace(/\s+/g, ' ').slice(0, 200)}`);
		const body = await response.json();
		if (body.errors) throw new Error(JSON.stringify(body.errors).slice(0, 400));
		return body.data;
	}
	throw new Error('query failed (HTTP 429)');
}
console.log(`NOTE ${CLIENTS.length} Warcraft Logs client(s) configured`);
