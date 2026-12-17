// The content choice: which sources count, and what a character can get.
// Part of the scoring module: import from '../scoring', not from this file.
import { tankArmorFits } from '../tank';
import notAvailable from '../../config/not-available.json';
import vendors from '../../config/vendors.json';
import { vendorCurrency, vendorReputation } from '../stats';
import type { Character, Faction, Item, ItemSource, SpecConfig } from '../types';
import { CLOSED_REPUTATIONS, OPEN_RAIDS, RAID_QUESTS, RAID_REPUTATIONS, RAID_ZONES, notYetAvailable, raidPatternOf, simUnsure } from './availability';
import { isTierPiece, tierSets } from './sets';

/** Which kinds of item sources the upgrade lists include. */
export interface SourceFilter {
	drop: boolean;
	quest: boolean;
	crafted: boolean;
	vendor: boolean; // plain vendors
	currency: boolean; // vendors that take a special currency
	rep: boolean; // reputation rewards and quartermasters
	pvp: boolean; // rank rewards and everything from battlegrounds: their reputations and quests
	/** With PvP on: the highest honor rank the character will reach (1 to 14). Rewards of a higher rank are left out; 0 = no rank rewards at all, battlegrounds only. */
	pvpMaxRank: number;
	unknown: boolean; // items the data has no source for
	/** The slots that may hold a piece of the class's Tier 0 or Tier 0.5 set (TIER_SLOTS). All = the planner takes what is best; none = no set piece at all. */
	tierSlots: string[];
	/** False = no piece of the Tier 0.5 set at all, for someone who will not do its questline. */
	tier05: boolean;
	/** Sets whose bonuses are left out of the scores, by set id: the planner will not aim for them. Their pieces stay as single items. */
	ignoredSets: number[];
	/** How many pieces of one dungeon set the plan must hold at least (0 = whatever is best), to reach a bonus the score does not value enough. */
	tierMinimum: number;
	/** Items that drop with a random suffix ("of Shadow Wrath"), counted with the suffix that suits the spec best. */
	randomSuffix: boolean;
	/** Items from content that is in the data but not open in the game yet (src/config/not-available.json). */
	notYetAvailable: boolean;
	/** Items whose effect the simulator cannot value yet (no known trigger rate, or a known error). Their number is far too high, so they are off unless asked for. */
	unknownProcs: boolean;
	/** Raids whose loot counts, by zone id. Raid loot is off unless its raid is listed here: most plans are made for the way into the raids. */
	raids: number[];
	/** The rare chase pieces of the open raids (item level 75, a few percent drop chance). False = plan without them. */
	rareRaidDrops: boolean;
	/** Items the user has hidden by hand, by id. */
	hiddenItems: number[];
	/** Enchants to leave out of the plan, by the id of the enchant's formula item: too dear, or simply not wanted. What is worn still counts. */
	hiddenEnchants: number[];
	ownCraftsOnly: boolean; // crafted items only from the character's own professions
	/** Dungeons and wings to skip, by `dungeonKey`. Dungeon drops are on unless listed here. */
	excludedDungeons: string[];
	/** Reputations to skip, by faction name. Only looked at while `rep` is on. */
	excludedReputations: string[];
}

export const DEFAULT_FILTER: SourceFilter = {
	drop: true,
	quest: true,
	crafted: true,
	vendor: true,
	currency: true,
	rep: true,
	pvp: false,
	pvpMaxRank: 14,
	// Off for a new character: an item nobody knows the source of cannot be planned for. One switch turns them on.
	unknown: false,
	tierSlots: ['head', 'shoulder', 'chest', 'wrist', 'hands', 'waist', 'legs', 'feet'],
	tier05: true,
	ignoredSets: [],
	tierMinimum: 0,
	randomSuffix: true,
	notYetAvailable: false,
	unknownProcs: false,
	raids: [],
	rareRaidDrops: true,
	hiddenItems: [],
	hiddenEnchants: [],
	ownCraftsOnly: false,
	excludedDungeons: [],
	// Off unless asked for: the grind is long and few play it.
	excludedReputations: [...CLOSED_REPUTATIONS],
};

export type SourceKindKey = Exclude<keyof SourceFilter, 'tierSlots' | 'tier05' | 'ignoredSets' | 'tierMinimum' | 'randomSuffix' | 'notYetAvailable' | 'unknownProcs' | 'rareRaidDrops' | 'hiddenItems' | 'ownCraftsOnly' | 'excludedDungeons' | 'excludedReputations'>;

