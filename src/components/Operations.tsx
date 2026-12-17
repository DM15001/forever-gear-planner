import { useEffect, useState } from 'react';
import status from '../data/measurementStatus.json';

interface Report {
	checked: string;
	engine: string;
	upstream: string | null;
	atlas: string;
	keyConfigured: boolean;
	workflows: Record<string, string>;
	surprises: number | null;
	commits: { sha: string; title: string }[];
}

/** Public metadata only. The channel switch is a display preference. */
export function Operations() {
	const [report, setReport] = useState<Report | null>(null);
	const [failed, setFailed] = useState(false);
	const [now] = useState(() => Date.now());
	useEffect(() => {
		const controller = new AbortController();
		void fetch(import.meta.env.BASE_URL + 'operations.json', { cache: 'no-store', signal: controller.signal })
			.then(async response => {
				if (!response.ok) throw Error();
				const data: Report = await response.json();
				if (!Number.isFinite(Date.parse(data.checked)) || !Array.isArray(data.commits) || !data.workflows) throw Error();
				setReport(data);
			}).catch(() => { if (!controller.signal.aborted) setFailed(true); });
		return () => controller.abort();
	}, []);
	const builds = Object.entries(status.builds).filter(([, b]) => b.weights);
	const held = builds.filter(([, b]) => b.weights?.held).map(([id]) => id);
	const stale = builds.filter(([, b]) => !b.weights?.current).map(([id]) => id);
	return (
		<details open>
			<summary>Developer info · data and simulations</summary>
			<p>Local engine {status.simVersion} · {builds.length} weight profiles · Held: {held.join(', ') || 'none'} · Outdated: {stale.join(', ') || 'none'}</p>
			{report ? <>
				<p>Main checked {report.checked} {now - Date.parse(report.checked) > 36 * 3600000 && '· STALE'} · WoWSims {report.upstream ? report.upstream === report.engine ? 'matched main' : 'differs from main' : 'unavailable'}</p>
				<p>AtlasLoot data from {report.atlas} · {report.keyConfigured ? 'API configured' : 'API key missing'} · Measurement anomalies: {report.surprises ?? 'unknown'}</p>
				<ul>{Object.entries(report.workflows).map(([name, value]) => <li key={name}>{name} · {value}</li>)}</ul>
				<strong>Recent WoWSims changes</strong>
				<ul>{report.commits.map(c => <li key={c.sha}><a href={'https://github.com/wowsims/forever/commit/' + c.sha}>{c.title}</a></li>)}</ul>
			</> : <p>{failed ? 'No published GitHub report available.' : 'Loading GitHub report…'}</p>}
			<a href="https://github.com/DM15001/forever-gear-planner/actions">Inspect GitHub Actions</a>
		</details>
	);
}
