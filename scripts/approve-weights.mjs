// Approve the exact reviewed files. Usage: node scripts/approve-weights.mjs id:sha256 ...
// No simulator rerun and no policy change for future measurements.
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
const approvals = process.argv.slice(2);
if (!approvals.length) throw Error('Expected build:sha256');
const changes = approvals.map(entry => {
	if (!/^[a-z0-9-]+:[a-f0-9]{64}$/.test(entry)) throw Error('Bad approval');
	const [id, digest] = entry.split(':');
	const file = 'src/data/weights/' + id + '.json';
	const content = readFileSync(file);
	const spec = JSON.parse(readFileSync('src/specs/' + id + '.json'));
	const status = JSON.parse(execFileSync(process.execPath, ['scripts/build-weights.mjs', '--spec', id, '--status']));
	const { held, reasons, ...data } = JSON.parse(content);
	if (spec.role || !held || !status.current || !reasons?.length || createHash('sha256').update(content).digest('hex') !== digest ||
		!(data.dpsPerPoint > 0) || !(data.referenceDps > 0) || !Object.values(data.stats).every(Number.isFinite)) {
		throw Error('Invalid, stale or unreviewed measurement for ' + id);
	}
	return { file, data: { ...data, accepted: reasons } };
});
for (const { file, data } of changes) writeFileSync(file, JSON.stringify(data, null, '\t') + '\n');
execFileSync(process.execPath, ['scripts/measurement-status.mjs'], { stdio: 'inherit' });
