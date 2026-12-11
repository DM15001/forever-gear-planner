// Shared by the Warcraft Logs scripts: a token from the client credentials, and one GraphQL call.
export const HOST = process.env.WCL_HOST ?? 'https://forever.warcraftlogs.com';
let token;
export async function wcl(query, variables = {}) {
	const id = process.env.WCL_CLIENT_ID;
	const secret = process.env.WCL_CLIENT_SECRET;
	if (!id || !secret) throw new Error('WCL_CLIENT_ID or WCL_CLIENT_SECRET is empty: the repository secrets are missing or named differently.');
	if (!token) {
		const response = await fetch(`${HOST}/oauth/token`, { method: 'POST', headers: { Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString('base64')}` }, body: new URLSearchParams({ grant_type: 'client_credentials' }) });
		if (!response.ok) throw new Error(`no token (HTTP ${response.status})`);
		token = (await response.json()).access_token;
	}
	const response = await fetch(`${HOST}/api/v2/client`, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ query, variables }) });
	if (!response.ok) throw new Error(`query failed (HTTP ${response.status})`);
	const body = await response.json();
	if (body.errors) throw new Error(JSON.stringify(body.errors).slice(0, 400));
	return body.data;
}
