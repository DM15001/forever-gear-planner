interface Part {
	at: string | null;
	current: boolean;
	held?: boolean;
}
interface Profile {
	effects: Part | null;
	weapons: Part | null;
	weights: Part | null;
}

/** Missing weapons are expected for casters who only use them for their stats. */
export function estimateStatus(build: Profile | undefined, usesWeapons: boolean) {
	const labels = { effects: 'Item effects and set bonuses', weapons: 'Weapons', weights: 'Stat weights' };
	return (Object.keys(labels) as (keyof Profile)[])
		.filter(key => key !== 'weapons' || usesWeapons || build?.weapons)
		.map(key => {
			const part = build?.[key];
			const issues = [];
			if (!part?.at) issues.push('missing');
			else if (!part.current) issues.push('outdated');
			if (part?.held) issues.push('held for review');
			return { label: labels[key], at: part?.at, issue: issues.join(', ') };
		});
}