/** The reputation a source needs, if any: a reputation reward or a quartermaster's goods. */
export const reputationOf = (source: ItemSource): string | undefined => (source.kind === 'rep' ? source.repFaction : vendorReputation(source));

const BATTLEGROUND_REPUTATIONS: string[] = vendors.battlegroundReputations;
const BATTLEGROUND_QUESTS: Record<string, string> = vendors.battlegroundQuests;

/** The battleground reputation a source belongs to: a quartermaster, a reputation reward or a quest done inside the battleground. */
export function battlegroundOf(source: ItemSource): string | undefined {
	if (source.kind === 'quest' && source.questId !== undefined) return BATTLEGROUND_QUESTS[String(source.questId)];
	const reputation = reputationOf(source);
	return reputation && BATTLEGROUND_REPUTATIONS.includes(reputation) ? reputation : undefined;
}

/** The filter switch a source falls under. `drop` stands for world drops; dungeons are switched one by one. */
export const filterKey = (source: ItemSource): SourceKindKey => {
	if (reputationOf(source)) return 'rep';
	if (source.kind === 'vendor' && vendorCurrency(source)) return 'currency';
	return source.kind;
};

/** The honor ranks, by the title a reward carries in its name: Alliance and Horde. */
export const PVP_RANKS: [rank: number, alliance: string, horde: string][] = [
	[14, 'Grand Marshal', 'High Warlord'],
	[13, 'Field Marshal', 'Warlord'],
	[12, 'Marshal', 'General'],
	[11, 'Commander', 'Lieutenant General'],
	[10, 'Lieutenant Commander', 'Champion'],
	[9, 'Knight-Champion', 'Centurion'],
	[8, 'Knight-Captain', 'Legionnaire'],
	[7, 'Knight-Lieutenant', 'Blood Guard'],
	[6, 'Knight', 'Stone Guard'],
	[5, 'Sergeant Major', 'First Sergeant'],
	[4, 'Master Sergeant', 'Senior Sergeant'],
	[3, 'Sergeant', 'Sergeant'],
	[2, 'Corporal', 'Grunt'],
	[1, 'Private', 'Scout'],
];
const RANK_BY_TITLE = new Map(PVP_RANKS.flatMap(([rank, alliance, horde]) => [[alliance, rank] as const, [horde, rank] as const]));

/**
 * The honor rank a PvP reward needs, read from its name ("Warlord's Silk Cowl", "Premier Centurion's Mail Boots");
 * 0 for a reward that needs none (battleground reputations, insignias) or whose name carries no title.
 */
export function pvpRankOf(item: Item): number {
	if (!(item.sources ?? []).some(s => s.kind === 'pvp')) return 0;
	const title = /^(?:Premier )?([A-Z][A-Za-z-]+(?: [A-Z][a-z]+)?)'s /.exec(item.name)?.[1];
	// "Scout's" and "Private's" also name plain battleground rewards; ranks 1 and 2 have no gear of their own.
	const rank = title ? (RANK_BY_TITLE.get(title) ?? 0) : 0;
	return rank >= 3 ? rank : 0;
}

/** A quest reward that needs a raid kill; treated like a raid drop. */
const isRaidQuest = (source: ItemSource) => source.kind === 'quest' && source.questId !== undefined && String(source.questId) in RAID_QUESTS;
/** The raid a source belongs to, by zone id: a drop there, or a quest that needs a kill there (src/config/quests.json names the raid first). */
export function raidOf(source: ItemSource): number | undefined {
	if (source.zoneKind === 'raid') return source.zoneId;
	if (!isRaidQuest(source)) return undefined;
	const named = RAID_QUESTS[String(source.questId)];
	return RAID_ZONES.find(zone => named.startsWith(zone.name))?.id ?? -1;
}

const RARE_RAID_DROPS = notAvailable.rareRaidDrops as { minItemLevel: number; raids: number[] };
/** A rare chase piece of the open raids: an item level 75 epic that drops there. Each boss has one, at a few percent. */
export const isRareRaidDrop = (item: Item): boolean =>
	(item.ilvl ?? 0) >= RARE_RAID_DROPS.minItemLevel && (item.sources ?? []).some(source => source.zoneKind === 'raid' && RARE_RAID_DROPS.raids.includes(source.zoneId ?? -1));

/**
 * Sources this character can actually use, given faction and the filter. Raid drops and raid
 * quest rewards count only for the raids the filter names. Pass `professions` to apply the "own crafts only" switch.
 */
