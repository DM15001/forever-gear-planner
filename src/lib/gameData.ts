import { buildGuides, type Guide, type SimSet } from './guides';
import wingConfig from '../config/dungeonWings.json';
import notAvailable from '../config/not-available.json';
import { applyLoot } from './loot';
import { DEFAULT_SPEC, enchantUsableBy, usableBy } from './specs';
import type { Enchant, Item, Npc, RandomSuffix, SimValues, SlotKind, SpecConfig, Stats, Zone, Fight } from './types';

export interface GameData {
	/** The enemy kind and terrain the scores assume, from the character. */
	fight?: Fight;
	/** Sets whose bonuses the character chose to leave out of the scores (their values are taken out of simValues.sets). */
	ignoredSets?: Set<number>;
	/** Enchants the character leaves out of the plan (Content Selection), by the id of the enchant's formula item. Worn ones still count as worn. */
	hiddenEnchants?: Set<number>;
	itemById: Map<number, Item>;
	enchantsBySlot: Map<SlotKind, Enchant[]>;
	/** Per slot, the effect ids of enchants that cannot be had yet (src/config/not-available.json): a saved plan that still names one drops it. */
	closedEnchants?: Map<SlotKind, Set<number>>;
	suffixById: Map<number, RandomSuffix>;
	zoneById: Map<number, Zone>;
	npcById: Map<number, Npc>;
	/** Curated lists: the sim maintainers' sets and hand-kept guide lists. */
	guides: Guide[];
	simValues: SimValues;
	builtAt: string;
}

const byId = <T extends { id: number }>(list: unknown) => new Map((list as T[]).map(entry => [entry.id, entry]));

/**
 * Loads the generated data as separate chunks, so the page shell appears before the 2 MB item list,
 * and narrows it to what one spec can use: its items, its enchants, its guide lists.
 */
export async function loadGameData(spec: SpecConfig = DEFAULT_SPEC): Promise<GameData> {
	const [items, enchants, suffixes, zones, npcs, simSets, simValuesJson, setValuesJson, meta] = await Promise.all([
		import('../data/items.json'),
		import('../data/enchants.json'),
		import('../data/randomSuffixes.json'),
		import('../data/zones.json'),
		import('../data/npcs.json'),
		import('../data/simSets.json'),
		import('../data/simValues.json'),
		import('../data/setValues.json'),
		import('../data/meta.json'),
	]);
	// This build's own measurement (scripts/build-sim-values.mjs, made in GitHub Actions) when there is one.
	const own = MEASURED[`../data/simValues/${spec.id}.json`];
	const enchantsBySlot = new Map<SlotKind, Enchant[]>();
	// Enchants the database carries from another version of the game are left out; a few get the stats the game really gives.
	const closed = notAvailable.enchants as Record<string, string>;
	const fixed = notAvailable.enchantStats as unknown as Record<string, Stats>;
	const specEnchants = (enchants.default as unknown as Enchant[])
		.filter(enchant => enchantUsableBy(enchant, spec) && !(enchant.itemId && closed[enchant.itemId]))
		.map(enchant => (enchant.itemId && fixed[enchant.itemId] ? { ...enchant, stats: fixed[enchant.itemId] } : enchant));
	const closedEnchants = new Map<SlotKind, Set<number>>();
	for (const enchant of enchants.default as unknown as Enchant[]) {
		if (!enchant.itemId || !closed[enchant.itemId]) continue;
		for (const slot of enchant.slots) {
			if (!closedEnchants.has(slot)) closedEnchants.set(slot, new Set());
			closedEnchants.get(slot)!.add(enchant.effectId);
		}
	}
	for (const enchant of specEnchants) {
		for (const slot of enchant.slots) {
			if (!enchantsBySlot.has(slot)) enchantsBySlot.set(slot, []);
			enchantsBySlot.get(slot)!.push(enchant);
		}
	}
	for (const list of enchantsBySlot.values()) list.sort((a, b) => a.name.localeCompare(b.name));
	// The item records are copied: loading adds dungeon names and drop chances to their sources.
	const itemById = new Map((items.default as unknown as Item[]).filter(item => usableBy(item, spec)).map(item => [item.id, { ...item, sources: item.sources?.map(source => ({ ...source })) }]));
	const zoneById = byId<Zone>([...(zones.default as Zone[]), ...(notAvailable.ownRaidZones as Zone[])]);
	const npcById = byId<Npc>(npcs.default);
	standInIcons(itemById);
	// Raids WoWSims lists under another zone id than the planner's switches use.
	const aliases = notAvailable.raidZoneAliases as Record<string, number | string>;
	for (const item of itemById.values()) {
		for (const source of item.sources ?? []) {
			const alias = source.zoneId !== undefined ? aliases[String(source.zoneId)] : undefined;
			if (typeof alias === 'number') source.zoneId = alias;
		}
	}
	// An item with a random suffix is planned with the suffix that is worth most to this spec.
	const suffixById = byId<RandomSuffix>(suffixes.default);
	for (const item of itemById.values()) {
		if (!item.randomSuffixOptions?.length || !item.randPropPoints) continue;
		let best: { id: number; name: string; worth: number } | null = null;
		for (const id of item.randomSuffixOptions) {
			const suffix = suffixById.get(id);
			if (!suffix) continue;
			let worth = 0;
			for (const [key, share] of Object.entries(suffix.stats)) worth += Math.floor((item.randPropPoints * share) / 10000) * (spec.weights.stats[key] ?? 0);
			if (!best || worth > best.worth) best = { id, name: suffix.name, worth };
		}
		if (best && best.worth > 0) {
			item.bestSuffix = best.id;
			item.bestSuffixName = best.name;
		}
	}
	applyLoot(itemById, npcById, zoneById);
	fileNewRaidLoot(itemById);
	tagDungeons([...itemById.values(), ...specEnchants], zoneById, npcById);
	return {
		itemById,
		enchantsBySlot,
		closedEnchants,
		suffixById,
		zoneById,
		npcById,
		guides: buildGuides((simSets.default as unknown as SimSet[]).filter(set => set.spec === spec.id), spec.id),
		// Effects, proc enchants and set bonuses have only been measured for the Enhancement Shaman so far.
		simValues: await withWeapons(
			own ? readMeasured((await own()).default) : withSetValues(
			readSimValues(spec.id === DEFAULT_SPEC.id ? (simValuesJson.default as unknown as RawSimValues) : EMPTY_SIM_VALUES, spec.weights.dpsPerPoint ?? 1),
			(setValuesJson.default as unknown as RawSetValues).specs[spec.id],
		),
			spec.id,
		),
		builtAt: meta.default.generatedAt,
	};
}

