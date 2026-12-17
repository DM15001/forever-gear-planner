import { groupsAfterRemoval } from './lib/groups';
import { isPlannerKey, STORAGE } from './lib/storageKeys';
import dataMeta from './data/meta.json';
import measurementStatus from './data/measurementStatus.json';
import { restartTour, Tour } from './components/Tour';
import { createPortal } from 'react-dom';
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { CharacterSheet } from './components/CharacterSheet';
import { CheerDwarf, CheerFriends, CheerGnome } from './components/Cheer';
import { EnchantsTab } from './components/EnchantsTab';
import { countsMending } from './lib/sim/mending';
import { scenarioSpec as scenarioSpecOf } from './lib/sim/scenario';
import { FaqTab } from './components/FaqTab';
import { PresetContext, type Presets } from './components/Presets';
import { NewsTab, newsUnseen } from './components/NewsTab';
import { GearRails } from './components/GearRail';
import { CharacterBar } from './components/CharacterBar';
import { FarmTab } from './components/FarmTab';
import { GroupFarm } from './components/GroupFarm';
import { HealingPicker } from './components/HealingPicker';
import { setUnit } from './lib/format';
import { healingChoice, scenarioKey } from './lib/sim/healing';
import { ImportPanel } from './components/ImportPanel';
import { BarCap, Emblem } from './components/Ornaments';
import { PlanTab } from './components/PlanTab';
import { ContentStep } from './components/ContentStep';
import { ReportSource } from './components/ReportSource';
import { planKeyOf, refineJob, useRefineJob } from './lib/sim/refineJob';
import { SimSetupTab } from './components/SimSetupTab';
import { Modal, SimProvider } from './components/Sim';
import { simClient } from './lib/sim/client';
import { UpgradesTab } from './components/UpgradesTab';
import { type GameData, loadGameData, dataFor } from './lib/gameData';
import type { ImportResult } from './lib/importCharacter';
import { DEFAULT_FILTER, type SourceFilter, untangledPlan } from './lib/scoring';
import { activeCharacter, addCharacter, addGroup, addSet, characterLabel, groupFromShareText, removeActive, removeAt, replaceActive, type Roster, selectCharacter, setsOf, sharedCharacter, shareUrl } from './lib/roster';
import { specOf, specsOfClass } from './lib/specs';
import { loadFilter, loadRoster, loadWeights, normalFilter, saveRoster, saveWeights } from './lib/storage';
import type { Character, SpecConfig } from './lib/types';


/** The planner's sections, in the bar. */
// The way through, in order (Customize is the step you may skip); Group up stands apart.
const ALL_TABS = [
	{ id: 'character', label: 'Check gear', step: true },
	{ id: 'content', label: 'Content Selection', step: true },
	{ id: 'simulate', label: 'Build plan', step: true },
	{ id: 'upgrades', label: 'Customize', step: true, optional: true, hint: 'Optional: pick single items yourself, slot by slot. What you pick overrides the plan.' },
	{ id: 'farm', label: 'Farm it', step: true },
	{ id: 'group', label: 'Group up' },
];
/** Where each step of the way leads next. */
const ALL_NEXT: Record<string, { to: string; label: string }> = {
	character: { to: 'simulate', label: 'Next: build your plan' },
	simulate: { to: 'farm', label: 'Next: farm it' },
	upgrades: { to: 'farm', label: 'Next: farm it' },
	farm: { to: 'group', label: 'Farming with friends? Group up' },
};
/** Settings and reading: small links beside the title, out of the way of the planner's own sections. */
const SIDE_TABS = [
	{ id: 'news', label: 'News' },
	{ id: 'faq', label: 'FAQ' },
];

/** Two copies of the site are published: the live one, and under dev/ the one with changes still being tried out. Both read the same saved characters. */
const IS_DEV = import.meta.env.VITE_CHANNEL === 'dev';
/** The layout of 26 Nov, first tried on Dev: content choice as a step of its own, Customize before the simulator check. */
const NEW_LAYOUT = true;
// The content choice as a step of its own, before the plan.
// And Customize before Build plan. The plan exists as soon as the content is chosen; you change
// what you want by hand, then Build plan checks the rest with the simulator around your picks.
const DEV_ORDER = ['character', 'content', 'upgrades', 'simulate', 'farm', 'group'];
const TABS = NEW_LAYOUT
	? DEV_ORDER.map(id => ALL_TABS.find(t => t.id === id)!).map(t => (t.id === 'upgrades' ? { ...t, hint: 'Optional: pick single items yourself, slot by slot. What you pick is locked, and the simulator check in Build plan works around it.' } : t))
	: ALL_TABS.filter(t => t.id !== 'content');
