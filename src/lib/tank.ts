import type { HitSummary } from './stats';
import type { Character, Item, SpecConfig, Stats } from './types';

/** One requirement of a tank build as it applies to a character: the profile's floor, or what the character set instead. */
export interface TankRule {
	key: string;
	label: string;
	/** "%" for percentages, empty for plain numbers. */
	unit: string;
	on: boolean;
	min: number;
	/** A set that misses a hard requirement is infeasible; a soft one costs a penalty. */
	hard: boolean;
	/** Score points taken off per point missed (per 1% for the percentages). */
	penaltyPerPoint: number;
	why: string;
	/** True when the character changed this one against its profile. */
	changed: boolean;
}

/** Where a gear set stands on one requirement. */
export interface TankStanding extends TankRule {
	value: number;
	met: boolean;
	/** How far below the floor, 0 when met. */
	deficit: number;
	/** What the shortfall takes off the set's score, in the planner's unit (DPS). */
	penalty: number;
}

export type TankChoice = NonNullable<Character['tank']>;

const ARMOR_SLOTS = new Set(['head', 'shoulder', 'chest', 'wrist', 'hands', 'waist', 'legs', 'feet']);

/** True while the build's armor rule is in force for this character: a Protection Warrior plans plate only. */
export const tankArmorRule = (spec: SpecConfig, character: Pick<Character, 'tank'> | null | undefined): boolean => !!spec.tank?.armorTypes?.length && !character?.tank?.anyArmor;

/**
 * May a tank of this build plan the item? With the armor rule in force, armor pieces of a lighter kind are out,
 * however well they score and whether or not the armor floor is held without them. What is worn is never touched.
 */
export const tankArmorFits = (item: Item, spec: SpecConfig, character: Pick<Character, 'tank'> | null | undefined): boolean =>
	!tankArmorRule(spec, character) || !ARMOR_SLOTS.has(item.slot) || !item.armorType || spec.tank!.armorTypes!.includes(item.armorType);

/**
 * The gear's stats with what its set bonuses add (`tank.setStats`): two pieces of the Protection raid set give
 * Defense, four give expertise. For the requirements only; the score never counts these stats.
 */
export function withTankSetStats(stats: Stats, setCounts: ReadonlyMap<number, number>, spec: SpecConfig): Stats {
	const bonuses = spec.tank?.setStats;
	if (!bonuses) return stats;
	let result = stats;
	for (const [setId, count] of setCounts) {
		for (const [pieces, added] of Object.entries(bonuses[String(setId)] ?? {})) {
			if (Number(pieces) > count) continue;
			if (result === stats) result = { ...stats };
			for (const [stat, value] of Object.entries(added)) result[stat] = (result[stat] ?? 0) + value;
		}
	}
	return result;
}

/** How many pieces of each item set a gear list holds. */
export function setCountsOf(gear: readonly ({ id: number } | null | undefined)[], itemById: ReadonlyMap<number, Item>): Map<number, number> {
	const counts = new Map<number, number>();
	for (const piece of gear) {
		const setId = piece ? itemById.get(piece.id)?.setId : undefined;
		if (setId) counts.set(setId, (counts.get(setId) ?? 0) + 1);
	}
	return counts;
}

/** The requirements that keep a tank alive, as against those that make threat (hit, expertise). */
const SURVIVAL_KEYS = new Set(['health', 'stamina', 'armor', 'blockValue', 'defense']);

/**
 * How sturdy a gear set is, as one number: every survival value times what the build pays for a point of it
 * (`penaltyPerPoint`), whether or not its floor is switched on or reached. Only good for comparing two sets of one
 * build: the simulator check uses it so that it never trades survival for damage.
 */
export function tankSurvival(stats: Stats, hit: HitSummary, spec: SpecConfig, race?: string | null): number {
	const tank = spec.tank;
	if (!tank) return 0;
	return tank.requirements
		.filter(rule => SURVIVAL_KEYS.has(rule.key) && (!rule.when || (rule.when === 'hpFloor') === tank.useHpFloor))
		.reduce((sum, rule) => sum + tankValue(rule.key, stats, hit, spec, race) * rule.penaltyPerPoint, 0);
}

/** The profile a character plans with: its own choice, else the build's default. */
export const tankProfile = (spec: SpecConfig, character: Pick<Character, 'tank'> | null | undefined): string => {
	const tank = spec.tank;
	if (!tank) return '';
	const chosen = character?.tank?.profile;
	return chosen && tank.profiles.some(profile => profile.id === chosen) ? chosen : tank.defaultProfile;
};

/**
 * Every requirement of the build for this character, switched on or off. The health floor and the gear-stamina
 * floor never apply together: the build's `useHpFloor` says which of the two is in force.
 */
export function tankRules(spec: SpecConfig, character: Pick<Character, 'tank'> | null | undefined): TankRule[] {
	const tank = spec.tank;
	if (!tank) return [];
	const profile = tankProfile(spec, character);
	return tank.requirements
		.filter(rule => !rule.when || (rule.when === 'hpFloor') === tank.useHpFloor)
		.map(rule => {
			const own = character?.tank?.rules?.[rule.key];
			const floor = rule.floors[profile];
			const min = typeof own?.min === 'number' && Number.isFinite(own.min) && own.min >= 0 ? own.min : (floor ?? rule.fallback);
			return {
				key: rule.key,
				label: rule.label,
				unit: rule.unit ?? '',
				on: own?.on ?? floor !== undefined,
				min,
				hard: own?.hard ?? false,
				penaltyPerPoint: rule.penaltyPerPoint,
				why: rule.why,
				changed: own !== undefined && (own.on !== undefined || own.min !== undefined || own.hard !== undefined),
			};
		});
}

