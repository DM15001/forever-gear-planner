// Which items the measurements leave out because they cannot be had in the game yet or have no
// trustworthy value. The rules are those of src/lib/scoring/availability.ts, read from the same
// file (src/config/not-available.json), so that what the planner offers is what gets measured.

/**
 * config: src/config/not-available.json. unknownProcs: src/data/unknownProcs.json.
 * Returns item -> true when the item is not measured.
 */
export function closedItems(config, unknownProcs = {}) {
	const closedIconWords = Object.keys(config.iconWords ?? {});
	// Artwork of a raid that is open no longer marks an item as out of reach.
	const openRaidIcons = Object.entries(config.openRaidIcons ?? {})
		.filter(([, zoneId]) => typeof zoneId === 'number')
		.map(([pattern]) => new RegExp(pattern));
	return item => {
		if (config.items?.[item.id] || unknownProcs[item.id]) return true;
		if (item.tag && config.tags?.[item.tag]) return true;
		if (item.icon && closedIconWords.some(word => item.icon.includes(word)) && !openRaidIcons.some(pattern => pattern.test(item.icon))) return true;
		const sources = item.sources ?? [];
		return sources.length > 0 && sources.every(source => config.npcs?.[source.npcId] || (source.kind === 'drop' && config.zones?.[source.zoneId]));
	};
}
