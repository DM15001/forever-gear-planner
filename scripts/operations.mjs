// Public Pages metadata only. Never copy Actions logs, credentials or private commit text.
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const read = file => JSON.parse(readFileSync(file, 'utf8'));
async function get(url, headers = {}) {
	try {
		const response = await fetch(url, { headers, signal: AbortSignal.timeout(12000), redirect: 'error' });
		if (response.ok) return await response.json();
	} catch { /* Report missing data explicitly. */ }
	return null;
}
const workflows = {};
const names = ['engine','presets','measure','weights','weapons','atlasloot'];
await Promise.all(names.map(async name => {
	const url = 'https://api.github.com/repos/' + process.env.GITHUB_REPOSITORY + '/actions/workflows/' + name + '.yml/runs?branch=main&status=completed&per_page=1';
	const run = (await get(url, { Authorization: 'Bearer ' + process.env.GH_TOKEN }))?.workflow_runs?.[0];
	workflows[name] = run ? run.conclusion + ' · ' + run.updated_at : 'unknown';
}));
const upstream = (await get('https://raw.githubusercontent.com/wowsims/pages-deploy/main/forever/version.json'))?.commit ?? null;
const changes = await get('https://api.github.com/repos/wowsims/forever/commits?per_page=5');
const commits = Array.isArray(changes) ? changes.map(c => ({ sha: c.sha, title: c.commit.message.split('\n')[0].slice(0,160) })) : [];
let surprises = null;
try {
	const data = JSON.parse(execFileSync(process.execPath, ['scripts/measurement-surprises.mjs','--json'], { maxBuffer: 8e6 }));
	for (const rows of [data.jumps, data.oddOnes, data.presetNothing]) for (const row of rows) console.log("Measurement review", JSON.stringify(row));
	if (data.comparedWith) surprises = data.jumps.length + data.oddOnes.length + data.presetNothing.length;
} catch { console.warn('::warning::Measurement comparison unavailable'); }
const report = { checked: new Date().toISOString(), engine: read('public/sim/setup.json').simVersion.commit,
	upstream, atlas: read('src/config/atlasloot/sources.json').importedAt, keyConfigured: process.env.ATLAS_READY === 'true',
	workflows, surprises, commits };
writeFileSync('dist/operations.json', JSON.stringify(report));
if (!report.keyConfigured || upstream !== report.engine || surprises !== 0 || !commits.length ||
	Object.values(workflows).some(v => !v.startsWith('success '))) console.warn('::warning::Review developer News for incomplete or changed data');
