// What cannot be had yet, which raids are open, and which items the simulator cannot be trusted on.
// Part of the scoring module: import from '../scoring', not from this file.
import notAvailable from '../../config/not-available.json';
import simIssues from '../../config/sim-issues.json';
import unknownProcs from '../../data/unknownProcs.json';
import zonesData from '../../data/zones.json';
import quests from '../../config/quests.json';
import type { Item } from '../types';

/** Every raid the data knows: the simulator's zones, and the planner's own for raids WoWSims has no zone for yet. */
export const RAID_ZONES: { id: number; name: string }[] = [...(zonesData as { id: number; name: string; kind: string }[]).filter(zone => zone.kind === 'raid'), ...(notAvailable.ownRaidZones as { id: number; name: string }[])];
export const RAID_QUESTS: Record<string, string> = quests.raidQuests;
const CLOSED_NPCS: Record<string, string> = notAvailable.npcs;
const CLOSED_ZONES: Record<string, string> = notAvailable.zones;
/** Factions that cannot be gained in the game yet: left out of every content choice, whatever was saved. */
export const CLOSED_REPUTATIONS: string[] = Object.keys(notAvailable.reputations);
/** Factions whose reputation is only gained inside one raid, with that raid's zone id: their rewards need the raid switched on. */
export const RAID_REPUTATIONS: Record<string, number> = Object.fromEntries(Object.entries(notAvailable.raidReputations as Record<string, number | string>).filter((entry): entry is [string, number] => typeof entry[1] === 'number'));
const CLOSED_TAGS: Record<string, string> = notAvailable.tags;
const CLOSED_ICON_WORDS = Object.entries(notAvailable.iconWords as Record<string, string>);
/** The raids that are open in the game, by zone id (src/config/not-available.json). The others stay "coming soon". */
export const OPEN_RAIDS: number[] = notAvailable.openRaids;
/** Artwork of raids that are open: such an icon no longer marks an item as out of reach. Pattern -> the raid's zone id. */
export const OPEN_RAID_ICONS: [RegExp, number][] = Object.entries(notAvailable.openRaidIcons as Record<string, string | number>)
	.filter((entry): entry is [string, number] => typeof entry[1] === 'number')
	.map(([pattern, zoneId]) => [new RegExp(pattern), zoneId]);
/** The raid an item's artwork belongs to, where that raid is open. */
export const openRaidOf = (icon: string | undefined): number | undefined => (icon ? OPEN_RAID_ICONS.find(([pattern]) => pattern.test(icon))?.[1] : undefined);
const RAID_PATTERN_TAGS = notAvailable.raidPatternTags as Record<string, string | number>;
/**
 * The raid an item's pattern comes from, for a crafted item: by its tag (the crafted class sets) or by the raid's
 * artwork as its icon. Such an item is made, not looted, but it counts only with that raid switched on.
 */
export function raidPatternOf(item: Item): number | undefined {
	const byTag = item.tag ? RAID_PATTERN_TAGS[item.tag] : undefined;
	if (typeof byTag === 'number') return byTag;
	return (item.sources ?? []).some(s => s.kind === 'crafted') ? openRaidOf(item.icon) : undefined;
}
const CLOSED_ITEMS: Record<string, string> = notAvailable.items;
/** Items whose effect has no known trigger rate in WoWSims (src/data/unknownProcs.json, from scripts/build-data.mjs). */
const UNKNOWN_PROCS: Record<string, string> = unknownProcs;
/** Items whose simulated value is known to be wrong (src/config/sim-issues.json, kept by hand). */
const WRONG_IN_SIM: Record<string, string> = simIssues.wrong;

/** True for an item whose simulated value cannot be trusted: no known trigger rate, or a known error in the simulator. */
export const simUnsure = (item: Item): boolean => Boolean(UNKNOWN_PROCS[item.id] || WRONG_IN_SIM[item.id]);

/** Why an item cannot be had in the game yet, or undefined when nothing is known against it. */
export function notYetAvailable(item: Item): string | undefined {
	if (CLOSED_ITEMS[item.id]) return CLOSED_ITEMS[item.id];
	if (WRONG_IN_SIM[item.id]) return `The simulator values this item wrongly: ${WRONG_IN_SIM[item.id]}`;
	if (UNKNOWN_PROCS[item.id]) return 'WoWSims does not know yet how often its effect triggers and counts it on every hit or cast, so the simulated value is far too high. It is kept out of the lists until WoWSims has the real rate';
	if (item.unreleased) return 'WoWSims does not list this item as released yet (later raids and events, old PvP ranks). If you can get it in the game, tell us';
	if (item.tag && CLOSED_TAGS[item.tag]) return CLOSED_TAGS[item.tag];
	const byIcon = item.icon && openRaidOf(item.icon) === undefined ? CLOSED_ICON_WORDS.find(([word]) => item.icon!.includes(word)) : undefined;
	if (byIcon) return byIcon[1];
	const sources = item.sources ?? [];
	if (sources.length === 0) return undefined;
	const closed = sources.map(source => (source.npcId ? CLOSED_NPCS[source.npcId] : undefined) ?? (source.kind === 'drop' && source.zoneId ? CLOSED_ZONES[source.zoneId] : undefined));
	return closed.every(Boolean) ? closed[0] : undefined;
}