const NEXT_STEP: Record<string, { to: string; label: string }> = NEW_LAYOUT
	? {
			character: { to: 'content', label: 'Next: content selection' },
			content: { to: 'upgrades', label: 'Next: customize (or skip to Build plan)' },
			upgrades: { to: 'simulate', label: 'Next: check the plan with the simulator' },
			simulate: { to: 'farm', label: 'Next: farm it' },
			farm: ALL_NEXT.farm,
		}
	: ALL_NEXT;

/**
 * Everything needed to see what a visitor sees: all the planner has saved in this browser (characters with their
 * plans, content choice and sim setup, the group, the options), which version of the site and the simulator it is,
 * and the text of the page as it stands. Copied and saved as a file, for reporting a problem. The button sits under
 * the Live/Dev switch, so only those who have that switch see it.
 */
async function exportEverything(): Promise<string> {
	const saved: Record<string, unknown> = {};
	for (let index = 0; index < localStorage.length; index++) {
		const key = localStorage.key(index);
		if (!key || !isPlannerKey(key)) continue;
		const value = localStorage.getItem(key) ?? '';
		try {
			saved[key] = JSON.parse(value);
		} catch {
			saved[key] = value;
		}
	}
	const report = {
		exportedAt: new Date().toISOString(),
		url: window.location.href.split('#')[0],
		channel: import.meta.env.VITE_CHANNEL ?? 'live',
		dataBuiltAt: (dataMeta as { generatedAt?: string }).generatedAt ?? null,
		simulator: (measurementStatus as { simVersion?: string | null; simDate?: string | null }).simVersion ?? null,
		simulatorDate: (measurementStatus as { simDate?: string | null }).simDate ?? null,
		page: document.querySelector('.tab[aria-current], .tool-link[aria-current]')?.textContent?.trim() ?? null,
		window: `${window.innerWidth} x ${window.innerHeight}`,
		browser: navigator.userAgent,
		// What the page says right now: the numbers somebody is asking about.
		shown: (document.querySelector('main')?.innerText ?? '').replace(/\n{3,}/g, '\n\n').slice(0, 20000),
		saved,
	};
	const text = JSON.stringify(report, null, '\t');
	const size = `${Math.round(text.length / 1024)} KB`;
	try {
		await navigator.clipboard.writeText(text);
		return `Copied (${size}). Paste it where you report the problem.`;
	} catch {
		// No clipboard (an old browser, or the page is not allowed to): a file is the way that is left.
		const link = document.createElement('a');
		link.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
		link.download = `gear-planner-report-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}.json`;
		link.click();
		URL.revokeObjectURL(link.href);
		return `The browser did not allow copying, so it was saved as ${link.download} (${size}).`;
	}
}

const SWITCH_WORD = 'penis1';
const SWITCH_KEY = STORAGE.channelSwitch;

function switchUnlocked(): boolean {
	try {
		return localStorage.getItem(SWITCH_KEY) === '1';
	} catch {
		return false;
	}
}

const THEME_KEY = STORAGE.theme;

function ThemeMenu() {
	const [forum, setForum] = useState(() => {
		try {
			return localStorage.getItem(THEME_KEY) === 'forum';
		} catch {
			return false;
		}
	});
	const menu = useRef<HTMLDetailsElement>(null);
	useEffect(() => {
		if (forum) document.documentElement.dataset.theme = 'forum';
		else delete document.documentElement.dataset.theme;
		try {
			localStorage.setItem(THEME_KEY, forum ? 'forum' : 'forever');
		} catch {
			// A temporary selection still works with browser storage disabled.
		}
	}, [forum]);
	useEffect(() => {
		const dismiss = (event: PointerEvent) => {
			if (menu.current && !menu.current.contains(event.target as Node)) menu.current.open = false;
		};
		document.addEventListener('pointerdown', dismiss);
		return () => document.removeEventListener('pointerdown', dismiss);
	}, []);
	function close() {
		if (!menu.current) return;
		menu.current.open = false;
		menu.current.querySelector('summary')?.focus();
	}
	return (
		<details ref={menu} className="theme-menu" onKeyDown={e => { if (e.key === 'Escape') close(); }}>
			<summary className="tool-link">Themes</summary>
			<div role="group" aria-label="Choose a theme">
				{['Forever', 'Classic Forum'].map((name, i) => (
					<button key={name} type="button" aria-pressed={forum === Boolean(i)} onClick={() => { setForum(Boolean(i)); close(); }}>
						{name}
					</button>
				))}
			</div>
		</details>
	);
}