/** A gear set's number for one of the build's values ("stamina", "armor", "defense", "health", "healthBuffed" ...). */
export function tankValue(key: string, stats: Stats, hit: HitSummary, spec: SpecConfig, race?: string | null): number {
	const tank = spec.tank;
	if (!tank) return 0;
	if (key === 'hit') return hit.total;
	// `values` is missing only while scripts/presets/tank-calibrate.ts measures a new build.
	const rule = tank.values?.[key];
	if (!rule) return 0;
	let value = rule.constant + ((race && rule.byRace?.[race]) || 0);
	for (const [stat, each] of Object.entries(rule.perPoint)) value += (stats[stat] ?? 0) * each;
	return value;
}

/**
 * Where a gear set stands on the requirements that are switched on. The values are the gear's stats run through
 * what scripts/presets/tank-calibrate.ts measured with the simulator on the build's preset.
 */
export function tankStandings(stats: Stats, hit: HitSummary, spec: SpecConfig, character: Pick<Character, 'tank' | 'race'> | null | undefined): TankStanding[] {
	const perPoint = spec.weights.dpsPerPoint ?? 1;
	return tankRules(spec, character)
		.filter(rule => rule.on)
		.map(rule => {
			const raw = tankValue(rule.key, stats, hit, spec, character?.race);
			// Rounded the way it is shown, so 5.999% does not read as 6% missed.
			const value = rule.unit === '%' ? Math.round(raw * 100) / 100 : Math.round(raw);
			const deficit = Math.max(0, Math.round((rule.min - value) * 100) / 100);
			return { ...rule, value, met: deficit === 0, deficit, penalty: deficit * rule.penaltyPerPoint * perPoint };
		});
}

/** What the missed requirements take off a set's score. */
export const tankPenalty = (standings: TankStanding[]): number => standings.reduce((sum, standing) => sum + standing.penalty, 0);

/** False when a hard requirement is missed: such a set ranks below every set that holds them all. */
export const tankFeasible = (standings: TankStanding[]): boolean => standings.every(standing => standing.met || !standing.hard);

/** "Health 4,480 / 4,600 (−120)" for every requirement missed, for a plan that could not hold them all. */
export const tankDeficits = (standings: TankStanding[]): string[] => standings.filter(standing => !standing.met).map(standing => `${standing.label} ${tankShown(standing, standing.value)} / ${tankShown(standing, standing.min)} (−${tankShown(standing, standing.deficit)})`);

/** A value of a requirement as text: "8.0%", "4,600". */
export const tankShown = (rule: Pick<TankRule, 'unit'>, value: number): string => (rule.unit === '%' ? `${(Math.round(value * 10) / 10).toFixed(1)}%` : Math.round(value).toLocaleString('en-US'));

/** A character with one requirement changed: switched, given another floor, or made hard. `undefined` puts a field back to the profile's. */
export function withTankRule(character: Character, key: string, change: { on?: boolean; min?: number; hard?: boolean }): Character {
	const rules = { ...character.tank?.rules, [key]: { ...character.tank?.rules?.[key], ...change } };
	for (const [field, value] of Object.entries(rules[key])) if (value === undefined) delete (rules[key] as Record<string, unknown>)[field];
	if (Object.keys(rules[key]).length === 0) delete rules[key];
	return { ...character, tank: { ...character.tank, rules } };
}

/** A character on another profile; its own changes to single requirements are dropped, since they were made against the old one. */
export const withTankProfile = (character: Character, profile: string): Character => ({ ...character, tank: { profile, ...(character.tank?.anyArmor ? { anyArmor: true } : {}) } });

/** A character with the build's armor rule lifted or back in force. */
export function withTankAnyArmor(character: Character, anyArmor: boolean): Character {
	const { anyArmor: _dropped, ...rest } = character.tank ?? {};
	return { ...character, tank: { ...rest, ...(anyArmor ? { anyArmor: true } : {}) } };
}

/** A tank choice read from a share link or a saved file: only its known fields, in their plain types. */
export function tankChoice(raw: unknown): TankChoice | undefined {
	if (!raw || typeof raw !== 'object') return undefined;
	const source = raw as { profile?: unknown; rules?: unknown; anyArmor?: unknown };
	const rules: NonNullable<TankChoice['rules']> = {};
	if (source.rules && typeof source.rules === 'object') {
		for (const [key, value] of Object.entries(source.rules as Record<string, unknown>).slice(0, 20)) {
			if (!/^[a-zA-Z]{1,24}$/.test(key) || !value || typeof value !== 'object') continue;
			const rule = value as { on?: unknown; min?: unknown; hard?: unknown };
			const kept = {
				...(typeof rule.on === 'boolean' ? { on: rule.on } : {}),
				...(typeof rule.min === 'number' && Number.isFinite(rule.min) && rule.min >= 0 && rule.min <= 100000 ? { min: rule.min } : {}),
				...(typeof rule.hard === 'boolean' ? { hard: rule.hard } : {}),
			};
			if (Object.keys(kept).length) rules[key] = kept;
		}
	}
	const profile = typeof source.profile === 'string' && /^[a-z]{1,16}$/.test(source.profile) ? source.profile : undefined;
	const anyArmor = source.anyArmor === true;
	if (!profile && Object.keys(rules).length === 0 && !anyArmor) return undefined;
	return { ...(profile ? { profile } : {}), ...(Object.keys(rules).length ? { rules } : {}), ...(anyArmor ? { anyArmor } : {}) };
}
