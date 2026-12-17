// Every key the planner uses in the browser's localStorage, in one place. What each one holds and how saved
// data is migrated is described in docs/architecture.md, "Storage".
//
// A key is a promise to every visitor's browser: renaming one loses what is saved under it. Add new keys here,
// with the `fgp.` prefix; change an existing one only together with a migration in src/lib/storage.ts.
export const STORAGE = {
	/** All saved characters and which one is active. */
	roster: 'forever-gear-planner.characters.v1',
	/** The single character of early versions: read once, moved into the roster, removed. */
	legacyCharacter: 'forever-gear-planner.character.v1',
	/** The content choice of characters saved before each had its own. */
	legacyFilter: 'forever-gear-planner.content.v1',
	/** Which round of changed filter defaults was already applied (a number). */
	filterDefaults: 'forever-gear-planner.filter.defaults',
	/** Stat weights a visitor measured for their own character, per build, scenario and talents. */
	weights: (id: string) => `forever-gear-planner.weights.${id}.v2`,
	/** The newest news day already opened. */
	newsSeen: 'forever-gear-planner.news-seen',
	/** The groups on "Group up" and who is in them. */
	groups: 'fgp.groups',
	/** View choices of "Group up". */
	groupView: 'fgp.group',
	/** Which panels are open. */
	options: 'fgp.options2',
	/** Modern or Classic look. */
	theme: 'fgp.theme',
	/** Whether the Live/Dev switch is shown. */
	channelSwitch: 'fgp.channelSwitch',
	/** Whether the content panel is folded. */
	contentOpen: 'fgp.contentOpen',
	/** A tour that was switched off: the main one, or one by its id. */
	tour: (id: string) => (id === 'main' ? 'fgp.tour2' : `fgp.tour2.${id}`),
	/** An old setting, only ever removed. */
	legacyRefineDepth: 'fgp.refineDepth',
} as const;

/** True for a key that is the planner's own (the problem report collects these). */
export const isPlannerKey = (key: string): boolean => /^(fgp\.|forever-gear-planner\.)/.test(key);