const WINGS = wingConfig as unknown as Record<string, Record<string, string[]> | string>;

/**
 * The loot of the two new raids has no source in the WoWSims data yet. What is clearly theirs (see `newRaidLoot` in
 * src/config/not-available.json, or the raid's own artwork as icon) is filed under the two raids together, boss not
 * known, marked as assumed. Runs after the loot tables, so a real source always wins.
 */
function fileNewRaidLoot(itemById: Map<number, Item>) {
	const rule = notAvailable.newRaidLoot;
	const artwork = Object.entries(notAvailable.openRaidIcons).filter((entry): entry is [string, number] => typeof entry[1] === 'number').map(([pattern, zoneId]) => [new RegExp(pattern), zoneId] as const);
	for (const item of itemById.values()) {
		if (item.sources?.length || item.unreleased) continue;
		const byIcon = item.icon ? artwork.find(([pattern]) => pattern.test(item.icon!))?.[1] : undefined;
		const byRule = item.quality === 'epic' && item.id >= rule.firstItemId && (item.ilvl ?? 0) >= rule.minItemLevel ? rule.zoneId : undefined;
		const zoneId = byIcon ?? byRule;
		if (zoneId !== undefined) item.sources = [{ kind: 'drop', zoneId, zoneKind: 'raid', otherName: 'Boss not known yet', assumed: true }];
	}
}

/**
 * WoWSims has no icon yet for some hundred items, most of them new raid and crafted pieces. Until it does, such an
 * item borrows one: from an item of the same name (the crafted and the token version of a class set piece share
 * their artwork), else the commonest icon of its slot and armor or weapon type. A stand-in, not the item's own picture.
 */
function standInIcons(itemById: Map<number, Item>) {
	const kindOf = (item: Item) => `${item.slot}|${item.armorType ?? item.weapon?.type ?? item.rangedType ?? ''}`;
	const byName = new Map<string, string>();
	const counts = new Map<string, Map<string, number>>();
	for (const item of itemById.values()) {
		if (!item.icon) continue;
		if (!byName.has(item.name)) byName.set(item.name, item.icon);
		const tally = counts.get(kindOf(item)) ?? counts.set(kindOf(item), new Map()).get(kindOf(item))!;
		tally.set(item.icon, (tally.get(item.icon) ?? 0) + 1);
	}
	const commonest = new Map([...counts].map(([kind, tally]) => [kind, [...tally].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0][0]]));
	for (const item of itemById.values()) {
		if (!item.icon) item.icon = byName.get(item.name) ?? commonest.get(kindOf(item));
	}
}

