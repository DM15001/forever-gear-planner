import { type TankStanding, tankShown } from '../lib/tank';
import type { SpecConfig } from '../lib/types';

/**
 * A tank build's requirements as lines, like the hit cap: "Stamina on gear 194 / 190 ✓", "Defense 322 / 331 ✗ (−9)".
 * `planned` shows the plan next to what is worn; a line is red when the last set in view misses it.
 */
export function TankMinimums({ spec, now, planned }: { spec: SpecConfig; now: TankStanding[]; planned?: TankStanding[] }) {
	if (!spec.tank || now.length === 0) return null;
	const line = (standing: TankStanding) => `${tankShown(standing, standing.value)} / ${tankShown(standing, standing.min)} ${standing.met ? '✓' : `✗ (−${tankShown(standing, standing.deficit)})`}`;
	return (
		<div className="tank-minimums">
			<span className="field-label">Survival requirements</span>
			<ul className="plain-list">
				{now.map((standing, index) => {
					const after = planned?.[index];
					const last = after ?? standing;
					return (
						<li key={standing.key} className={last.met ? 'tank-met' : 'tank-missed'} title={standing.why}>
							<span className="tank-label">
								{standing.label}
								{standing.hard && <span className="tank-kind">hard</span>}
							</span>
							<span className="num">{after ? `${line(standing)} now, ${line(after)} planned` : line(standing)}</span>
						</li>
					);
				})}
			</ul>
			{planned && planned.some(standing => !standing.met) && <p className="hint tank-missed-note">No set from the content you switched on holds every requirement. This is the closest one; what is missing is in red.</p>}
		</div>
	);
}