export function usableSources(item: Item, faction: Faction | undefined, filter: SourceFilter, professions?: string[]): ItemSource[] {
	// What a PvP rank or a battleground pays for is PvP, and so is the vendor who hands it over.
	const pvpItem = (item.sources ?? []).some(s => s.kind === 'pvp' || battlegroundOf(s));
	// A reward of a rank above the one the character will reach is out of reach, whoever sells it.
	if (filter.pvp && pvpRankOf(item) > (filter.pvpMaxRank ?? 14)) return [];
	// A battleground's quartermaster sells it: with that battleground switched off the item is out, also by its plain "PvP" entry.
	const grounds = (item.sources ?? []).map(battlegroundOf).filter((name): name is string => name !== undefined);
	if (grounds.length > 0 && grounds.every(name => filter.excludedReputations.includes(name))) return [];
	// The rare chase pieces of the raids, for a plan that does not count on luck.
	if (filter.rareRaidDrops === false && isRareRaidDrop(item)) return [];
	// Made from a pattern that drops in a raid: out with that raid switched off, whoever makes it.
	const patternRaid = raidPatternOf(item);
	if (patternRaid !== undefined && !filter.raids.includes(patternRaid)) return [];
	// A crafted item that is also listed as a drop: the drop is where its pattern comes from, not the item. Making it is the only way to it.
	const made = (item.sources ?? []).some(s => s.kind === 'crafted');
	return (item.sources ?? []).filter(s => {
		if (made && s.kind === 'drop') return false;
		// Raid loot counts only for the raids switched on in Content Selection; nothing else decides about it.
		const raid = raidOf(s);
		if (raid !== undefined) return filter.raids.includes(raid) && !(s.faction && faction && s.faction !== faction);
		if (pvpItem && s.kind === 'vendor' && !filter.pvp) return false;
		if (s.dungeonKey) {
			if (filter.excludedDungeons.includes(s.dungeonKey)) return false;
		}
		// Everything earned in a battleground is PvP, whether a rank, a reputation or a quest pays for it: the PvP switch alone decides.
		const battleground = battlegroundOf(s);
		if (battleground) {
			if (!filter.pvp) return false;
		} else if (!s.dungeonKey && !filter[filterKey(s)]) return false;
		const reputation = reputationOf(s) ?? battleground;
		if (reputation && filter.excludedReputations.includes(reputation)) return false;
		// Reputation that is only gained inside a raid: nothing to buy without that raid.
		if (reputation && RAID_REPUTATIONS[reputation] !== undefined && !filter.raids.includes(RAID_REPUTATIONS[reputation])) return false;
		if (s.faction && faction && s.faction !== faction) return false;
		if (s.kind === 'crafted' && s.profession && filter.ownCraftsOnly && professions && !professions.includes(s.profession)) return false;
		return true;
	});
}

/** A filter that lets every source kind through. */
export const EVERYTHING: SourceFilter = { ...DEFAULT_FILTER, pvp: true, randomSuffix: true, excludedReputations: [], raids: [...OPEN_RAIDS] };

/** Can this character get and use the item at all, given faction, professions and the filter? */
export function isObtainable(item: Item, character: Character, faction: Faction | undefined, filter: SourceFilter, spec: SpecConfig): boolean {
	// A tank's armor rule: a Protection Warrior plans plate only, unless the character lifted it.
	if (!tankArmorFits(item, spec, character)) return false;
	// Stats the build has no use for at all: a caster's ring is not planned for a Warrior for the strength on it.
	if (spec.unwantedStats?.some(stat => (item.stats?.[stat] ?? 0) > 0)) return false;
	if (isTierPiece(item, spec) && !filter.tierSlots.includes(item.slot)) return false;
	if (!filter.tier05 && item.setId !== undefined && item.setId === tierSets(spec)?.tier05) return false;
	if (!filter.randomSuffix && item.randomSuffixOptions?.length) return false;
	// What the simulator cannot value has a switch of its own; everything else that is closed goes by "not in the game yet".
	if (simUnsure(item)) {
		if (!filter.unknownProcs) return false;
	} else if (!filter.notYetAvailable && notYetAvailable(item)) return false;
	if (filter.hiddenItems.includes(item.id)) return false;
	if (item.faction && faction && item.faction !== faction) return false;
	if (item.requiredProfession && !character.professions.includes(item.requiredProfession)) return false;
	if (!item.sources?.length) return filter.unknown;
	return usableSources(item, faction, filter, character.professions).length > 0;
}
