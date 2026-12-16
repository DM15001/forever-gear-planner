// The list of builds whose measured numbers are behind the simulator: src/data/measureQueue.json.
//
// A simulator update does not change every build. WoWSims keeps each class in its own folder, so a commit that
// only touches the mage needs new numbers for the mage builds alone, and a commit that only touches the
// interface needs none. This script works out which builds an update touches, keeps them in a queue per kind of
// measurement, starts the measurements for what is queued, and takes builds off the queue when they are measured.
//
//   node scripts/measure-queue.mjs add --repo <wowsims checkout> --from <commit> --to <commit>
//   node scripts/measure-queue.mjs add --specs "mage-fire mage-frost"     builds changed by a preset update
//   node scripts/measure-queue.mjs add --all                              everything, when in doubt
//   node scripts/measure-queue.mjs seq                                    the number of the last update queued
//   node scripts/measure-queue.mjs pending <effects|weights|weapons>      the builds waiting, space separated
//   node scripts/measure-queue.mjs done <kind> --seq <n> [--specs "..."]  measured: off the queue (all of the kind without --specs)
//   node scripts/measure-queue.mjs start [--self <kind>]                  start a run for every kind with builds waiting
//
// Every "add" raises a counter and stamps the builds with it. A measurement notes the counter when it starts and,
// when it ends, only takes off the builds stamped up to that number: a build queued again while it ran stays queued.
// "start" needs the gh command and GH_TOKEN; it leaves a kind alone while a run of that kind is going, except the
// one given with --self (a run that starts its own successor as its last step).
//
// The nightly full run measures everything whatever this list says, so a wrong guess here costs a day at most.
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';

const root = new URL('..', import.meta.url).pathname;
const FILE = root + 'src/data/measureQueue.json';
const KINDS = { effects: 'measure.yml', weights: 'weights.yml', weapons: 'weapons.yml' };
const CLASSES = ['druid', 'hunter', 'mage', 'paladin', 'priest', 'rogue', 'shaman', 'warlock', 'warrior'];

const specs = readdirSync(root + 'src/specs')
	.filter(name => name.endsWith('.json'))
	.map(name => JSON.parse(readFileSync(root + 'src/specs/' + name, 'utf8')));
/** Which builds a kind of measurement covers: the same rule as the "list" job of its workflow. */
const covers = {
	effects: () => true,
	weights: spec => spec.role !== 'healer',
	weapons: spec => spec.role !== 'healer' && ((spec.weights?.mainHandDps ?? 0) > 0 || (spec.weights?.rangedDps ?? 0) > 0),
};
const idsOf = kind => specs.filter(covers[kind]).map(spec => spec.id);

const load = () => (existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : { seq: 0, effects: {}, weights: {}, weapons: {} });
const save = queue => writeFileSync(FILE, JSON.stringify(queue, null, '\t') + '\n');

/**
 * What one changed file of WoWSims means for the measurements: 'none', 'all', or the name of a class.
 * Anything not known here counts as 'all': a wasted run is cheaper than a missed change.
 */
