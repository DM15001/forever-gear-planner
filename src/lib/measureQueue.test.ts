import { describe, expect, it } from 'vitest';
// @ts-expect-error a plain script without types
import { affected, aplTouches, dbTouches, focusTouches, goCode, inWasm, namesEmbedded, namesTouches, plainWasmBuild, simlToolImported, spellTouches, touches } from '../../scripts/measure-queue.mjs';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

describe('which builds a WoWSims update touches', () => {
	it('reads the rotation messages message by message, and counts them as everybody on the file list alone', () => {
		expect(touches('proto/apl.proto')).toBe('apl');
		expect(affected(['proto/apl.proto']).length).toBe(affected(['sim/core/spell.go']).length);
		const base = [
			'syntax = "proto3";',
			'package proto;',
			'option go_package = "./proto";',
			'import "warlock.proto";',
			'message APLValue {',
			'    oneof value {',
			'\t\tAPLValueConst const = 1;',
			'\t\tAPLValueHunterActiveHawks hunter_active_hawks = 148;',
			'    }',
			'}',
			'// The hunter\'s hawks up on the target now, from none to two.',
			'message APLValueHunterActiveHawks {}',
			'message APLValueWarlockTimeToHalfTick {',
			'\tenum WrackDot {',
			'\t\tCorruption = 0;',
			'\t}',
			'\tWrackDot dot = 2;',
			'}',
			'enum APLValueType {',
			'\tValueTypeUnknown = 0;',
			'}',
			'message APLValueConst { string val = 1; }',
		];
		const text = (lines: string[]) => lines.join('\n');
		const insert = (at: number, ...lines: string[]) => text([...base.slice(0, at), ...lines, ...base.slice(at)]);
		// The real update of 2026-12-15 (wowsims/forever f4f2be059): a new hunter value and its line in the list.
		const weave = insert(8, '\t\tAPLValueHunterWeaveWindow hunter_weave_window = 150;') + '\n// True when the hunter takes the weave window.\nmessage APLValueHunterWeaveWindow {}';
		expect(aplTouches(text(base), weave)).toEqual(['hunter']);
		// A class's own message changed, or removed with its line.
		expect(aplTouches(text(base), text(base).replace('Corruption = 0;', 'Corruption = 0;\n\t\tSiphonLife = 1;'))).toEqual(['warlock']);
		expect(aplTouches(text(base), text(base.filter(line => !/HunterActiveHawks/.test(line))))).toEqual(['hunter']);
		// Comments alone count for nobody.
		expect(aplTouches(text(base), insert(5, '// Every value the rotation can read.'))).toEqual([]);
		expect(aplTouches(text(base), text(base).replace('= 148;', '= 148; // two at most'))).toEqual([]);
		// A class's own line in the list renumbered: still that class's alone.
		expect(aplTouches(text(base), text(base).replace('= 148;', '= 152;'))).toEqual(['hunter']);
		// Everything else is everybody: a shared message, the shared enum, a line in the list of another shape or under
		// a field name of another class, a new shared message, an import or option, a comment holding a quote mark.
		expect(aplTouches(text(base), text(base).replace('string val = 1;', 'string val = 1; bool exact = 2;'))).toBe('all');
		expect(aplTouches(text(base), text(base).replace('ValueTypeUnknown = 0;', 'ValueTypeUnknown = 0;\n\tValueTypeBool = 1;'))).toBe('all');
		expect(aplTouches(text(base), insert(8, '\t\tAPLValueConst other_const = 151;'))).toBe('all');
		expect(aplTouches(text(base), insert(8, '\t\tAPLValueHunterWeaveWindow mage_weave_window = 150;'))).toBe('all');
		expect(aplTouches(text(base), text(base) + '\nmessage APLValueTimeToFoo {}')).toBe('all');
		expect(aplTouches(text(base), insert(4, 'import "hunter.proto";'))).toBe('all');
		expect(aplTouches(text(base), text(base).replace('"./proto";', '"./proto"; // "x"'))).toBe('all');
		expect(aplTouches(text(base), text(base).replace('message APLValueConst { string val = 1; }', 'message APLValueConst { string val = 1;'))).toBe('all');
	});
	it('reads a class from its folder, in the simulator and in the presets', () => {
		expect(touches('sim/mage/fireball.go')).toBe('mage');
		expect(touches('ui/specs/hunter/dps/presets.ts')).toBe('hunter');
	});
	it('counts shared code and the item data as everybody', () => {
		for (const path of ['sim/core/spell.go', 'sim/common/items.go', 'sim/siml/build.go', 'assets/db_inputs/RandPropPoints.json', 'proto/api.proto', 'sim/register_all.go']) expect(touches(path)).toBe('all');
	});
	it('ignores tests, documents and the interface', () => {
		for (const path of ['sim/mage/fire_test.go', 'sim/mage/TestFire.results', 'docs/rulings/x.md', 'ui/features/gear/picker.tsx', 'ui/sim/thing.ts', '.github/workflows/ci.yml', 'tools/database/main.go', 'package.json', 'vite.config.mts']) expect(touches(path)).toBe('none');
	});
	it('ignores the Armory import worker, which is deployed apart from the simulator', () => {
		for (const path of ['workers/armory/src/index.ts', 'workers/armory/package.json', 'workers/armory/wrangler.jsonc', 'workers/armory/src/test-fixtures/equipment.json']) expect(touches(path)).toBe('none');
		expect(affected(['workers/armory/src/character.ts'])).toEqual([]);
	});
	it('ignores the Storybook setup, the showcase of interface components', () => {
		for (const path of ['.storybook/main.ts', '.storybook/preview.tsx', '.storybook/vite.config.ts', '.storybook/storybook.css', '.storybook/preview-head.html']) expect(touches(path)).toBe('none');
		expect(affected(['.storybook/main.ts', '.storybook/preview.tsx'])).toEqual([]);
		expect(affected(['.storybook/main.ts', 'sim/mage/fire.go'])).toEqual(affected(['sim/mage/fire.go']));
	});
	it('gives a class proto file to its class alone, and keeps the shared proto files as everybody', () => {
		expect(touches('proto/priest.proto')).toBe('priest');
		expect(touches('proto/warrior.proto')).toBe('warrior');
		for (const path of ['proto/common.proto', 'proto/api.proto', 'proto/buffs.proto', 'proto/spell.proto', 'proto/db.proto', 'proto/test.proto']) expect(touches(path)).toBe('all');
		const priest = affected(['proto/priest.proto', 'sim/priest/healer/healer.go', 'ui/specs/priest/healer/spec.ts']);
		expect(priest.length).toBeGreaterThan(0);
		expect(priest.every((id: string) => id.startsWith('priest'))).toBe(true);
	});
	it('ignores the desktop web server and the deployed API version number, which are not in lib.wasm', () => {
		for (const path of ['sim/web/main.go', 'sim/web/bulk.go', 'sim/web/async_progress.go', 'sim/web/dist.go.tmpl', '.deployedprotoversion']) expect(touches(path)).toBe('none');
		expect(affected(['sim/web/main.go', 'sim/web/bulk.go', '.deployedprotoversion'])).toEqual([]);
		// The simulator code next to it stays shared.
		for (const path of ['sim/wasm/main.go', 'sim/core/bulk/batch.go', 'sim/webhook.go', 'sim/core/api.go']) expect(touches(path)).toBe('all');
	});
	it('leaves out the name-table generator and its command unless the simulator imports them', () => {
		for (const path of ['sim/siml/gen/generate.go', 'sim/siml/gen/naming.go', 'sim/siml/cmd/simlnames/main.go']) expect(touches(path)).toBe('siml-tool');
		// Without the commits to look at, it counts as everybody.
		expect(affected(['sim/siml/gen/naming.go']).length).toBeGreaterThan(30);
		// Only the command imports the generator: not in lib.wasm.
		expect(simlToolImported([{ path: 'sim/siml/cmd/simlnames/main.go', imports: '\t"github.com/wowsims/forever/sim/siml/gen"' }])).toBe(false);
		expect(simlToolImported([{ path: 'sim/siml/gen/naming_test.go', imports: '\t"github.com/wowsims/forever/sim/siml/gen"' }])).toBe(false);
		expect(simlToolImported([{ path: 'sim/siml/build_test.go', imports: '\t"github.com/wowsims/forever/sim/siml/gen"' }])).toBe(false);
		// The simulator's own code importing it, or the rest of sim/siml (the format itself), stays everybody.
		expect(simlToolImported([{ path: 'sim/siml/build.go', imports: '\t"github.com/wowsims/forever/sim/siml/gen"' }])).toBe(true);
		expect(simlToolImported([{ path: 'sim/core/apl.go', imports: 'import "github.com/wowsims/forever/sim/siml/cmd/simlnames"' }])).toBe(true);
		expect(simlToolImported([{ path: 'sim/core/apl.go', imports: '\t"github.com/wowsims/forever/sim/siml"' }])).toBe(false);
		expect(touches('sim/siml/build.go')).toBe('all');
	});
	it('takes anything it does not know as everybody', () => {
		expect(touches('brand-new-folder/file.go')).toBe('all');
	});
	it('names the builds of the classes that were touched, and all of them for shared code', () => {
		const mage = affected(['sim/mage/fireball.go', 'ui/features/x.tsx']);
		expect(mage.length).toBeGreaterThan(0);
		expect(mage.every((id: string) => id.startsWith('mage'))).toBe(true);
		expect(affected(['docs/a.md'])).toEqual([]);
		expect(affected(['sim/core/spell.go']).length).toBeGreaterThan(30);
	});

	it('reads the name table of the preset text format class by class, and skips its prose', () => {
		expect(touches('sim/siml/names.json')).toBe('names');
		// On its own, without the contents, the table still counts as everybody.
		expect(affected(['sim/siml/names.json']).length).toBeGreaterThan(30);
		for (const path of ['sim/siml/llm_head.txt', 'sim/siml/gen/repinned.txt']) expect(touches(path)).toBe('none');
		// The code next to them is shared by every class.
		for (const path of ['sim/siml/names.go', 'sim/siml/forms.json']) expect(touches(path)).toBe('all');
		const table = (change: (t: any) => void = () => {}) => {
			const t = {
				classes: {
					paladin: { spell: { exorcism: { spellId: 10314, registeredBy: ['retribution_paladin'] } }, aura: {} },
					mage: { spell: { fireball: { spellId: 10151, registeredBy: ['mage'] } }, aura: {} },
				},
				shared: { aura: { flask: { spellId: 17628, registeredBy: ['mage', 'retribution_paladin', 'holy_paladin'] } }, spell: {} },
				enchants: { crusader: { effectId: 1900 } },
			} as any;
			change(t);
			return JSON.stringify(t);
		};
		expect(namesTouches(table(), table())).toEqual([]);
		expect(namesTouches(table(), table(t => (t.classes.paladin.spell.judgement = { spellId: 20271, registeredBy: ['retribution_paladin'] })))).toEqual(['paladin']);
		expect(namesTouches(table(), table(t => delete t.classes.mage.spell.fireball))).toEqual(['mage']);
		expect(namesTouches(table(), table(t => ((t.classes.mage.spell.fireball.spellId = 1), (t.classes.paladin.aura.x = { spellId: 2 })))).sort()).toEqual(['mage', 'paladin']);
		// A shared name belongs to the classes of the specs that use it.
		expect(namesTouches(table(), table(t => (t.shared.aura.judgement_increased_damage = { spellId: 1291086, registeredBy: ['holy_paladin', 'protection_paladin', 'retribution_paladin'] })))).toEqual(['paladin']);
		expect(namesTouches(table(), table(t => (t.shared.aura.flask.spellId = 1))).sort()).toEqual(['mage', 'paladin']);
		expect(namesTouches(table(), table(t => (t.shared.aura.flask.registeredBy = ['mage', 'dps_warrior']))).sort()).toEqual(['mage', 'paladin', 'warrior']);
		// A shared name that does not say whose it is: everybody.
		expect(namesTouches(table(), table(t => (t.shared.spell.thing = { spellId: 5, registeredBy: [] })))).toBe('all');
		expect(namesTouches(table(), table(t => (t.shared.spell.thing = { spellId: 5 })))).toBe('all');
		expect(namesTouches(table(), table(t => (t.shared.spell.thing = { spellId: 5, registeredBy: ['some_pet'] })))).toBe('all');
		// Outside the classes, or a class nobody knows: everybody.
		expect(namesTouches(table(), table(t => (t.enchants.crusader.effectId = 1)))).toBe('all');
		expect(namesTouches(table(), table(t => (t.items = {})))).toBe('all');
		expect(namesTouches(table(), table(t => (t.classes.monk = { spell: {} })))).toBe('all');
	});

	it('reads the item database entry by entry', () => {
		expect(touches('assets/database/db.json')).toBe('db');
		expect(touches('assets/database/db.bin')).toBe('db-twin');
		// The interface's tooltip texts are not in the simulator; the loader that embeds the database still is.
		expect(touches('assets/database/tooltips.json')).toBe('none');
		expect(touches('assets/database/tooltips_extra.json')).toBe('none');
		expect(touches('assets/database/tooltips_old.json')).toBe('all');
		expect(touches('assets/database/loader.go')).toBe('all');
		const shaman = { id: 'sham', classId: 7, armorTypes: ['cloth', 'leather', 'mail'], weaponTypes: { oneHand: ['axe'], twoHand: ['axe'], offHand: ['shield'] }, rangedTypes: ['totem'], canDualWield: false };
		const mage = { id: 'mage', classId: 8, armorTypes: ['cloth'], weaponTypes: { oneHand: ['dagger'], twoHand: ['staff'], offHand: ['offHand'] }, rangedTypes: ['wand'], canDualWield: false };
		const wears = { sham: [10], mage: [20] } as Record<string, number[]>;
		const eats = { sham: [500], mage: [600] } as Record<string, number[]>;
		const use = (spec: { id: string }) => ({ items: new Set(wears[spec.id]), enchants: new Set(), suffixes: new Set(), consumables: new Set(eats[spec.id]) });
		const db = (change: object = {}) =>
			JSON.stringify({
				items: [
					{ id: 10, type: 5, armorType: 3, stats: [1] },
					{ id: 20, type: 5, armorType: 1, stats: [1] },
					{ id: 30, type: 13, weaponType: 1, handType: 2, stats: [1] },
					{ id: 40, type: 5, armorType: 3, stats: [1], itemEffects: [{ buffId: 1 }] },
				],
				enchants: [{ effectId: 1, itemId: 2, spellId: 3, stats: [1] }],
				consumables: [{ id: 500, stats: [0] }, { id: 600, stats: [0] }],
				zones: [{ id: 1, name: 'A' }],
				...change,
			});
		const edit = (part: string, id: number, more: object) => {
			const whole = JSON.parse(db());
			whole[part] = whole[part].map((entry: { id?: number; effectId?: number }) => ((entry.id ?? entry.effectId) === id ? { ...entry, ...more } : entry));
			return JSON.stringify(whole);
		};
		const run = (after: string) => dbTouches(db(), after, [shaman, mage], use);
		// A place's name or an item's picture: nobody.
		expect(run(db({ zones: [{ id: 1, name: 'B' }] }))).toEqual({ effects: [], weights: [], weapons: [] });
		expect(run(edit('items', 10, { icon: 'x', sources: [1] }))).toEqual({ effects: [], weights: [], weapons: [] });
		// The spells that put an enchant on an item, which only the interface's import reads: nobody.
		expect(run(edit('enchants', 1, { applySpellIds: [3, 4] }))).toEqual({ effects: [], weights: [], weapons: [] });
		// Food the shaman's set-up eats: the shaman, in every measurement.
		expect(run(edit('consumables', 500, { stats: [10] }))).toEqual({ effects: ['sham'], weights: ['sham'], weapons: ['sham'] });
		// A piece the mage's set-up wears.
		expect(run(edit('items', 20, { stats: [2] }))).toEqual({ effects: ['mage'], weights: ['mage'], weapons: ['mage'] });
		// An axe nobody wears: only the weapon lists of those who can swing it.
		expect(run(edit('items', 30, { stats: [2] }))).toEqual({ effects: [], weights: [], weapons: ['sham'] });
		// A mail piece with an effect: the effects of those who can wear mail.
		expect(run(edit('items', 40, { stats: [2] }))).toEqual({ effects: ['sham'], weights: [], weapons: [] });
		// An enchant for everybody: effects and weapons of all, stat weights of none (nobody's set-up has it).
		expect(run(edit('enchants', 1, { stats: [2] }))).toEqual({ effects: ['sham', 'mage'], weights: [], weapons: ['sham', 'mage'] });
		// A part this script does not know.
		expect(run(db({ spellEffects: [{ id: 1 }] }))).toBe('all');
	});

	it('leaves out an enchant that only changed its phase, unless that changes what is measured', () => {
		const mage = { id: 'mage', classId: 8, armorTypes: ['cloth'], weaponTypes: { oneHand: ['dagger'], twoHand: ['staff'], offHand: ['offHand'] }, rangedTypes: ['wand'], canDualWield: false };
		const use = () => ({ items: new Set(), enchants: new Set([1]), suffixes: new Set(), consumables: new Set() });
		const stats = (index = 0, value = 0) => Array.from({ length: 40 }, (_, i) => (i === index ? value : 0));
		const effect = { enchantEffects: [{ buffId: 5 }] };
		const run = (before: object[], after: object[]) => dbTouches(JSON.stringify({ enchants: before }), JSON.stringify({ enchants: after }), [mage], use);
		const nobody = { effects: [], weights: [], weapons: [] };
		const all = { effects: ['mage'], weights: ['mage'], weapons: ['mage'] };
		const plain = { effectId: 1, itemId: 2, spellId: 3, stats: stats(11, 20), phase: 1 };
		// Plain stats, worn by the build: not measured, and the simulator does not read the phase.
		expect(run([plain], [{ ...plain, phase: 2, sources: [{}] }])).toEqual(nobody);
		expect(run([{ ...plain, phase: 2 }], [plain])).toEqual(nobody);
		// An effect that leaves the list is not measured any more; one that comes in has to be.
		expect(run([{ ...plain, ...effect }], [{ ...plain, ...effect, phase: 2 }])).toEqual(nobody);
		expect(run([{ ...plain, ...effect, phase: 2 }], [{ ...plain, ...effect }])).toEqual(all);
		for (const kind of [{ procKind: 1 }, { pseudoStats: [0, 3] }]) expect(run([{ ...plain, ...kind, phase: 2 }], [{ ...plain, ...kind }])).toEqual(all);
		// Another released entry with the same effect is measured in its place.
		const twin = { ...plain, ...effect, itemId: 9 };
		expect(run([{ ...plain, ...effect }, twin], [{ ...plain, ...effect, phase: 2 }, twin])).toEqual(all);
		// Hit rating counts towards the hit cap of the stat weights, read from the released enchants.
		const hit = { ...plain, stats: stats(17, 10) };
		expect(run([hit], [{ ...hit, phase: 2 }])).toEqual(all);
		// Anything else that changed along with the phase.
		expect(run([plain], [{ ...plain, phase: 2, stats: stats(11, 21) }])).toEqual(all);
		// An item's phase decides which pieces are measured: still counted.
		const piece = { id: 10, type: 5, armorType: 1, setId: 7, phase: 1 };
		expect(dbTouches(JSON.stringify({ items: [piece] }), JSON.stringify({ items: [{ ...piece, phase: 2 }] }), [mage], use).effects).toEqual(['mage']);
	});

	it('reads the generated spell data spell by spell', () => {
		expect(touches('sim/core/spelldata/spells_auto_gen.go')).toBe('spells');
		const file = (execute: string, proc: string, head = 'package spelldata') =>
			[head, 'var generatedSpells = []Spell{', `\t{ID: 1, Name: "Execute", ClassFlags: core.ClassFlags{Family: 4, Mask: 1}, X: ${execute},`, '\t\tEffects: []Effect{', '\t\t},', `\t{ID: 2, Name: "Some proc", X: ${proc}},`, '}'].join('\n');
		expect(spellTouches(file('1', '1'), file('1', '1'))).toEqual([]);
		expect(spellTouches(file('1', '1'), file('2', '1'))).toEqual(['warrior']);
		expect(spellTouches(file('1', '1'), file('1', '2'))).toBe('all');
		expect(spellTouches(file('1', '1'), file('1', '1', 'package other'))).toBe('all');
	});

	it('reads the talent curves and the hand triggers entry by entry, by the class of their spells', () => {
		const file = (curves: string[], triggers: string[]) =>
			[
				'package spelldata',
				'var generatedSpells = []Spell{',
				'\t{ID: 1, Name: "Execute", ClassFlags: core.ClassFlags{Family: 4, Mask: 1}},',
				'\t{ID: 2, Name: "Some proc"},',
				'\t{ID: 3, Name: "Ignite", ClassFlags: core.ClassFlags{Family: 3, Mask: 1}},',
				'\t{ID: 4, Name: "Ignite tick", ClassFlags: core.ClassFlags{Family: 3, Mask: 2}},',
				'}',
				'var generatedCurves = map[int32][][]float64{',
				...curves,
				'}',
				'var generatedHandTriggers = map[int32][]int32{',
				...triggers,
				'}',
				'func init() { install(generatedSpells, generatedCurves, generatedHandTriggers) }',
			].join('\n');
		const curves = ['\t1:  {{5, 10}},', '\t2:  {{1, 2}},'];
		const triggers = ['\t3: {4}, // Ignite casts its tick', '\t2: {2}, // a proc of no class'];
		const before = file(curves, triggers);
		expect(spellTouches(before, before)).toEqual([]);
		// A talent's values per rank: its class alone.
		expect(spellTouches(before, file(['\t1:  {{10, 20}},', curves[1]], triggers))).toEqual(['warrior']);
		// A new talent curve, for a spell of a class.
		expect(spellTouches(before, file([...curves, '\t3:  {{1, 2, 3}},'], triggers))).toEqual(['mage']);
		// The curve of a spell of no class, or of a spell the file does not have: everybody.
		expect(spellTouches(before, file([curves[0], '\t2:  {{1, 3}},'], triggers))).toBe('all');
		expect(spellTouches(before, file([...curves, '\t9:  {{1, 3}},'], triggers))).toBe('all');
		// A hand trigger: the classes of the spell and of what it casts; a comment alone, nobody.
		expect(spellTouches(before, file(curves, ['\t3: {4, 1}, // Ignite casts its tick', triggers[1]]))).toEqual(['mage', 'warrior']);
		expect(spellTouches(before, file(curves, ['\t3: {4},  // Ignite casts its tick, as the logs show', triggers[1]]))).toEqual([]);
		expect(spellTouches(before, file(curves, [triggers[0], '\t2: {4}, // a proc of no class']))).toBe('all');
		// A line of these tables in another shape, and a change outside them, stay everybody.
		expect(spellTouches(before, file(['\t1: {', '\t\t{10, 20}},', curves[1]], triggers))).toBe('all');
		expect(spellTouches(before, before.replace('func init()', '// generated\nfunc init()'))).toBe('all');
		// A spell that gains or loses its class: everybody, as its old users may be anyone's.
		const gains = before.replace('{ID: 2, Name: "Some proc"}', '{ID: 2, Name: "Some proc", ClassFlags: core.ClassFlags{Family: 8, Mask: 1}}');
		expect(spellTouches(before, gains.replace('\t2:  {{1, 2}},', '\t2:  {{1, 3}},'))).toBe('all');
	});

	it('gives the focus bar to the classes that switch one on', () => {
		expect(touches('sim/core/focus.go')).toBe('focus');
		// On its own, without a look at who uses it, the file still counts as everybody.
		expect(affected(['sim/core/focus.go']).length).toBeGreaterThan(30);
		expect(focusTouches(['sim/hunter/pets.go', 'sim/core/focus.go', 'sim/core/focus_test.go'])).toEqual(['hunter']);
		expect(focusTouches(['sim/hunter/pets.go', 'sim/druid/cat.go']).sort()).toEqual(['druid', 'hunter']);
		expect(focusTouches([])).toEqual([]);
		// Shared code that switches a bar on: everybody.
		expect(focusTouches(['sim/hunter/pets.go', 'sim/core/pet.go'])).toBe('all');
		expect(focusTouches(['sim/common/forever/items_trinkets.go'])).toBe('all');
	});

	it('sees through a Go file that only changed in its comments or layout', () => {
		const same = (a: string, b: string) => goCode(a) === goCode(b);
		const code = 'package x\n\n// Old words.\nfunc A() int {\n\treturn 1 // one\n}\n';
		expect(same(code, 'package x\n\n// New words,\n// on two lines.\nfunc A() int {\n\treturn 1 /* uno */\n}\n')).toBe(true);
		expect(same(code, 'package x\nfunc A() int {\n\n\t\treturn   1\n}')).toBe(true);
		// The code itself: a real change.
		expect(same(code, code.replace('return 1', 'return 2'))).toBe(false);
		expect(same(code, code.replace('// one', '+ 1 // one'))).toBe(false);
		// A line break ends a statement in Go, so one that comes or goes counts.
		expect(same('a := 1\nb()', 'a := 1 b()')).toBe(false);
		expect(same('a := 1 /* x */ + 2', 'a := 1 /* x\n */ + 2')).toBe(false);
		// What looks like a comment inside a text is text.
		expect(same('s := "a // b"', 's := "a // c"')).toBe(false);
		expect(same('s := `\n// one\n`', 's := `\n// two\n`')).toBe(false);
		expect(same('s := `a\n\nb`', 's := `a\nb`')).toBe(false);
		expect(same('s := "a \\" // b"', 's := "a \\" // c"')).toBe(false);
		expect(same("r := '\"' // x\nt := 1", "r := '\"' // y\nt := 1")).toBe(true);
		// Orders to the compiler are written as comments.
		expect(same('//go:build js\npackage x', '//go:build !js\npackage x')).toBe(false);
		expect(same('//go:generate a\npackage x', 'package x')).toBe(false);
		expect(same('package x\n// int one();\nimport "C"', 'package x\n// int two();\nimport "C"')).toBe(false);
	});

	it('leaves out Go files whose build line keeps them out of lib.wasm', () => {
		const makefile = '$(OUT_DIR)/lib.wasm.gz: sim/wasm/*\n\t@if GOOS=js GOARCH=wasm go build -ldflags "-w -s" -o ./$(OUT_DIR)/lib.wasm ./sim/wasm/; then \\\n\tgo build --tags=with_db -o $@ ./cmd/wowsimcli\n';
		expect(plainWasmBuild(makefile)).toBe(true);
		// Build tags or GOFLAGS on the wasm build: the rule is off.
		expect(plainWasmBuild(makefile.replace('go build -ldflags', 'go build -tags=with_db -ldflags'))).toBe(false);
		expect(plainWasmBuild('export GOFLAGS=-tags=x\n' + makefile)).toBe(false);
		expect(plainWasmBuild('all:\n\tgo build ./sim/web\n')).toBe(false);
		// Surely not in a js/wasm build without tags.
		for (const line of ['!(js && wasm)', 'with_db', '!js', '!wasm', 'benchapl', 'with_db && !js', '!(js&&wasm)'])
			expect(inWasm(`// Copyright\n\n//go:build ${line}\n\npackage x\n`), line).toBe(false);
		// Built in, or not surely left out.
		for (const line of ['js && wasm', 'wasm', '!with_db', 'go1.21', 'linux', '!linux', 'with_db || linux', '!(js && linux)', 'js &&', '(js'])
			expect(inWasm(`//go:build ${line}\npackage x\n`), line).toBe(true);
		expect(inWasm('package x\n\nfunc A() {}\n')).toBe(true);
		// A build line after the package clause is no build line.
		expect(inWasm('package x\n//go:build with_db\n')).toBe(true);
		// The reforge optimizer's HiGHS runtime, changed on 2026-12-06 (wowsims/forever 9c28cd2e22..25a8b8fed9).
		expect(inWasm('//go:build !(js && wasm)\n\npackage reforgeoptimizer\n\nimport (\n')).toBe(false);
	});

	it('counts the name table for nobody while lib.wasm does not carry it built in', () => {
		const embed = { path: 'sim/siml/names_embed.go', text: '//go:build with_db\n\npackage siml\n\nimport _ "embed"\n\n//go:embed names.json\nvar namesJSON []byte\n' };
		const noEmbed = { path: 'sim/siml/names_noembed.go', text: '//go:build !with_db\n\npackage siml\n\nfunc defaultNames() {}\n' };
		const forms = { path: 'sim/siml/forms.go', text: 'package siml\n\n//go:embed forms.json\nvar formsJSON []byte\n' };
		expect(namesEmbedded([embed, noEmbed, forms])).toBe(false);
		// Embedded in a file that is built in, or through a pattern that could take it: built in.
		expect(namesEmbedded([{ ...embed, text: embed.text.replace('//go:build with_db\n', '') }, forms])).toBe(true);
		expect(namesEmbedded([{ ...embed, text: embed.text.replace('with_db', '!with_db') }])).toBe(true);
		for (const pattern of ['*.json', '.', 'all:data', '"names.json"', 'forms.json names.json'])
			expect(namesEmbedded([{ path: 'sim/siml/x.go', text: `package siml\n//go:embed ${pattern}\nvar b []byte\n` }]), pattern).toBe(true);
		// A test is not in lib.wasm.
		expect(namesEmbedded([{ path: 'sim/siml/names_test.go', text: 'package siml\n//go:embed names.json\nvar b []byte\n' }])).toBe(false);
	});

	it('never hands the simulator a name table (the rule above relies on it)', () => {
		const root = join(__dirname, '..', '..');
		const found: string[] = [];
		const walk = (dir: string) => {
			for (const name of readdirSync(dir)) {
				if (['node_modules', '.git', 'dist', 'data'].includes(name)) continue;
				const path = join(dir, name);
				if (statSync(path).isDirectory()) walk(path);
				else if (/\.(m?[jt]sx?|html|ya?ml)$/.test(name) && !name.endsWith('.test.ts') && name !== 'wasm_exec.js' && name !== 'measure-queue.mjs' && /\bsimlNames\b|siml_names|simlParse/.test(readFileSync(path, 'utf8'))) found.push(path);
			}
		};
		for (const dir of ['src', 'scripts', 'public', '.github']) walk(join(root, dir));
		expect(found).toEqual([]);
	});
});
