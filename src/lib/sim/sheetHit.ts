import { useEffect, useState } from 'react';
import type { Gear } from '../scoring';
import type { Character, SpecConfig } from '../types';

/** Hit chance in percent, per kind of attack, with the part that does not come from gear and race. */
export interface SheetHit {
	melee: HitParts;
	spell: HitParts;
	ranged: HitParts;
}
export interface HitParts {
	/** What the character sheet shows: gear, race, talents and set bonuses, without buffs. */
	total: number;
	/** The part from talents and set bonuses. */
	talents: number;
}

// The simulator's own numbering (proto/common.proto, PseudoStat).
const MELEE_HIT = 12;
const SPELL_HIT = 13;
const RANGED_HIT = 24;

/** Reads the simulator's character stats (its computeStats answer): hit after gear, and after talents. */
export function readSheetHit(statsJson: string | null | undefined): SheetHit | undefined {
	if (!statsJson) return undefined;
	const player = JSON.parse(statsJson).raidStats?.parties?.[0]?.players?.[0];
	const gear: number[] | undefined = player?.gearStats?.pseudoStats;
	const talents: number[] | undefined = player?.talentsStats?.pseudoStats;
	if (!gear || !talents) return undefined;
	const parts = (index: number): HitParts => {
		const total = Number(talents[index] ?? 0);
		return { total, talents: Math.round((total - Number(gear[index] ?? 0)) * 10) / 10 };
	};
	return { melee: parts(MELEE_HIT), spell: parts(SPELL_HIT), ranged: parts(RANGED_HIT) };
}

/** Which hit chance a build lives on: a hunter's shots, a weapon's swings, or spells. */
export function hitKind(spec: SpecConfig): keyof SheetHit {
	if ((spec.weights.rangedDps ?? 0) > 0 && spec.weights.mainHandDps <= 0) return 'ranged';
	return spec.weights.mainHandDps > 0 ? 'melee' : 'spell';
}

/**
 * "11.3% hit" with what it is made of, for a line and its hover text. A build that swings a weapon and casts
 * (an Enhancement Shaman) gets its spell hit named too when the two differ, since the game shows one number.
 */
export function sheetHitText(sheet: SheetHit, spec: SpecConfig): { total: number; short: string; text: string; detail: string } {
	const kind = hitKind(spec);
	const own = sheet[kind];
	const percent = (value: number) => `${value.toFixed(1)}%`;
	const other = kind === 'melee' && Math.abs(sheet.spell.total - own.total) >= 0.05 ? `, spells ${percent(sheet.spell.total)}` : '';
	const from = own.talents > 0 ? `${percent(own.total - own.talents)} from gear and race, ${percent(own.talents)} from talents and set bonuses` : 'all of it from gear and race';
	return { total: own.total, short: percent(own.total), text: `${percent(own.total)}${other}`, detail: `As the character sheet in game shows it, without buffs: ${from}${other ? `. Spells: ${percent(sheet.spell.total)}` : ''}.` };
}

/** The sheet's hit for `gear`, once the simulator has answered; undefined until then, and when it cannot say. */
export function useSheetHit(character: Character, gear: Gear, enabled = true): SheetHit | undefined {
	const [state, setState] = useState<{ key: string; hit: SheetHit | undefined }>();
	const key = JSON.stringify([character.specId, character.race, character.talents, character.simSettings?.id, gear.map(piece => [piece?.id ?? 0, piece?.enchant ?? 0, piece?.randomSuffix ?? 0])]);
	useEffect(() => {
		if (!enabled) return;
		let live = true;
		// Loaded on demand: the simulator is large, and a page that never shows hit never asks.
		void import('./client')
			.then(({ simClient }) => simClient.sheetHit(character, gear))
			.then(hit => live && setState({ key, hit }))
			.catch(() => live && setState({ key, hit: undefined }));
		return () => {
			live = false;
		};
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [key, enabled]);
	return state?.key === key ? state.hit : undefined;
}