/**
 * Marks every dungeon drop with the dungeon, or the wing of it, that it belongs to. Bosses
 * a wing list does not name, and trash, stay under the dungeon's plain name.
 */
function tagDungeons(entries: { sources?: Item['sources'] }[], zoneById: Map<number, Zone>, npcById: Map<number, Npc>) {
	for (const entry of entries) {
		for (const source of entry.sources ?? []) {
			// A raid is tagged like a dungeon, so the farm list and the group see its bosses the same way; the filter tells them apart by `zoneKind`.
			if (source.kind !== 'drop' || (source.zoneKind !== 'dungeon' && source.zoneKind !== 'raid') || !source.zoneId) continue;
			const zone = zoneById.get(source.zoneId);
			if (!zone) continue;
			const boss = ((source.npcId ? npcById.get(source.npcId)?.name : undefined) ?? source.otherName ?? '').trim();
			const wings = WINGS[zone.name];
			const wing = wings && typeof wings !== 'string' ? Object.keys(wings).find(name => wings[name].includes(boss)) : undefined;
			source.dungeonKey = `${zone.id}:${wing ?? ''}`;
			const hasWings = Boolean(wings && typeof wings !== 'string');
			source.dungeonName = wing ? `${zone.name}: ${wing}` : hasWings ? `${zone.name}: trash and other` : zone.name;
		}
	}
}

const EMPTY_SIM_VALUES = { items: {}, enchants: {}, sets: {}, measured: { items: [], enchants: [], sets: [] } } as unknown as RawSimValues;

interface RawSimValues {
	items: Record<string, { ep: number }>;
	enchants: Record<string, { ep: number }>;
	sets: Record<string, { byCount: Record<string, { ep: number }> }>;
	measured: { items: number[]; enchants: number[]; sets: number[] };
}

/** One file per build, written by scripts/build-sim-values.mjs: item effects, proc enchants and set bonuses in DPS. */
interface RawMeasured {
	items: Record<string, { dps: number }>;
	itemsInFight?: Record<string, Record<string, number>>;
	enchants: Record<string, { dps: number }>;
	enchantsOffHand?: Record<string, { dps: number }>;
	sets: Record<string, { byCount: Record<string, { dps: number }> }>;
	measured: { items: number[]; enchants: number[]; sets: number[] };
}

const MEASURED = import.meta.glob<{ default: RawMeasured }>('../data/simValues/*.json');

/** One file per weapon-using build, written by scripts/build-weapon-values.mjs. */
interface RawWeaponValues {
	reference: { mainHand?: number; offHand?: number; ranged?: number };
	emptyOffHand?: number;
	weapons: Record<string, { mainHand?: number; offHand?: number; ranged?: number; inFight?: Record<string, { mainHand?: number; offHand?: number; ranged?: number }> }>;
}
const WEAPONS = import.meta.glob<{ default: RawWeaponValues }>('../data/weaponValues/*.json');

async function withWeapons(values: SimValues, specId: string): Promise<SimValues> {
	const file = WEAPONS[`../data/weaponValues/${specId}.json`];
	if (!file) return values;
	const raw = (await file()).default;
	return {
		...values,
		weapons: {
			byItem: new Map(Object.entries(raw.weapons).map(([id, { mainHand, offHand, ranged }]) => [Number(id), { mainHand, offHand, ranged }])),
			inFight: new Map(Object.entries(raw.weapons).flatMap(([id, weapon]) => (weapon.inFight ? [[Number(id), weapon.inFight] as const] : []))),
			reference: raw.reference,
			emptyOffHand: raw.emptyOffHand,
		},
	};
}

function readMeasured(raw: RawMeasured): SimValues {
	const dpsMap = (record: Record<string, { dps: number }>) => new Map(Object.entries(record).map(([id, value]) => [Number(id), value.dps]));
	return {
		items: dpsMap(raw.items),
		itemsInFight: raw.itemsInFight ? new Map(Object.entries(raw.itemsInFight).map(([id, byTag]) => [Number(id), byTag])) : undefined,
		enchants: dpsMap(raw.enchants),
		enchantsOffHand: raw.enchantsOffHand ? dpsMap(raw.enchantsOffHand) : undefined,
		sets: new Map(Object.entries(raw.sets).map(([id, set]) => [Number(id), dpsMap(set.byCount)])),
		measuredItems: new Set(raw.measured.items),
		measuredEnchants: new Set(raw.measured.enchants),
		measuredSets: new Set(raw.measured.sets),
	};
}