/** Hidden on the live site until the unlock word is typed anywhere outside a text field; typing it again hides it. The dev copy always shows it, as the way back. */
function ChannelSwitch({ unlocked, setUnlocked }: { unlocked: boolean; setUnlocked: (value: boolean) => void }) {
	const [cheer, setCheer] = useState(false);
	const [artFailed, setArtFailed] = useState(false);
	const [report, setReport] = useState<string | null>(null);
	const shown = useRef(unlocked);
	useEffect(() => {
		let typed = '';
		let cheerTimer: ReturnType<typeof setTimeout> | undefined;
		const onKey = (event: KeyboardEvent) => {
			const target = event.target as HTMLElement | null;
			if (target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return;
			if (event.key.length !== 1) return;
			typed = (typed + event.key.toLowerCase()).slice(-SWITCH_WORD.length);
			if (typed !== SWITCH_WORD) return;
			typed = '';
			const next = !shown.current;
			shown.current = next;
			try {
				if (next) localStorage.setItem(SWITCH_KEY, '1');
				else localStorage.removeItem(SWITCH_KEY);
			} catch {
				// Private windows may refuse storage; the switch then lasts until the page is closed.
			}
			setUnlocked(next);
			// A short hello from the party when the switch comes out; gone again by itself.
			clearTimeout(cheerTimer);
			setCheer(next);
			if (next) cheerTimer = setTimeout(() => setCheer(false), 4000);
		};
		window.addEventListener('keydown', onKey);
		return () => {
			window.removeEventListener('keydown', onKey);
			clearTimeout(cheerTimer);
		};
	}, [setUnlocked]);
	if (!IS_DEV && !unlocked) return null;
	const other = IS_DEV ? '../' : './dev/';
	return (
		<>
			<div className="channel-corner">
				<nav className={`channel-switch${IS_DEV ? ' channel-dev' : ''}`} aria-label="Site version">
					{IS_DEV ? <a href={other}>Live</a> : <span aria-current="page">Live</span>}
					{IS_DEV ? <span aria-current="page">Dev</span> : <a href={other}>Dev</a>}
				</nav>
				<button className="channel-report" onClick={() => exportEverything().then(setReport, () => setReport('The report could not be made.'))} title="Copies everything needed to look into a problem: all the planner has stored in this browser (every character with plan, content choice and sim setup), the site and simulator version, and the text of the page as it stands.">
					Bug report
				</button>
				{report && (
					<span className="channel-report-note" role="status">
						{report}
					</span>
				)}
			</div>
			{/* Keep the original SVGs as an offline fallback. */}
			{cheer &&
				createPortal(
					artFailed ? <>
						<CheerFriends />
						<CheerDwarf />
						<CheerGnome />
					</> : (
						<img
							className="cheer-party"
							src={import.meta.env.BASE_URL + 'party.webp'}
							alt="Afly, Larry, Bogdan and Knallar"
							onError={() => setArtFailed(true)}
						/>
					),
					artFailed ? document.querySelector('.tab-bar') ?? document.body : document.body,
				)}
		</>
	);
}

/** What the visitor chose to see; kept in this browser, the same for every character. */
interface ViewOptions {
	equippedPanel: boolean;
	plannedPanel: boolean;
}
// "2": the side panels start folded in since 28 Nov 2026. A new key, so that holds once for everyone, and what they open afterwards is kept.
const OPTIONS_KEY = STORAGE.options;
const DEFAULT_OPTIONS: ViewOptions = { equippedPanel: false, plannedPanel: false };

function loadOptions(): ViewOptions {
	try {
		const saved = JSON.parse(localStorage.getItem(OPTIONS_KEY) ?? '{}') as Partial<ViewOptions>;
		return { equippedPanel: saved.equippedPanel === true, plannedPanel: saved.plannedPanel === true };
	} catch {
		return DEFAULT_OPTIONS;
	}
}

/** Shown when the site published a newer simulator while this page stayed open: reload, or the numbers lag behind wowsims.com. */
function EngineNotice() {
	const [outdated, setOutdated] = useState(false);
	useEffect(() => {
		let stopped = false;
		const check = () => {
			if (document.visibilityState !== 'visible') return;
			simClient.outdated().then(old => !stopped && old && setOutdated(true), () => undefined);
		};
		check();
		const timer = setInterval(check, 5 * 60_000);
		document.addEventListener('visibilitychange', check);
		return () => {
			stopped = true;
			clearInterval(timer);
			document.removeEventListener('visibilitychange', check);
		};
	}, []);
	if (!outdated) return null;
	return (
		<div className="engine-notice" role="status">
			<span>The simulator was updated while this page was open. Reload to simulate with the same version as wowsims.com.</span>
			<button className="button button-primary" onClick={() => window.location.reload()}>
				Reload
			</button>
		</div>
	);
}

/** A plan as it stood before a change, to go back to. */
type PlanSnapshot = Pick<Character, 'plan' | 'planEnchants' | 'planLocks' | 'planTier' | 'hitTarget'>;
/** How many steps back are kept per character. */
const PLAN_HISTORY = 20;

export function App() {
	const [unlocked, setUnlocked] = useState(switchUnlocked);
	const [options, setOptions] = useState<ViewOptions>(loadOptions);
	const changeOptions = useCallback((next: ViewOptions) => {
		setOptions(next);
		try {
			localStorage.setItem(OPTIONS_KEY, JSON.stringify(next));
		} catch {
			// Without storage the choice lasts until the page is closed.
		}
	}, []);
	// A character that arrives in a share link is added next to the saved ones, never over them.
	const [roster, setRoster] = useState<Roster>(() => {
		const loaded = loadRoster();
		const saved = { ...loaded, characters: loaded.characters.map(untangledPlan) };
		const shared = sharedCharacter(window.location.hash);
		if (!shared) return saved;
		const next = addCharacter(saved, { ...untangledPlan(shared), name: shared.name ? `${shared.name} (shared)` : 'Shared character' });
		saveRoster(next);
		history.replaceState(null, '', window.location.pathname + window.location.search);
		return next;
	});
	const character = activeCharacter(roster);
	// The spec follows the character. The user's own stat weights replace the spec's defaults
	// everywhere a score is computed; they are kept per spec.
	// What the last problem report said.
	const [reported, setReported] = useState<string | null>(null);
	// Sim setup opens as a window from the simulation: it belongs to the numbers it changes.
	const [simSetupOpen, setSimSetupOpen] = useState(false);
	useEffect(() => {
		const open = () => setSimSetupOpen(true);
		window.addEventListener('fgp-sim-setup', open);
		return () => window.removeEventListener('fgp-sim-setup', open);
	}, []);
	// A link elsewhere on the site that leads to another page ("Change it there").
	useEffect(() => {
		const go = (event: Event) => {
			const to = (event as CustomEvent<string>).detail;
			if (!TABS.some(t => t.id === to)) return;
			setTab(to);
			window.scrollTo({ top: 0 });
		};
		window.addEventListener('fgp-go', go);
		return () => window.removeEventListener('fgp-go', go);
	}, []);
	const baseSpec = specOf(character);
	const [weightsVersion, setWeightsVersion] = useState(0);
	// A healer has one set of weights per healing scenario; the character's choice picks it.
	const healingKey = baseSpec.healing ? scenarioKey(healingChoice(character)) : '';
	const mending = !!baseSpec.healing && !!character && countsMending(character, baseSpec.talents);
	// eslint-disable-next-line react-hooks/exhaustive-deps -- the scenario and the Mending switch are all of the character that matters here
	const scenarioSpec = useMemo(() => scenarioSpecOf(baseSpec, character), [baseSpec, healingKey, mending]);
	// Weights measured for a character with talents of its own belong to those talents, not to everybody of the build.
	const ownTalents = character?.talents && character.talents !== baseSpec.talents ? `.t${character.talents}` : '';
	const weightsKey = (healingKey ? `${baseSpec.id}.${healingKey}${mending ? '.mending' : ''}` : baseSpec.id) + ownTalents;
	// eslint-disable-next-line react-hooks/exhaustive-deps
	const customWeights = useMemo(() => loadWeights(weightsKey), [weightsKey, weightsVersion]);
	const spec = useMemo(() => (customWeights ? { ...scenarioSpec, weights: customWeights } : scenarioSpec), [scenarioSpec, customWeights]);
	// Every number on the page is damage per second, or healing per second for a healer.
	// A tank is planned and simulated in threat per second.
	setUnit(baseSpec.role === 'healer' ? 'HPS' : baseSpec.role === 'tank' ? 'TPS' : 'DPS');
	const changeWeights = (weights: SpecConfig['weights'] | null) => {
		if (refineJob.get().running) return;
		saveWeights(weightsKey, weights);
		setWeightsVersion(version => version + 1);
	};
	const changeRoster = (changed: Roster) => {
		// A worn ring or trinket the plan only moves to the other slot stays where it is (see untangledPlan).
		const next = { ...changed, characters: changed.characters.map(untangledPlan) };
		// One character fewer: the groups of "Group up" know their members by place, so everybody after it moves up there too.
		if (next.characters.length === roster.characters.length - 1) {
			const gone = roster.characters.findIndex((character, index) => character !== next.characters[index]);
			groupsAfterRemoval(gone >= 0 ? gone : roster.characters.length - 1);
		}
		setRoster(next);
		saveRoster(next);
	};
	// The presets of the open character, for the Character page and the gear panes.
	const presets: Presets = {
		list: setsOf(roster).map(preset => ({ ...preset, spec: specOf(roster.characters[preset.index]).name })),
		active: roster.active,
		create: name => changeRoster(addSet(roster, name)),
		select: index => changeRoster(selectCharacter(roster, index)),
		remove: index => changeRoster(removeAt(roster, index)),
	};
	const [warnings, setWarnings] = useState<string[]>([]);
	const [importing, setImporting] = useState(false);
	const [tab, setTab] = useState('character');
	// A whole group that arrives in a link: everyone is added, and the Group plan opens.
	useEffect(() => {
		if (!window.location.hash.includes('group=')) return;
		groupFromShareText(window.location.hash).then(group => {
			history.replaceState(null, '', window.location.pathname + window.location.search);
			if (!group) return;
			setRoster(current => {
				const next = addGroup(current, group).roster;
				saveRoster(next);
				return next;
			});
			setImporting(false);
			setTab('group');
		});
	}, []);
	// A dot on the News tab until today's entry has been opened.
	const [newsDot, setNewsDot] = useState(false);
	useEffect(() => {
		void newsUnseen().then(setNewsDot);
	}, []);
	const newsSeen = useCallback(() => setNewsDot(false), []);
	// Step 2 has two ways in: the automatic plan, or every slot by hand.
	// The content choice, shared by every tab and remembered between visits.
	// Each character keeps its own choice. One saved before that existed starts from the browser's last choice;
	// a new one starts from the defaults.
	const [legacyFilter] = useState<SourceFilter>(loadFilter);
	const filter = useMemo(() => (character?.content ? (normalFilter(character.content) ?? DEFAULT_FILTER) : legacyFilter), [character?.content, legacyFilter]);
	const setFilter = (next: SourceFilter) => {
		if (character && !refineJob.get().running) changeRoster(replaceActive(roster, { ...character, content: next }));
	};

	// The item data is narrowed to the spec, so it is loaded again when the spec changes.
	const [loaded, setLoaded] = useState<{ specId: string; data: GameData } | null>(null);
	const [dataError, setDataError] = useState(false);
	const loadedData = loaded?.specId === baseSpec.id ? loaded.data : null;
	// The scores follow the enemy kind and terrain the character is set to fight.
	const fight = character?.fight;
	const ignoredSets = filter.ignoredSets;
	const hiddenEnchants = filter.hiddenEnchants;
	const data = useMemo(() => (loadedData ? dataFor(loadedData, fight, ignoredSets, hiddenEnchants) : null), [loadedData, fight, ignoredSets, hiddenEnchants]);

	useEffect(() => {
		let current = true;
		loadGameData(baseSpec).then(
			result => current && setLoaded({ specId: baseSpec.id, data: result }),
			() => current && setDataError(true),
		);
		return () => {
			current = false;
		};
	}, [baseSpec]);

	// While the simulator check runs, nothing that feeds it may change: the result would be for a set nobody has.
	const job = useRefineJob();
	const locked = job.running;
	// Every change of the plan can be taken back: the plans before it are kept per character while the page is open.
	const planHistory = useRef(new Map<number, PlanSnapshot[]>());
	const [, setHistoryTick] = useState(0);
	const rememberPlan = (before: Character | null | undefined, after: Character) => {
		if (!before || before.plan === undefined) return;
		const of = (c: Character): PlanSnapshot => ({ plan: c.plan, planEnchants: c.planEnchants, planLocks: c.planLocks, planTier: c.planTier, hitTarget: c.hitTarget });
		if (JSON.stringify(of(before)) === JSON.stringify(of(after))) return;
		const stack = planHistory.current.get(roster.active) ?? [];
		planHistory.current.set(roster.active, [...stack, of(before)].slice(-PLAN_HISTORY));
		setHistoryTick(tick => tick + 1);
	};
	const undoPlan = () => {
		const stack = planHistory.current.get(roster.active) ?? [];
		const last = stack[stack.length - 1];
		if (!last || !character || refineJob.get().running) return;
		planHistory.current.set(roster.active, stack.slice(0, -1));
		changeRoster(replaceActive(roster, { ...character, ...last }));
		setHistoryTick(tick => tick + 1);
	};
	const undoSteps = planHistory.current.get(roster.active)?.length ?? 0;
	// Another set of characters: the kept plans no longer belong to the tiles they were kept for.
	const rosterSize = roster.characters.length;
	useEffect(() => {
		planHistory.current.clear();
	}, [rosterSize]);
	const update = (next: Character) => {
		if (refineJob.get().running) return;
		rememberPlan(character, next);
		changeRoster(replaceActive(roster, next));
	};
	// The check runs on whatever tab is open; its plan is written here, into the character as it is now.
	useEffect(() => {
		if (!job.result) return;
		if (character && job.inputKey === planKeyOf(character)) {
			const next = { ...character, plan: job.result.plan, planEnchants: job.result.planEnchants };
			rememberPlan(character, next);
			changeRoster(replaceActive(roster, next));
		}
		refineJob.taken();
	}, [job.result]); // eslint-disable-line react-hooks/exhaustive-deps

	const onImported = (result: ImportResult) => {
		// A new character starts from the default content choice, not from another character's ticks.
		changeRoster(addCharacter(roster, { ...result.character, content: result.character.content ?? DEFAULT_FILTER }));
		setTab('character');
		setWarnings(result.warnings);
		setImporting(false);
	};

	// The character panel: the first tab, and the window the side panes open.
	const characterSheet = character ? (
		<CharacterSheet
			spec={spec}
			character={character}
			data={data}
			onChange={update}
			names={roster.characters.map((c, i) => characterLabel(c, i, specOf(c)))}
			builds={specsOfClass(baseSpec.className)}
			activeIndex={roster.active}
			shareLink={shareUrl(character, window.location.href, filter)}
			onOpenTalents={() => setSimSetupOpen(true)}
			next={
				<>
					{/* The button follows the order of the steps: it leads wherever the step after Check gear is. */}
					<span className="slot-source">Race, professions and enchants right? Then say what content you do.</span>
					<button
						className="button button-primary"
						onClick={() => {
							setTab(NEXT_STEP.character.to);
							window.scrollTo({ top: 0 });
						}}>
						{NEXT_STEP.character.to === 'content' ? 'Choose my content' : 'Build my gear plan'}
					</button>
				</>
			}
		/>
	) : null;

	return (
		<div className="page">
			<ChannelSwitch unlocked={unlocked} setUnlocked={setUnlocked} />
			<EngineNotice />
			<header className="masthead">
				<div className="masthead-title">
					<button className="masthead-home" onClick={() => setImporting(true)} title="Start page: your characters and import" aria-label="Start page">
						<Emblem />
					</button>
					<div>
						<h1>
							<button className="masthead-home" onClick={() => setImporting(true)} title="Start page: your characters and import">
								Forever Gear Planner
							</button>
						</h1>
						{!character && <p className="masthead-sub">Pre-raid gear for WoW: Forever</p>}
					</div>
				</div>
				<nav className="masthead-tools" aria-label="Settings, news and questions">
					{SIDE_TABS.map(t => (
						<button key={t.id} className="tool-link" aria-current={t.id === tab ? 'page' : undefined} onClick={() => {
								setTab(t.id);
								if (character) setImporting(false);
							}}>
							{t.id === 'news' && newsDot && <span className="tab-dot" title="New since your last visit" aria-label="new" />}
							{t.label}
						</button>
					))}
					<ThemeMenu />
				</nav>
				<div className="masthead-side">
					<div className="tab-bar">
						<BarCap />
						<nav className="tabs" aria-label="Sections">
							{TABS.map((t, index) => (
								<Fragment key={t.id}>
									{/* An arrow between the steps, a line before the extras. */}
									{index > 0 && (t.step ? <span className="tab-arrow" aria-hidden="true">›</span> : TABS[index - 1].step ? <span className="tab-divide" aria-hidden="true" /> : null)}
									<button className={!t.step ? 'tab tab-extra' : 'optional' in t ? 'tab tab-way tab-optional' : 'tab tab-way'} title={'hint' in t ? t.hint : undefined} data-tab={t.id} aria-current={t.id === tab ? 'page' : undefined} onClick={() => {
											setTab(t.id);
											if (character) setImporting(false);
										}}>
										{t.label}
									</button>
								</Fragment>
							))}
						</nav>
						<BarCap mirrored />
					</div>
				</div>
			</header>

			<main>
				<PresetContext.Provider value={presets}>
				{dataError && <p className="notice notice-error">The item data could not be loaded. Reload the page; if that does not help, run "npm run build-data".</p>}

				{character && importing && (
					<section className="home-characters" aria-labelledby="home-characters">
						<h2 id="home-characters">Your characters</h2>
						<p className="hint">Saved in this browser. Click one to open it.</p>
						<CharacterBar
							roster={roster}
							onSelect={index => {
								changeRoster(selectCharacter(roster, index));
								setWarnings([]);
								setTab('character');
								setImporting(false);
							}}
							onRemove={() => {
								changeRoster(removeActive(roster));
								setWarnings([]);
							}}
						/>
					</section>
				)}
				{/* The FAQ needs no character: it is there for the first visit too. */}
				{tab === 'faq' && !character && <FaqTab />}
				{/* Neither does the news. */}
				{tab === 'news' && !character && <NewsTab showOperations={IS_DEV || unlocked} onSeen={newsSeen} />}
				{(!character || importing) && tab !== 'faq' && !(tab === 'news' && !character) && <ImportPanel hasCharacter={Boolean(character)} onImported={onImported} onCancel={() => setImporting(false)} />}

				{/* Reading pages are not about one character: no character bar, no gear panes. */}
				{character && !importing && tab !== 'faq' && tab !== 'news' && (
					<div inert={locked}>
					<CharacterBar
						roster={roster}
						onSelect={index => {
							changeRoster(selectCharacter(roster, index));
							setWarnings([]);
						}}
						onAdd={() => setImporting(true)}
						onRemove={() => {
							changeRoster(removeActive(roster));
							setWarnings([]);
						}}
					/>
					</div>
				)}
				<ReportSource />
				{locked && character && !importing && tab !== 'simulate' && (
					<p className="job-bar" role="status">
						<span className="job-bar-text">
							<strong>Checking the plan with the simulator:</strong> {(job.label ?? '').replace(/[.…]+$/, '')}. Gear, plan and settings are locked until it is done.
						</span>
						<progress value={job.done} max={job.total} />
						<button className="button button-small" onClick={() => refineJob.stop()}>
							Stop
						</button>
					</p>
				)}
				{character && !importing && (
					<SimProvider character={character}>
						{/* The Character page shows both sets itself, so the side panes stay away there. */}
						{data && tab !== 'character' && tab !== 'group' && tab !== 'faq' && tab !== 'news' && <GearRails spec={spec} character={character} data={data} showEquipped={options.equippedPanel} showPlanned={options.plannedPanel} onShow={(kind, on) => changeOptions({ ...options, [kind === 'equipped' ? 'equippedPanel' : 'plannedPanel']: on })} filter={filter} onChange={update} />}
						{tab === 'content' && (data ? <ContentStep spec={spec} character={character} data={data} filter={filter} onFilterChange={setFilter} onChange={update} locked={locked} /> : <p>Loading item data…</p>)}
						{tab === 'simulate' && baseSpec.role === 'healer' && <div inert={locked}><HealingPicker character={character} spec={spec} onChange={update} /></div>}
						{tab === 'simulate' && (data ? <PlanTab spec={spec} character={character} data={data} filter={filter} onFilterChange={setFilter} onChange={update} hideContent={NEW_LAYOUT} tools={NEW_LAYOUT ? <div inert={locked}><UpgradesTab part="tools" embedded spec={spec} defaultWeights={scenarioSpec.weights} onWeightsChange={changeWeights} character={character} data={data} onChange={update} filter={filter} onFilterChange={setFilter} /></div> : undefined} extras={NEW_LAYOUT ? <div inert={locked}><EnchantsTab compact spec={spec} character={character} data={data} filter={filter} onChange={update} /></div> : undefined} undoSteps={undoSteps} onUndo={undoPlan} defaultWeights={scenarioSpec.weights} onWeightsChange={changeWeights} /> : <p>Loading item data…</p>)}
						{((tab === 'simulate' && !NEW_LAYOUT) || tab === 'upgrades') && data && <div inert={locked}><UpgradesTab part={tab === 'simulate' ? 'tools' : 'list'} spec={spec} defaultWeights={scenarioSpec.weights} onWeightsChange={changeWeights} character={character} data={data} onChange={update} filter={filter} onFilterChange={setFilter} /></div>}
						{tab === 'upgrades' && !data && <p>Loading item data…</p>}
						{tab === 'simulate' && data && !NEW_LAYOUT && (
							<details className="fold enchant-fold">
								<summary>
									Enchants and professions
									<span className="slot-source">The best enchant for every slot, and what your professions add</span>
								</summary>
								<EnchantsTab spec={spec} character={character} data={data} filter={filter} onChange={update} />
							</details>
						)}

						{tab === 'farm' && (data ? <FarmTab spec={spec} character={character} data={data} filter={filter} onChange={update} /> : <p>Loading item data…</p>)}
						{/* The group plan is about all saved characters, not the one that is open. */}
						{tab === 'group' && <div className="farm"><GroupFarm roster={roster} onRosterChange={changeRoster} /></div>}


						{tab === 'faq' && <FaqTab />}
						{tab === 'news' && <NewsTab showOperations={IS_DEV || unlocked} myClass={baseSpec.className} onSeen={newsSeen} />}
						{tab === 'sim' && <div inert={locked}><SimSetupTab spec={spec} character={character} data={data} onChange={update} /></div>}
						{simSetupOpen && (
							<Modal title="Sim setup" onClose={() => setSimSetupOpen(false)} wide>
								{locked && <p className="notice">The simulator check is running: the setup is locked until it is done.</p>}
								<div inert={locked}><SimSetupTab spec={spec} character={character} data={data} onChange={update} /></div>
							</Modal>
						)}
						{tab === 'character' && (
							<>
								{warnings.length > 0 && (
									<div className="notice" role="status">
										<strong>Check after import</strong>
										<ul>
											{warnings.map(w => (
												<li key={w}>{w}</li>
											))}
										</ul>
										<button className="link" onClick={() => setWarnings([])}>
											Dismiss
										</button>
									</div>
								)}
								<div inert={locked}>{characterSheet}</div>
							</>
						)}
						{NEXT_STEP[tab] && (
							<p className="next-step">
								<button className="button button-primary" onClick={() => { setTab(NEXT_STEP[tab].to); window.scrollTo({ top: 0 }); }}>
									{NEXT_STEP[tab].label} <span aria-hidden="true">›</span>
								</button>
							</p>
						)}
					</SimProvider>
				)}
				</PresetContext.Provider>
			</main>
			<Tour hasCharacter={Boolean(character) && !importing} onPage={tab !== 'faq' && tab !== 'news' && tab !== 'sim' && tab !== 'group'} />
			{/* The group page has a tour of its own, the first time someone opens it. */}
			<Tour id="group" hasCharacter={Boolean(character) && !importing} onPage={tab === 'group' && Boolean(character) && !importing} />
			<BackToTop />

			<footer className="colophon">
				<div className="forum-rail" aria-hidden="true"><span /></div>
				Item data and stat weights from <a href="https://github.com/wowsims/forever">WoWSims Forever</a>
				{data && <>, data built {new Date(data.builtAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</>}. Drop chances, extra sources and the top picks of the linked guides from <a href="https://www.wowhead.com/forever">Wowhead</a>; the full guides are there. Further loot data from <a href="https://github.com/Hoizame/AtlasLootClassic">AtlasLootClassic</a> and <a href="https://www.curseforge.com/wow/addons/atlasloot-forever">AtlasLoot Classic Forever</a> and AtlasLoot Continued. Item icons and game content are © Blizzard Entertainment. This is a fan project, not affiliated with or endorsed by Blizzard.
				{' '}
				<button className="link" onClick={() => { if (tab === 'group' && character && !importing) return restartTour('group'); setTab('character'); restartTour(); }}>
					Take the tour
				</button>
				{' '}
				<button className="link" onClick={() => exportEverything().then(setReported, () => setReported('The report could not be made.'))} title="Copies everything needed to look into a problem: your characters with plan, content choice and sim setup, the site and simulator version, and the text of the page as it stands. Send the file to whoever looks after the site.">
					Report a problem
				</button>
				{reported && <span role="status"> {reported}</span>}
			</footer>
		</div>
	);
}

/**
 * Two buttons at the bottom right: back to the top once the page is scrolled a screen down, and down to the end
 * while there is more than a screen left below.
 */
function BackToTop() {
	const [shown, setShown] = useState({ top: false, bottom: false });
	useEffect(() => {
		const check = () => {
			const left = document.documentElement.scrollHeight - window.innerHeight - window.scrollY;
			const next = { top: window.scrollY > window.innerHeight * 0.8, bottom: left > window.innerHeight };
			setShown(was => (was.top === next.top && was.bottom === next.bottom ? was : next));
		};
		check();
		window.addEventListener('scroll', check, { passive: true });
		window.addEventListener('resize', check);
		// The page grows and shrinks with its lists: look again when it does.
		const watcher = new ResizeObserver(check);
		watcher.observe(document.body);
		return () => {
			window.removeEventListener('scroll', check);
			window.removeEventListener('resize', check);
			watcher.disconnect();
		};
	}, []);
	if (!shown.top && !shown.bottom) return null;
	const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
	return (
		<div className="page-jumps">
			{shown.top && (
				<button className="back-to-top" onClick={() => window.scrollTo({ top: 0, behavior })} title="Back to the top of the page" aria-label="Back to the top of the page">
					<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
						<path d="M8 13V3M3.5 7.5 8 3l4.5 4.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
					</svg>
					Top
				</button>
			)}
			{shown.bottom && (
				<button className="back-to-top" onClick={() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior })} title="Down to the end of the page" aria-label="Down to the end of the page">
					<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
						<path d="M8 3v10M3.5 8.5 8 13l4.5-4.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
					</svg>
					Bottom
				</button>
			)}
		</div>
	);
}