export function touches(path) {
	if (/(_test\.go|\.results|\.md|\.test\.tsx?)$/.test(path)) return 'none';
	const [top, second, third] = path.split('/');
	if (path === SPELL_FILE) return 'spells'; // read spell by spell (spellTouches below)
	if (path.startsWith('sim/siml/testdata/') || path === 'proto/ui.proto') return 'none'; // test set-ups; what the interface saves
	if (path === NAMES_FILE) return 'names'; // read class by class (namesTouches below)
	if (path === FOCUS_FILE) return 'focus'; // the focus bar: whoever switches one on (focusTouches below)
	if (path === APL_FILE) return 'apl'; // the rotation messages: read message by message (aplTouches below)
	// Prose of WoWSims' text format for presets: the guide for writing it, and the record of names that were given a new meaning.
	if (path === 'sim/siml/llm_head.txt' || path === 'sim/siml/gen/repinned.txt') return 'none';
	// The generator of the name table (sim/siml/gen) and the command that runs it (sim/siml/cmd, package main). Only that
	// command imports the generator, so neither is in lib.wasm; what they write, names.json, is judged by itself. Whether
	// the simulator imports the generator after all is checked on the commits themselves (simlToolImported below).
	if (/^sim\/siml\/(gen|cmd)\//.test(path)) return 'siml-tool';
	if (top === 'sim') {
		if (CLASSES.includes(second)) return second;
		// sim/web: the desktop web server (`go build ./sim/web`), a package main. Go cannot import a main package, so
		// none of it is in lib.wasm (built from sim/wasm), which is all the measurements run.
		if (second === 'web') return 'none';
		return 'all'; // core, common, siml, encounters, lib, wasm, register_all.go: shared by every class
	}
	if (top === 'ui') return second === 'specs' && CLASSES.includes(third) ? third : 'none'; // a class's presets; the rest is interface
	// The item database is read entry by entry (dbTouches below); its binary twin and the leftovers say nothing more.
	if (path === DB_FILE) return 'db';
	// The interface's tooltip texts: written by tools/database/gen_db, read by the interface (ui/sim/proto/tooltips.ts) and
	// tools/icons. No Go file under sim/ or assets/ reads or embeds them (the only embeds there are db.bin and
	// leftover_db.bin, checked 2026-12-15), so they are not in lib.wasm.
	if (path === 'assets/database/tooltips.json' || path === 'assets/database/tooltips_extra.json') return 'none';
	if (top === 'assets' && second === 'database') return /^(db\.bin|leftover_db\.(json|bin)|item_first_seen\.json)$/.test(third) ? 'db-twin' : 'all';
	// What the generated files are made from. Quests, loot tables and raw spell records only count through those files,
	// which are judged themselves; base stats and the like count as everybody.
	if (top === 'assets' && second === 'db_inputs') return /^(questie_db|questie_quests|atlasloot_db|spell_store_inputs)\.json$/.test(third) ? 'none' : 'all';
	if (top === 'assets') return 'none';
	// A class's own messages (talents, options): only api.proto and ui.proto import these files, and no shared simulator
	// code reads their fields, so a change there reaches that class's builds alone. Every other proto file is everybody.
	const classProto = top === 'proto' && /^(\w+)\.proto$/.exec(second ?? '');
	if (classProto && third === undefined && CLASSES.includes(classProto[1])) return classProto[1];
	if (top === 'proto' || path === 'go.mod' || path === 'go.sum') return 'all';
	// workers/: the Cloudflare Worker behind the site's Armory import, deployed on its own and not part of lib.wasm.
	// .storybook/: the setup of Storybook, the showcase of interface components (TypeScript, CSS, HTML; no Go).
	const harmless = ['docs', '.github', 'cmd', 'tools', 'schemas', '.vscode', '.devcontainer', 'workers', '.storybook'];
	const harmlessFiles = /^(skills-lock\.json|package(-lock)?\.json|makefile|Dockerfile|docker-compose\.yml|tsconfig\.json|buf\.yaml|LICENSE|gitconfig|pre-commit|upgrade\.sh|\.gitignore|\.gitattributes|\.editorconfig|\.prettierrc.*|[\w.-]+\.config\.m?[jt]s|vitest\.[\w.]+|test-locales\.mjs)$/;
	if (harmless.includes(top) || (second === undefined && harmlessFiles.test(top))) return 'none';
	// The API version number, copied by WoWSims' deploy workflow from sim/core/TestProtoVersioning.results for the
	// interface's settings migration; nothing under sim/ reads it (a raise comes with proto/ changes, judged themselves).
	if (path === '.deployedprotoversion') return 'none';
	return 'all';
}

/** The builds an update touches, from the list of changed files. A change of the item database alone counts as every build here. */
export function affected(paths) {
	const hit = new Set(paths.map(touches));
	if (['all', 'db', 'db-twin', 'spells', 'names', 'focus', 'siml-tool', 'apl'].some(kind => hit.has(kind))) return specs.map(spec => spec.id);
	return specs.filter(spec => hit.has(String(spec.className).toLowerCase())).map(spec => spec.id);
}

const DB_FILE = 'assets/database/db.json';
const SPELL_FILE = 'sim/core/spelldata/spells_auto_gen.go';
const NAMES_FILE = 'sim/siml/names.json';
const FOCUS_FILE = 'sim/core/focus.go';
const APL_FILE = 'proto/apl.proto';
const FOCUS_SWITCH = 'EnableFocusBar(';
const SIML_TOOL_IMPORT = '"github.com/wowsims/forever/sim/siml/';

/**
 * Whether code that goes into lib.wasm imports the name-table generator or its command. Takes the Go files that import
 * something under sim/siml/ (before and after the update) with what they import, and returns true when a file outside
 * the generator and the command, and not a test, imports sim/siml/gen or sim/siml/cmd.
 */
export function simlToolImported(importers) {
	return importers.some(({ path, imports }) => !/^sim\/siml\/(gen|cmd)\//.test(path) && !path.endsWith('_test.go') && /sim\/siml\/(gen|cmd)\b/.test(imports));
}
// The game's number for the class a spell belongs to.
const SPELL_FAMILY = { 3: 'mage', 4: 'warrior', 5: 'warlock', 6: 'priest', 7: 'druid', 8: 'rogue', 9: 'hunter', 10: 'paladin', 11: 'shaman' };

/**
 * Which classes a change of the generated spell data touches: the classes of the spells that differ, or 'all' when
 * one of them belongs to no class (item effects, enchants, racials) or the file changed outside the list of spells.
 * Two tables after the list are read entry by entry too, each entry keyed by a spell id. generatedCurves holds a
 * talent's values per rank and is read only for that spell (spelldata.Talent), so a changed entry counts for the class
 * of its spell. generatedHandTriggers names the spells a spell casts; a changed entry counts for the classes of the
 * spell and of every spell it names, and a change in an entry's comment alone counts for nobody. An entry whose spell
 * belongs to no class, a line of these tables in another shape, or any other change outside the list stays 'all'.
 */
export function spellTouches(beforeText, afterText) {
	const read = text => {
		const spells = new Map();
		let rest = '';
		let id = null;
		const tables = { generatedCurves: new Map(), generatedHandTriggers: new Map() };
		let table = null; // the keyed table being read, if any
		for (const line of text.split('\n')) {
			const head = /^\t\{ID: (\d+),/.exec(line);
			const opens = /^var (\w+) = map\[int32\]/.exec(line);
			const entry = table && /^\t(\d+):\s*(\{.*?\}),?\s*(\/\/.*)?$/.exec(line);
			if (head) {
				id = head[1];
				spells.set(id, { family: /ClassFlags: core\.ClassFlags\{Family: (\d+)/.exec(line)?.[1], text: line });
			} else if (id !== null && line.startsWith('\t\t')) spells.get(id).text += '\n' + line;
			else if (entry && !tables[table].has(entry[1])) {
				id = null;
				tables[table].set(entry[1], entry[2].replace(/\s+/g, '')); // the comment is left out
			} else {
				id = null;
				if (opens && opens[1] in tables) table = opens[1];
				else if (line === '}') table = null;
				rest += line + '\n';
			}
		}
		return { spells, rest, tables };
	};
	const [before, after] = [read(beforeText), read(afterText)];
	if (before.rest !== after.rest) return 'all';
	const classes = new Set();
	const family = key => SPELL_FAMILY[(after.spells.get(key) ?? before.spells.get(key))?.family];
	const sameFamily = key => before.spells.get(key)?.family === after.spells.get(key)?.family;
	for (const name of Object.keys(before.tables)) {
		const [was, is] = [before.tables[name], after.tables[name]];
		for (const key of new Set([...was.keys(), ...is.keys()])) {
			if (was.get(key) === is.get(key)) continue;
			const named = name === 'generatedHandTriggers' ? [was.get(key), is.get(key)].flatMap(v => (v ?? '').match(/\d+/g) ?? []) : [];
			for (const spell of [key, ...named]) {
				if (!family(spell) || !sameFamily(spell)) return 'all';
				classes.add(family(spell));
			}
		}
	}
	for (const id of new Set([...before.spells.keys(), ...after.spells.keys()])) {
		const [a, b] = [before.spells.get(id), after.spells.get(id)];
		if (a?.text === b?.text) continue;
		for (const spell of [a, b]) {
			if (!spell) continue;
			const name = SPELL_FAMILY[spell.family];
			if (!name) return 'all';
			classes.add(name);
		}
	}
	return [...classes];
}
/**
 * Which classes a change of WoWSims' name table touches. The table gives every spell and aura the name it has in
 * WoWSims' text format for presets; it is only read when such a text is turned into settings, never while a fight
 * is simulated. Still, a new or changed name comes with a change to the class it belongs to, so that class's builds
 * are measured again: under "classes" the class is the folder, under "shared" each entry lists the specs that use
 * it ("retribution_paladin", "mage"). Returns the classes, or 'all' when the table changed anywhere else (items,
 * enchants, suffixes) or an entry does not say whose it is.
 */
export function namesTouches(beforeText, afterText) {
	const [before, after] = [JSON.parse(beforeText), JSON.parse(afterText)];
	const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
	const classes = new Set();
	for (const part of new Set([...Object.keys(before), ...Object.keys(after)])) {
		if (same(before[part], after[part])) continue;
		const [was, is] = [before[part] ?? {}, after[part] ?? {}];
		if (part === 'classes') {
			for (const name of new Set([...Object.keys(was), ...Object.keys(is)])) {
				if (same(was[name], is[name])) continue;
				if (!CLASSES.includes(name)) return 'all';
				classes.add(name);
			}
		} else if (part === 'shared') {
			for (const kind of new Set([...Object.keys(was), ...Object.keys(is)])) {
				const [old, now] = [was[kind] ?? {}, is[kind] ?? {}];
				for (const name of new Set([...Object.keys(old), ...Object.keys(now)])) {
					if (same(old[name], now[name])) continue;
					for (const entry of [old[name], now[name]]) {
						if (entry === undefined) continue;
						const users = entry?.registeredBy;
						if (!Array.isArray(users) || !users.length) return 'all';
						for (const user of users) {
							const owner = CLASSES.find(name => user === name || String(user).endsWith('_' + name));
							if (!owner) return 'all';
							classes.add(owner);
						}
					}
				}
			}
		} else return 'all';
	}
	return [...classes];
}
/**
 * Which classes a change of the rotation messages (proto/apl.proto) touches. WoWSims adds a class's own rotation
 * values and actions there: a message named after the class (APLValueHunterWeaveWindow, APLActionWarlock...) and one
 * line in the list of values or actions ("APLValueHunterWeaveWindow hunter_weave_window = 150;"). The class's own
 * code turns that message into something the simulator does (sim/hunter/apl_values.go); shared code never names it,
 * and a build only meets it when its rotation uses it. So such a change counts for that class. Comments count for
 * nobody. Any other change (a shared message or enum, an option, an import, a line in another shape) returns 'all'.
 */
export function aplTouches(beforeText, afterText) {
	const Classes = Object.fromEntries(CLASSES.map(name => [name[0].toUpperCase() + name.slice(1), name]));
	const classOf = message => {
		const match = /^APL(?:Value|Action)([A-Z][a-z]+)/.exec(message);
		return match && Classes[match[1]] ? Classes[match[1]] : null;
	};
	const read = text => {
		const blocks = new Map();
		const rest = [];
		let name = null;
		let depth = 0;
		for (const raw of text.split('\n')) {
			// A comment that holds no quote mark; one that does stays part of the line, so it counts as a change.
			const line = raw.replace(/\s*\/\/[^"]*$/, '').trim();
			if (!line) continue;
			if (depth === 0) {
				const start = /^(?:message|enum)\s+(\w+)/.exec(line);
				if (start) {
					name = start[1];
					if (blocks.has(name)) return null; // two blocks of one name: cannot pair them
					blocks.set(name, []);
				}
			}
			if (name !== null) blocks.get(name).push(line);
			else rest.push(line);
			for (const char of line) {
				if (char === '{') depth++;
				else if (char === '}') depth--;
			}
			if (depth < 0) return null;
			if (depth === 0 && name !== null && line.includes('}')) name = null;
		}
		return depth === 0 && name === null ? { blocks, rest: rest.join('\n') } : null;
	};
	const [before, after] = [read(beforeText), read(afterText)];
	if (!before || !after || before.rest !== after.rest) return 'all';
	const classes = new Set();
	for (const name of new Set([...before.blocks.keys(), ...after.blocks.keys()])) {
		const [was, is] = [before.blocks.get(name) ?? [], after.blocks.get(name) ?? []];
		if (was.join('\n') === is.join('\n')) continue;
		const owner = classOf(name);
		if (owner) {
			classes.add(owner);
			continue;
		}
		// A shared message: only lines added or removed that each name a class's own message, under a field of that class.
		if (!before.blocks.has(name) || !after.blocks.has(name)) return 'all';
		const count = lines => lines.reduce((map, line) => map.set(line, (map.get(line) ?? 0) + 1), new Map());
		const [old, now] = [count(was), count(is)];
		for (const line of new Set([...was, ...is])) {
			if ((old.get(line) ?? 0) === (now.get(line) ?? 0)) continue;
			const field = /^(APL(?:Value|Action)\w+)\s+(\w+)\s*=\s*\d+\s*;$/.exec(line);
			const who = field && classOf(field[1]);
			if (!who || !field[2].startsWith(who + '_')) return 'all';
			classes.add(who);
		}
	}
	return [...classes];
}

/**
 * Which classes a change of the focus bar touches. Focus is the resource of hunter pets; the file holds the bar
 * and the cost of spells paid in focus, and does nothing for a unit that has no bar. Takes the files that switch a
 * bar on (the ones calling EnableFocusBar, before and after the update) and returns the classes whose folders they
 * are in, or 'all' when shared code switches one on.
 */
export function focusTouches(callerPaths) {
	const classes = new Set();
	for (const path of callerPaths) {
		const [top, second] = path.split('/');
		if (path === FOCUS_FILE || path.endsWith('_test.go')) continue;
		if (top !== 'sim' || !CLASSES.includes(second)) return 'all';
		classes.add(second);
	}
	return [...classes];
}

/**
 * Whether WoWSims' makefile builds lib.wasm the plain way: `GOOS=js GOARCH=wasm go build ... ./sim/wasm/` with no
 * build tags and no GOFLAGS anywhere in the file. Only then do the build tags inWasm below assumes hold.
 */
export function plainWasmBuild(makefileText) {
	if (/GOFLAGS/.test(makefileText)) return false;
	const lines = makefileText.split('\n').filter(line => /GOARCH=wasm\s+go\s+build/.test(line));
	return lines.length > 0 && lines.every(line => !/-tags/.test(line) && /\.\/sim\/wasm\/?/.test(line));
}

// Build tags as lib.wasm is built (see plainWasmBuild): js and wasm are on; with_db and benchapl are tags WoWSims
// passes only to its command-line tools and tests (--tags=with_db), never to the wasm build. Any other tag is unknown.
const WASM_TAGS = { js: true, wasm: true, gc: true, with_db: false, benchapl: false };

/**
 * Whether a Go file can be part of lib.wasm, read from its `//go:build` line: false only when that line is surely
 * false for a plain js/wasm build (`//go:build !(js && wasm)`, `//go:build with_db`). A file without the line, a tag
 * this script does not know or a line it cannot read counts as built in.
 */
export function inWasm(text) {
	const head = text.split(/^package\s/m)[0];
	const line = /^\/\/go:build\s+(.+)$/m.exec(head)?.[1]?.trim();
	if (!line) return true;
	const tokens = line.match(/&&|\|\||[!()]|[\w.]+/g) ?? [];
	if (tokens.join('').replace(/\s/g, '') !== line.replace(/\s/g, '')) return true;
	let at = 0;
	// Three values: true, false and null (unknown).
	const not = v => (v === null ? null : !v);
	const and = (a, b) => (a === false || b === false ? false : a === null || b === null ? null : true);
	const or = (a, b) => (a === true || b === true ? true : a === null || b === null ? null : false);
	const atom = () => {
		const t = tokens[at++];
		if (t === '!') return not(atom());
		if (t === '(') {
			const v = expr();
			if (tokens[at++] !== ')') throw new Error('unbalanced');
			return v;
		}
		if (t === undefined || !/^[\w.]+$/.test(t)) throw new Error('unexpected ' + t);
		if (/^go1\.\d+$/.test(t)) return true;
		return t in WASM_TAGS ? WASM_TAGS[t] : null;
	};
	const conj = () => {
		let v = atom();
		while (tokens[at] === '&&') (at++, (v = and(v, atom())));
		return v;
	};
	const expr = () => {
		let v = conj();
		while (tokens[at] === '||') (at++, (v = or(v, conj())));
		return v;
	};
	try {
		const v = expr();
		if (at !== tokens.length) return true;
		return v !== false;
	} catch {
		return true;
	}
}

/**
 * Whether lib.wasm carries the name table of the preset text format (sim/siml/names.json) built in. Takes the Go
 * files directly in sim/siml (only those can embed a file of that folder) with their text. WoWSims embeds the table in
 * names_embed.go behind the with_db tag, which the wasm build does not set: lib.wasm then holds no table and reads
 * one only when its caller hands it over (the simlNames function), which this planner never does; it sends the
 * simulator finished requests. A change of the table then moves no measured number. True when a file that can be in
 * lib.wasm embeds names.json, the whole folder or a pattern.
 */
export function namesEmbedded(files) {
	return files.some(({ path, text }) => {
		if (path.endsWith('_test.go') || !inWasm(text)) return false;
		return text.split('\n').some(line => {
			const embed = /^\/\/go:embed\s+(.+)$/.exec(line.trim());
			return embed && embed[1].split(/\s+/).some(p => p === 'names.json' || p === '.' || /[*?[\]"`]/.test(p) || p.startsWith('all:'));
		});
	});
}

/**
 * A Go file without its comments, and with every stretch of blank space outside of texts drawn together (to one
 * line break when it holds one, else to one space). Two versions of a file that come out the same here differ in
 * comments and layout only, so the simulator built from them is the same. Texts in quotes are kept letter by
 * letter. Comments that are orders to the compiler (//go:..., // +build, //export, //line) are kept as code, and
 * a file that brings in C code (where the comment above the import is the C code) is left as it is.
 */
export function goCode(text) {
	if (text.includes('"C"') || text.includes('/*line ')) return text;
	let out = '';
	let gap = ''; // blank space waiting to be written: '', ' ' or a line break
	const space = breaks => {
		if (breaks) gap = '\n';
		else if (!gap) gap = ' ';
	};
	const put = piece => {
		out += gap + piece;
		gap = '';
	};
	for (let i = 0; i < text.length; ) {
		const ch = text[i];
		if (ch === '/' && text[i + 1] === '/') {
			let end = text.indexOf('\n', i);
			if (end < 0) end = text.length;
			const line = text.slice(i, end);
			if (/^\/\/(go:|line |export |extern )|^\/\/ ?\+build/.test(line)) put(line);
			i = end;
		} else if (ch === '/' && text[i + 1] === '*') {
			let end = text.indexOf('*/', i + 2);
			end = end < 0 ? text.length : end + 2;
			space(text.slice(i, end).includes('\n'));
			i = end;
		} else if (ch === '`') {
			let end = text.indexOf('`', i + 1);
			end = end < 0 ? text.length : end + 1;
			put(text.slice(i, end));
			i = end;
		} else if (ch === '"' || ch === "'") {
			let end = i + 1;
			while (end < text.length && text[end] !== ch && text[end] !== '\n') end += text[end] === '\\' ? 2 : 1;
			put(text.slice(i, end + 1));
			i = end + 1;
		} else if (/\s/.test(ch)) {
			space(ch === '\n');
			i += 1;
		} else {
			put(ch);
			i += 1;
		}
	}
	return out;
}

// Parts of the database no measurement reads: names of places and creatures, pictures.
const DB_QUIET = new Set(['zones', 'npcs', 'factions', 'itemIcons', 'spellIcons']);
// The numbers WoWSims uses for kinds of items, as in scripts/build-data.mjs.
const ITEM_TYPES = [null, 'head', 'neck', 'shoulder', 'back', 'chest', 'wrist', 'hands', 'waist', 'legs', 'feet', 'finger', 'trinket', 'weapon', 'ranged'];
const ARMOR_TYPES = [null, 'cloth', 'leather', 'mail', 'plate'];
const WEAPON_TYPES = [null, 'axe', 'dagger', 'fist', 'mace', 'offHand', 'polearm', 'shield', 'staff', 'sword'];
const HAND_TYPES = [null, 'mainHand', 'oneHand', 'offHand', 'twoHand'];
const RANGED_TYPES = [null, 'bow', 'crossbow', 'gun', 'thrown', 'wand', 'idol', 'libram', 'totem', 'sigil'];
const ARMOR_SLOTS = new Set(['head', 'shoulder', 'chest', 'wrist', 'hands', 'waist', 'legs', 'feet']);

/** Can this build wear the item? The rule of src/lib/specs.ts on the raw database entry; anything unclear counts as yes. */
function usable(item, spec) {
	if (item.classAllowlist?.length && !item.classAllowlist.includes(spec.classId)) return false;
	const slot = ITEM_TYPES[item.type];
	if (ARMOR_SLOTS.has(slot)) return !item.armorType || spec.armorTypes.includes(ARMOR_TYPES[item.armorType]);
	if (slot === 'weapon') {
		const type = WEAPON_TYPES[item.weaponType] ?? '';
		const hand = HAND_TYPES[item.handType];
		if (hand === 'twoHand') return spec.weaponTypes.twoHand.includes(type);
		if (hand === 'offHand') return spec.weaponTypes.offHand.includes(type) || (spec.canDualWield && spec.weaponTypes.oneHand.includes(type));
		return spec.weaponTypes.oneHand.includes(type);
	}
	if (slot === 'ranged') return spec.rangedTypes.includes(RANGED_TYPES[item.rangedType] ?? '');
	return true;
}

/** What a build's own set-up uses: the ids in its WoWSims settings (scripts/builds). Null when there is no such file. */
function buildUse(spec) {
	const files = (spec.simBuilds ?? []).map(build => build.local).filter(Boolean);
	if (!files.length) return null;
	const use = { items: new Set(), enchants: new Set(), suffixes: new Set(), consumables: new Set() };
	const numbers = (value, into) => {
		if (typeof value === 'number') into.add(value);
		else if (value && typeof value === 'object') for (const inner of Object.values(value)) numbers(inner, into);
	};
	for (const file of files) {
		if (!existsSync(root + file)) return null;
		const player = JSON.parse(readFileSync(root + file, 'utf8')).player ?? {};
		for (const piece of [...(player.equipment?.items ?? []), ...(player.itemSwap?.items ?? [])]) {
			if (piece?.id) use.items.add(piece.id);
			if (piece?.enchant) use.enchants.add(piece.enchant);
			if (piece?.randomSuffix) use.suffixes.add(piece.randomSuffix);
		}
		numbers(player.consumables, use.consumables);
	}
	return use;
}

const RELEASED = 1; // an enchant's "phase": 1 is in the game, anything else is not (PHASE_RELEASED in build-data.mjs)
const HIT_RATING = 17; // its place in an entry's stats (STATS in build-data.mjs)

/**
 * Whether an enchant changed in nothing but its "phase" (and what is ignored anyway), in a way that moves no measured
 * number. The simulator never sees the phase (SimEnchant has no such field, build-data.mjs does not pass it on). It only
 * decides whether the enchant is in src/data/enchants.json, and the measurements read two things there: which enchants
 * with an effect to measure, and the hit rating of the enchants a build's set-up wears. So it is quiet for an enchant
 * without hit rating that either has no effect or left the list for good. Not quiet: an effect that came into the list
 * (it has to be measured), or one that left while another released entry has the same effect (that one is measured
 * instead, maybe on another slot). Items are not covered: their phase decides which pieces a set is measured with.
 */
function quietPhase(a, b, now) {
	const bare = entry => JSON.stringify(entry, (key, value) => (['phase', 'icon', 'sources', 'applySpellIds'].includes(key) ? undefined : value));
	if (bare(a) !== bare(b) || b.stats?.[HIT_RATING]) return false;
	const hasEffect = Boolean(b.enchantEffects?.length || b.procKind || b.pseudoStats?.some(Boolean)); // as in build-data.mjs
	return !hasEffect || (b.phase !== RELEASED && !now.some(entry => entry.effectId === b.effectId && entry.phase === RELEASED));
}

/**
 * Which builds a change of the item database touches, per kind of measurement. Takes the file's text before and
 * after. Stat weights only depend on what the build's own set-up wears and eats. Item effects also depend on every
 * item with an effect or a set that the build can wear, and on every enchant it can use; weapons on every weapon.
 * A change in a part not known here returns 'all'.
 */
export function dbTouches(beforeText, afterText, list = specs, useOf = buildUse) {
	const [before, after] = [JSON.parse(beforeText), JSON.parse(afterText)];
	const changed = { items: [], enchants: [], consumables: [], randomSuffixes: [] };
	const keyOf = entry => String(entry?.id ?? `${entry?.effectId}/${entry?.itemId}/${entry?.spellId}`);
	// Pictures and where an item comes from do not change what it is worth. Nor do an enchant's applySpellIds (the
	// spells that put it on an item): only the interface's import reads them to recognise an enchant; the simulator's
	// code under sim/ does not use them (checked 2026-11-29; a change there counts as every build anyway).
	const IGNORED = new Set(['icon', 'sources', 'applySpellIds']);
	const text = entry => JSON.stringify(entry, (key, value) => (IGNORED.has(key) ? undefined : value));
	for (const part of new Set([...Object.keys(before), ...Object.keys(after)])) {
		if (DB_QUIET.has(part)) continue;
		const [old, now] = [before[part], after[part]];
		if (JSON.stringify(old) === JSON.stringify(now)) continue;
		if (!changed[part] || !Array.isArray(old) || !Array.isArray(now)) return 'all';
		const was = new Map(old.map(entry => [keyOf(entry), entry]));
		const is = new Map(now.map(entry => [keyOf(entry), entry]));
		if (was.size !== old.length || is.size !== now.length) return 'all'; // two entries under one key: cannot pair them
		for (const key of new Set([...was.keys(), ...is.keys()])) {
			const [a, b] = [was.get(key), is.get(key)];
			if (a && b && (text(a) === text(b) || (part === 'enchants' && quietPhase(a, b, now)))) continue;
			changed[part].push(...[a, b].filter(Boolean));
		}
	}
	const result = { effects: [], weights: [], weapons: [] };
	const special = item => item.itemEffects?.length || item.pseudoStats?.some(Boolean) || item.setId;
	const isWeapon = item => ['weapon', 'ranged'].includes(ITEM_TYPES[item.type]);
	for (const spec of list) {
		const use = useOf(spec);
		const own =
			!use ||
			changed.items.some(item => use.items.has(item.id)) ||
			changed.enchants.some(enchant => use.enchants.has(enchant.effectId)) ||
			changed.consumables.some(entry => use.consumables.has(entry.id)) ||
			changed.randomSuffixes.some(suffix => use.suffixes.has(suffix.id));
		const enchant = changed.enchants.some(entry => !entry.classAllowlist?.length || entry.classAllowlist.includes(spec.classId));
		const wide = enchant || changed.randomSuffixes.length > 0;
		if (own) result.weights.push(spec.id);
		if (own || wide || changed.items.some(item => special(item) && usable(item, spec))) result.effects.push(spec.id);
		if (own || wide || changed.items.some(item => isWeapon(item) && usable(item, spec))) result.weapons.push(spec.id);
	}
	return result;
}

// Only when run as a script: the rules above are also imported by the tests.
const isMain = Boolean(process.argv[1]?.endsWith('measure-queue.mjs'));
const [command, ...args] = isMain ? process.argv.slice(2) : [];
const flag = name => {
	const at = args.indexOf(name);
	return at >= 0 ? (args[at + 1] ?? '') : undefined;
};
const kindArg = () => {
	const kind = args[0];
	if (!KINDS[kind]) throw new Error(`Unknown kind "${kind}": effects, weights or weapons.`);
	return kind;
};

if (command === 'add') {
	let ids;
	let why;
	let byKind; // set when the kinds of measurement differ in what they need
	if (args.includes('--all')) {
		ids = specs.map(spec => spec.id);
		why = 'asked for all';
	} else if (flag('--specs') !== undefined) {
		const known = new Set(specs.map(spec => spec.id));
		ids = flag('--specs').split(/\s+/).filter(id => known.has(id));
		why = 'named';
	} else {
		const [repo, from, to] = [flag('--repo'), flag('--from'), flag('--to')];
		try {
			if (!repo || !from || !to) throw new Error('--repo, --from and --to are needed');
			const every = execFileSync('git', ['-C', repo, 'diff', '--name-only', from, to], { encoding: 'utf8', maxBuffer: 64 << 20, stdio: ['ignore', 'pipe', 'ignore'] }).split('\n').filter(Boolean);
			let spellNote = '';
			const show = (commit, file) => execFileSync('git', ['-C', repo, 'show', `${commit}:${file}`], { encoding: 'utf8', maxBuffer: 256 << 20, stdio: ['ignore', 'pipe', 'ignore'] });
			// Go files that only changed in their comments or layout build the same simulator: left out.
			const sameCode = path => {
				if (!path.endsWith('.go') || ['none', 'spells'].includes(touches(path))) return false;
				try {
					return goCode(show(from, path)) === goCode(show(to, path));
				} catch {
					return false; // new or removed: a real change
				}
			};
			const quiet = every.filter(sameCode);
			// Go files whose build line keeps them out of lib.wasm, before and after the update (inWasm): left out, as
			// long as WoWSims builds lib.wasm without build tags at both commits.
			const plain = [from, to].every(commit => {
				try {
					return plainWasmBuild(show(commit, 'makefile'));
				} catch {
					return false;
				}
			});
			const absent = (commit, path) => execFileSync('git', ['-C', repo, 'ls-tree', '--name-only', commit, '--', path], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim() === '';
			const outside = path => {
				if (!plain || !path.endsWith('.go') || quiet.includes(path)) return false;
				const kind = touches(path);
				if (kind !== 'all' && !CLASSES.includes(kind)) return false;
				try {
					const texts = [from, to].filter(commit => !absent(commit, path)).map(commit => show(commit, path));
					return texts.length > 0 && texts.every(text => !inWasm(text));
				} catch {
					return false;
				}
			};
			const unbuilt = every.filter(outside);
			const paths = every.filter(path => !quiet.includes(path) && !unbuilt.includes(path));
			const kinds = [...new Set(paths.map(touches))].filter(kind => kind !== 'none');
			const rest = paths.filter(path => !['db', 'db-twin', 'spells', 'names', 'focus', 'siml-tool', 'apl'].includes(touches(path)));
			ids = affected(rest);
			if (kinds.includes('siml-tool') && ids.length < specs.length) {
				// Who imports the generator, before and after the update: if the simulator does, it counts as everybody.
				const importers = [from, to].flatMap(commit => {
					try {
						const found = execFileSync('git', ['-C', repo, 'grep', '-F', SIML_TOOL_IMPORT, commit, '--', 'sim'], { encoding: 'utf8', maxBuffer: 64 << 20, stdio: ['ignore', 'pipe', 'ignore'] });
						return found.split('\n').filter(Boolean).map(line => {
							const rest = line.slice(line.indexOf(':') + 1);
							return { path: rest.slice(0, rest.indexOf(':')), imports: rest.slice(rest.indexOf(':') + 1) };
						});
					} catch (error) {
						if (error.status === 1) return [];
						throw error;
					}
				});
				if (simlToolImported(importers)) ids = specs.map(spec => spec.id);
				spellNote = simlToolImported(importers) ? 'the simulator imports the name-table generator' : 'the name-table generator is not in the simulator';
			}
			if (kinds.includes('focus') && ids.length < specs.length) {
				// Who switches a focus bar on, before and after the update.
				const callers = [from, to].flatMap(commit => {
					try {
						const found = execFileSync('git', ['-C', repo, 'grep', '-l', '-F', FOCUS_SWITCH, commit, '--', 'sim'], { encoding: 'utf8', maxBuffer: 64 << 20, stdio: ['ignore', 'pipe', 'ignore'] });
						return found.split('\n').filter(Boolean).map(line => line.slice(line.indexOf(':') + 1));
					} catch (error) {
						if (error.status === 1) return []; // git grep found nothing
						throw error;
					}
				});
				const classes = focusTouches(callers);
				const more = classes === 'all' ? specs : specs.filter(spec => classes.includes(String(spec.className).toLowerCase()));
				ids = [...new Set([...ids, ...more.map(spec => spec.id)])];
				spellNote += `${spellNote ? '; ' : ''}${classes === 'all' ? 'shared code uses the focus bar' : `the focus bar is used by ${classes.join(', ') || 'nobody'}`}`;
			}
			if (kinds.includes('spells') && ids.length < specs.length) {
				const classes = spellTouches(show(from, SPELL_FILE), show(to, SPELL_FILE));
				const more = classes === 'all' ? specs : specs.filter(spec => classes.includes(String(spec.className).toLowerCase()));
				ids = [...new Set([...ids, ...more.map(spec => spec.id)])];
				spellNote += `${spellNote ? '; ' : ''}${classes === 'all' ? 'a spell of no class changed' : `spells changed for ${classes.join(', ') || 'nobody'}`}`;
			}
			if (kinds.includes('apl') && ids.length < specs.length) {
				const classes = aplTouches(show(from, APL_FILE), show(to, APL_FILE));
				const more = classes === 'all' ? specs : specs.filter(spec => classes.includes(String(spec.className).toLowerCase()));
				ids = [...new Set([...ids, ...more.map(spec => spec.id)])];
				spellNote += `${spellNote ? '; ' : ''}${classes === 'all' ? 'a shared rotation message changed' : `rotation messages changed for ${classes.join(', ') || 'nobody'}`}`;
			}
			// The name table counts for nobody when lib.wasm holds none, before and after the update (namesEmbedded).
			const namesBuiltIn = () =>
				!plain ||
				[from, to].some(commit => {
					try {
						const files = execFileSync('git', ['-C', repo, 'ls-tree', '--name-only', commit, 'sim/siml/'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
							.split('\n')
							.filter(path => path.endsWith('.go'));
						return namesEmbedded(files.map(path => ({ path, text: show(commit, path) })));
					} catch {
						return true;
					}
				});
			if (kinds.includes('names') && ids.length < specs.length && !namesBuiltIn()) {
				spellNote += `${spellNote ? '; ' : ''}the name table is not built into the simulator`;
			} else if (kinds.includes('names') && ids.length < specs.length) {
				const classes = namesTouches(show(from, NAMES_FILE), show(to, NAMES_FILE));
				const more = classes === 'all' ? specs : specs.filter(spec => classes.includes(String(spec.className).toLowerCase()));
				ids = [...new Set([...ids, ...more.map(spec => spec.id)])];
				spellNote += `${spellNote ? '; ' : ''}${classes === 'all' ? 'the name table changed in a part that names no class' : `names changed for ${classes.join(', ') || 'nobody'}`}`;
			}
			why = `${every.length} files changed; touching: ${kinds.length ? kinds.join(', ') : 'nothing that is measured'}`;
			if (quiet.length) why += `; ${quiet.length} Go ${quiet.length === 1 ? 'file' : 'files'} changed in comments only`;
			if (unbuilt.length) why += `; ${unbuilt.length} Go ${unbuilt.length === 1 ? 'file' : 'files'} not built into lib.wasm`;
			if (spellNote) why += `; ${spellNote}`;
			if (kinds.includes('db-twin') && !kinds.includes('db')) {
				// The binary database changed without the readable one: no way to tell what, so everything.
				ids = specs.map(spec => spec.id);
				why += '; the binary database changed alone';
			} else if (kinds.includes('db') && ids.length < specs.length) {
				const hit = dbTouches(show(from, DB_FILE), show(to, DB_FILE));
				if (hit === 'all') {
					ids = specs.map(spec => spec.id);
					why += '; the database changed in a part every build reads';
				} else {
					byKind = Object.fromEntries(Object.keys(KINDS).map(kind => [kind, [...new Set([...ids, ...hit[kind]])]]));
					why += `; database entries changed for ${new Set(Object.values(hit).flat()).size} builds`;
				}
			}
		} catch (error) {
			// No history to compare (a shallow checkout, an unknown commit): measure everything.
			ids = specs.map(spec => spec.id);
			why = `could not compare (${String(error.message).split('\n')[0]}), so everything`;
		}
	}
	byKind ??= Object.fromEntries(Object.keys(KINDS).map(kind => [kind, ids]));
	const queue = load();
	if (Object.values(byKind).some(list => list.length)) {
		queue.seq += 1;
		for (const kind of Object.keys(KINDS)) for (const id of idsOf(kind)) if (byKind[kind].includes(id)) queue[kind][id] = queue.seq;
	}
	save(queue);
	const said = list => (list.length === specs.length ? 'every build' : list.length ? list.join(' ') : 'nothing');
	const same = Object.values(byKind).every(list => list.length === ids.length);
	console.log(`${why}. Queued: ${same ? said(ids) : Object.entries(byKind).map(([kind, list]) => `${kind}: ${said(list)}`).join('; ')}.`);
} else if (command === 'seq') {
	console.log(load().seq);
} else if (command === 'pending') {
	console.log(Object.keys(load()[kindArg()]).sort().join(' '));
} else if (command === 'done') {
	const kind = kindArg();
	const seq = Number(flag('--seq'));
	if (!Number.isFinite(seq)) throw new Error('--seq <number> is needed: the counter from when the measurement started.');
	const named = flag('--specs')?.split(/\s+/).filter(Boolean);
	const ids = named?.length ? named : idsOf(kind);
	const queue = load();
	const cleared = ids.filter(id => queue[kind][id] !== undefined && queue[kind][id] <= seq);
	for (const id of cleared) delete queue[kind][id];
	save(queue);
	console.log(`${kind}: ${cleared.length} off the queue, ${Object.keys(queue[kind]).length} still waiting.`);
} else if (command === 'start') {
	const self = flag('--self');
	const queue = load();
	const repo = process.env.GITHUB_REPOSITORY;
	for (const [kind, workflow] of Object.entries(KINDS)) {
		const waiting = Object.keys(queue[kind]).sort();
		if (!waiting.length) {
			console.log(`${kind}: nothing waiting.`);
			continue;
		}
		if (kind !== self) {
			const busy = ['in_progress', 'queued', 'pending', 'requested', 'waiting']
				.map(status => Number(execFileSync('gh', ['api', `repos/${repo}/actions/workflows/${workflow}/runs?status=${status}&per_page=1`, '--jq', '.total_count'], { encoding: 'utf8' }).trim()))
				.reduce((sum, count) => sum + count, 0);
			if (busy) {
				console.log(`${kind}: a run is going; it starts the next one itself when it ends.`);
				continue;
			}
		}
		// Everything of the kind waiting: a plain full run, which also covers builds added since.
		const everything = waiting.length === idsOf(kind).length;
		execFileSync('gh', ['workflow', 'run', workflow, '--ref', 'main', ...(everything ? [] : ['-f', `specs=${waiting.join(' ')}`])], { stdio: 'inherit' });
		console.log(`${kind}: started for ${everything ? 'every build' : waiting.join(' ')}.`);
	}
} else if (isMain) {
	console.error('Usage: measure-queue.mjs add|seq|pending|done|start (see the top of the file).');
	process.exit(1);
}