interface RawSetValues {
	specs: Record<string, { sets: Record<string, { byCount: Record<string, number> }>; measured: number[] } | undefined>;
}

/**
 * Adds the set bonuses measured for this build (scripts/build-set-values.mjs, already in DPS).
 * Where the big measurement (simValues.json, Enhancement only) has a set too, that one stays.
 */
function withSetValues(values: SimValues, own: RawSetValues['specs'][string]): SimValues {
	if (!own) return values;
	for (const [id, set] of Object.entries(own.sets)) {
		if (!values.sets.has(Number(id))) values.sets.set(Number(id), new Map(Object.entries(set.byCount).map(([count, dps]) => [Number(count), dps])));
	}
	for (const id of own.measured) values.measuredSets.add(id);
	return values;
}

/** The measured values are stored in the spec's points; `factor` turns them into estimated DPS like the weights. */
function readSimValues(raw: RawSimValues, factor: number): SimValues {
	const epMap = (record: Record<string, { ep: number }>) => new Map(Object.entries(record).map(([id, value]) => [Number(id), value.ep * factor]));
	return {
		items: epMap(raw.items),
		enchants: epMap(raw.enchants),
		sets: new Map(Object.entries(raw.sets).map(([id, set]) => [Number(id), epMap(set.byCount)])),
		measuredItems: new Set(raw.measured.items),
		measuredEnchants: new Set(raw.measured.enchants),
		measuredSets: new Set(raw.measured.sets),
	};
}

/**
 * With an enemy kind, creature or terrain picked: an item whose effect is tied to it counts with what the
 * simulator measured in that fight, in place of its worth against a target of no kind.
 */
function inFight(data: GameData, fight: Fight | undefined): GameData {
	const measured = data.simValues.itemsInFight;
	const weaponsIn = data.simValues.weapons?.inFight;
	if ((!measured?.size && !weaponsIn?.size) || !fight) return data;
	const tags = [fight.mobType && `mobType:${fight.mobType}`, fight.family && `family:${fight.family}`, fight.area && `area:${fight.area}`].filter((tag): tag is string => Boolean(tag));
	const items = new Map(data.simValues.items);
	for (const [id, byTag] of measured ?? []) {
		const values = tags.filter(tag => tag in byTag).map(tag => byTag[tag]);
		if (!values.length) continue;
		const value = Math.max(...values);
		if (value) items.set(id, value);
		else items.delete(id);
	}
	// A weapon measured as a whole: per hand, its worth in this fight where that was measured.
	let weapons = data.simValues.weapons;
	if (weapons && weaponsIn?.size) {
		const byItem = new Map(weapons.byItem);
		for (const [id, byTag] of weaponsIn) {
			const hits = tags.filter(tag => tag in byTag).map(tag => byTag[tag]);
			if (!hits.length) continue;
			const best = (hand: 'mainHand' | 'offHand' | 'ranged') => {
				const values = hits.map(hit => hit[hand]).filter((value): value is number => value !== undefined);
				return values.length ? Math.max(...values) : undefined;
			};
			const plain = byItem.get(id) ?? {};
			byItem.set(id, { mainHand: best('mainHand') ?? plain.mainHand, offHand: best('offHand') ?? plain.offHand, ranged: best('ranged') ?? plain.ranged });
		}
		weapons = { ...weapons, byItem };
	}
	return { ...data, simValues: { ...data.simValues, items, weapons } };
}

/** The data as one character scores with it: its fight, and without the bonuses of the sets it switched off. */
export function dataFor(base: GameData, fight: Fight | undefined, ignoredSets: number[] | undefined, hiddenEnchants?: number[]): GameData {
	const data = hiddenEnchants?.length ? { ...inFight(base, fight), hiddenEnchants: new Set(hiddenEnchants) } : inFight(base, fight);
	if (!ignoredSets?.length) return { ...data, fight };
	const ignored = new Set(ignoredSets);
	return { ...data, fight, ignoredSets: ignored, simValues: { ...data.simValues, sets: new Map([...data.simValues.sets].filter(([setId]) => !ignored.has(setId))) } };
}
