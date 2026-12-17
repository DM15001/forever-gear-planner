import { Help } from './Help';
import { STORAGE } from '../lib/storageKeys';
import { useRefineJob } from '../lib/sim/refineJob';
import { ordinal } from '../lib/format';
import { Fragment, useEffect, useMemo, useRef, useState } from 'react';

import { type GameData, dataFor, loadGameData } from '../lib/gameData';
import { type GroupDungeon, type GroupMember, type GroupScope, groupFarm, sortGroup, withDrop } from '../lib/group';
import { addCharacter, addGroup, removeAt, characterFromShareText, characterLabel, groupFromShareText, groupUrl, type Roster, shareUrl } from '../lib/roster';
import { DEFAULT_FILTER } from '../lib/scoring';
import { GROUPS_EVENT, GROUPS_KEY, type GroupsSaved, loadGroups } from '../lib/groups';
import { contentCatalog } from '../lib/content';
import { specOf } from '../lib/specs';
import { wowheadData, wowheadItemUrl } from '../lib/stats';
import { normalFilter } from '../lib/storage';
import type { Character, Item } from '../lib/types';
import DUNGEON_ICONS from '../config/dungeonIcons.json';
import { DungeonIcon, ItemIcon } from './ItemIcon';

const GROUP_KEY = STORAGE.groupView;
const MOST = 10;

interface Saved {
	out: number[];
	scope: GroupScope;
	sort: 'total' | 'people';
	/** Dungeons as cards side by side, or as one row each. */
	look: 'cards' | 'list';
	/** Leaves the dungeons below level 60 (Deadmines to Maraudon) out of the list. */
	noLow?: boolean;
}
function loadSaved(): Saved {
	try {
		const saved = JSON.parse(localStorage.getItem(GROUP_KEY) ?? '{}') as Partial<Saved>;
		return { out: Array.isArray(saved.out) ? saved.out.filter(Number.isInteger) : [], scope: saved.scope === 'any' ? 'any' : 'plan', sort: saved.sort === 'people' ? 'people' : 'total', look: saved.look === 'list' ? 'list' : 'cards', noLow: saved.noLow === true };
	} catch {
		return { out: [], scope: 'plan', sort: 'total', look: 'cards' };
	}
}

/** A small sign for a group: three heads. */
const GroupSign = () => (
	<svg className="group-sign" viewBox="0 0 24 16" aria-hidden="true">
		<circle cx="6" cy="6" r="3" fill="currentColor" opacity="0.6" />
		<circle cx="18" cy="6" r="3" fill="currentColor" opacity="0.6" />
		<path d="M0.5 16 Q1 10 6 10 Q9 10 10 12 M23.500 16 Q23 10 18 10 Q15 10 14 12" fill="none" stroke="currentColor" strokeWidth="2" opacity="0.6" />
		<circle cx="12" cy="5" r="3.6" fill="currentColor" />
		<path d="M5.5 16 Q6 9.500 12 9.500 Q18 9.500 18.500 16 Z" fill="currentColor" />
	</svg>
);

/** A tiny Bogdan: hat, shades, beard. Drawn here so it needs no image file. */
const MINI_BOGDAN =
	'<svg viewBox="0 0 40 40" width="40" height="40" xmlns="http://www.w3.org/2000/svg"><circle cx="20" cy="20" r="12" fill="#dba77e"/><path d="M9 22 Q8 38 20 39 Q32 38 31 22 Q26 28 20 28 Q14 28 9 22 Z" fill="#b5531f"/><path d="M14 30 Q20 36 26 30 Q20 33 14 30 Z" fill="#fff"/><ellipse cx="20" cy="12" rx="17" ry="4" fill="#4a1f70"/><path d="M11 12 Q10 1 20 1 Q30 1 29 12 Z" fill="#6a329c"/><path d="M11 9 Q20 12 29 9 V12 Q20 15 11 12 Z" fill="#e2a93a"/><path d="M10 17 H19 V20 Q19 24 14.5 24 Q10 24 10 20 Z M21 17 H30 V20 Q30 24 25.5 24 Q21 24 21 20 Z" fill="#0a0908" stroke="#ffd100" stroke-width="0.8"/><path d="M9 17 H31" stroke="#0a0908" stroke-width="1.5"/></svg>';

/** A swarm of small Bogdans flies off the button that was pressed: the drop is yours. Nothing for people who asked for less motion. */
function cheerBurst(from: HTMLElement) {
	if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
	const box = from.getBoundingClientRect();
	for (let i = 0; i < 22; i++) {
		const emote = document.createElement('span');
		emote.className = 'got-emote';
		emote.setAttribute('aria-hidden', 'true');
		emote.innerHTML = MINI_BOGDAN;
		const angle = -Math.PI / 2 + (Math.random() - 0.5) * 2.4;
		const reach = 90 + Math.random() * 230;
		emote.style.left = `${box.left + box.width / 2}px`;
		emote.style.top = `${box.top + box.height / 2}px`;
		emote.style.setProperty('--dx', `${Math.cos(angle) * reach}px`);
		emote.style.setProperty('--dy', `${Math.sin(angle) * reach}px`);
		emote.style.setProperty('--turn', `${(Math.random() - 0.5) * 90}deg`);
		emote.style.setProperty('--size', `${0.45 + Math.random() * 0.6}`);
		emote.style.animationDelay = `${i * 28}ms`;
		emote.addEventListener('animationend', () => emote.remove());
		document.body.append(emote);
	}
}

const gain = (value: number) => `+${value >= 10 ? value.toFixed(0) : value.toFixed(1)}`;

/** The farm plan of several saved characters at once: per dungeon and boss, who wants which drop. */
/** The layout of 26 Nov (first tried on Dev): the page's explanations behind question marks. */
const NEW_LAYOUT = true;

export function GroupFarm({ roster, onRosterChange }: { roster: Roster; onRosterChange: (next: Roster) => void }) {
	// While the simulator check runs, nobody's gear changes.
	const checking = useRefineJob().running;
	const [saved, setSaved] = useState<Saved>(loadSaved);
	const change = (next: Partial<Saved>) => {
		const merged = { ...saved, ...next };
		setSaved(merged);
		try {
			localStorage.setItem(GROUP_KEY, JSON.stringify(merged));
		} catch {
			// Without storage the choice lasts until the page is closed.
		}
	};
	// Named groups. Each keeps who is in it; the first one starts from the ticks there were before.
	const [many, setMany] = useState<GroupsSaved>(() => loadGroups() ?? { groups: [{ name: 'Group 1', members: roster.characters.map((_, index) => index).filter(index => !saved.out.includes(index)) }], at: 0 });
	const saveMany = (next: GroupsSaved) => {
		setMany(next);
		try {
			localStorage.setItem(GROUPS_KEY, JSON.stringify(next));
		} catch {
			// Without storage the groups last until the page is closed.
		}
	};
	const group = many.groups[many.at] ?? many.groups[0];
	const [renaming, setRenaming] = useState(false);
	/** Who is left out of the group that is open. */
	const out = roster.characters.map((_, index) => index).filter(index => !group.members.includes(index));
	const setIn = (index: number, on: boolean) => {
		saveMany({ ...many, groups: many.groups.map((g, i) => (i === many.at ? { ...g, members: on ? [...new Set([...g.members, index])] : g.members.filter(m => m !== index) } : g)) });
	};
	/** New characters at the end of the saved ones join the open group. */
	const joinGroup = (from: number, count: number) =>
		count > 0 && saveMany({ ...many, groups: many.groups.map((g, i) => (i === many.at ? { ...g, members: [...g.members, ...Array.from({ length: count }, (_, k) => from + k)] } : g)) });
	// A character removed anywhere on the site shifts the groups in storage (see App): take them over from there.
	useEffect(() => {
		const reload = () => {
			const saved = loadGroups();
			if (saved) setMany(saved);
		};
		window.addEventListener(GROUPS_EVENT, reload);
		return () => window.removeEventListener(GROUPS_EVENT, reload);
	}, []);
	const [undo, setUndo] = useState<{ text: string; index: number; before: Character } | null>(null);
	const [open, setOpen] = useState<Set<string>>(new Set());
	const [pasted, setPasted] = useState('');
	const [addNote, setAddNote] = useState('');
	// The open character as a string for the others, right where theirs are pasted.
	const mine = roster.characters[roster.active];
	const mineLabel = mine ? characterLabel(mine, roster.active, specOf(mine)) : '';
	const [copiedMine, setCopiedMine] = useState(false);
	const copyMine = () => {
		if (!mine) return;
		navigator.clipboard.writeText(shareUrl(mine, window.location.href)).then(
			() => setCopiedMine(true),
			() => setAddNote('The browser did not allow copying. Use the button under "Check gear".'),
		);
	};

	const picked = roster.characters.map((character, index) => ({ character, index })).filter(({ index }) => !out.includes(index));
	const chosen = picked.slice(0, MOST);
	// The item data is narrowed to a build, so each build in the group loads its own once.
	const specIds = [...new Set(chosen.map(({ character }) => specOf(character).id))].sort().join(' ');
	// How many cards fit in a row right now: an open card's details go under its row.
	const gridRef = useRef<HTMLOListElement>(null);
	const [cols, setCols] = useState(3);
	useEffect(() => {
		const grid = gridRef.current;
		if (!grid) return;
		const measure = () => setCols(Math.max(1, getComputedStyle(grid).gridTemplateColumns.split(' ').filter(Boolean).length));
		measure();
		const watcher = new ResizeObserver(measure);
		watcher.observe(grid);
		return () => watcher.disconnect();
	}, [saved.look]);
	const [copiedGroup, setCopiedGroup] = useState(false);
	const copyGroup = () => {
		groupUrl(picked.map(({ character }) => character), window.location.href)
			.then(link => navigator.clipboard.writeText(link))
			.then(
				() => {
					setCopiedGroup(true);
					setAddNote('The link is a snapshot: after changes, share it again.');
				},
				() => setAddNote('The browser did not allow copying.'),
			);
	};
	const [loaded, setLoaded] = useState<Record<string, GameData>>({});
	useEffect(() => {
		let current = true;
		for (const { character } of chosen) {
			const spec = specOf(character);
			if (loaded[spec.id]) continue;
			loadGameData(spec).then(
				data => current && setLoaded(old => ({ ...old, [spec.id]: data })),
				() => undefined,
			);
		}
		return () => {
			current = false;
		};
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [specIds]);

	const members = useMemo<GroupMember[]>(
		() =>
			chosen.flatMap(({ character, index }) => {
				const spec = specOf(character);
				const base = loaded[spec.id];
				if (!base) return [];
				const filter = (character.content ? normalFilter(character.content) : null) ?? DEFAULT_FILTER;
				return [{ index, label: characterLabel(character, index, spec), options: { character, spec, filter, data: dataFor(base, character.fight, filter.ignoredSets, filter.hiddenEnchants) } }];
			}),
		// eslint-disable-next-line react-hooks/exhaustive-deps
		[roster, out.join(','), loaded],
	);
	// The dungeons below level 60: low for every build in the group, so no build's level-60 dungeon is taken for one.
	const lowKeys = useMemo(() => {
		const catalogs = Object.values(loaded).map(data => contentCatalog(data, undefined));
		const high = new Set(catalogs.flatMap(catalog => catalog.dungeons.map(dungeon => dungeon.key)));
		return new Set(catalogs.flatMap(catalog => catalog.lowDungeonKeys).filter(key => !high.has(key)));
	}, [loaded]);
	const everyDungeon = useMemo(() => sortGroup(groupFarm(members, saved.scope), saved.sort), [members, saved.scope, saved.sort]);
	const lowCount = everyDungeon.filter(dungeon => lowKeys.has(dungeon.key)).length;
	const dungeons = saved.noLow ? everyDungeon.filter(dungeon => !lowKeys.has(dungeon.key)) : everyDungeon;
	// How many dungeons there would be with every upgrade counted: so "planned only" can say what it leaves out.
	const allCount = useMemo(() => (saved.scope === 'plan' ? groupFarm(members, 'any').length : 0), [members, saved.scope]);
	const waiting = members.length < chosen.length;
	const mixed = new Set(members.map(member => member.options.spec.role === 'healer')).size > 1;

	const got = (member: GroupMember, slotIndex: number, item: Item) => {
		const before = roster.characters[member.index];
		setUndo({ text: `${item.name} is now equipped on ${member.label}.`, index: member.index, before });
		onRosterChange({ ...roster, characters: roster.characters.map((character, index) => (index === member.index ? withDrop(character, slotIndex, item) : character)) });
	};
	const toggle = (key: string) =>
		setOpen(old => {
			const next = new Set(old);
			if (!next.delete(key)) next.add(key);
			return next;
		});

	/** The bosses of a dungeon with their drops and who wants each. */
	const bossList = (dungeon: GroupDungeon) => (
								<div className="group-bosses">
								{dungeon.bosses.map(boss => (
									<div key={boss.name} className="group-boss">
										<h3>{boss.name}</h3>
										<ul className="plain-list">
											{boss.items.map(({ item, wants }) => (
												<li key={item.id} className="group-item">
													<a href={wowheadItemUrl(item.id)} data-wowhead={wowheadData('item', item.id)} target="_blank" rel="noreferrer" className="group-item-name">
														<ItemIcon icon={item.icon} quality={item.quality} small />
														<span className={`quality-${item.quality}`}>{item.name}</span>
													</a>
													{wants.length > 1 && <span className="group-contested">{wants.length} want it</span>}
													<span className="group-wants">
														{wants.map((want, order) => (
															<span key={want.member.index} className={`group-want${order === 0 && wants.length > 1 ? ' group-want-first' : ''}${!want.planned && saved.scope === 'plan' ? ' group-want-extra' : ''}`}>
																<span className="group-want-name">{want.member.label}</span> <span className="num group-want-gain">{gain(want.delta)}</span>
																<span className="group-want-tags">
																{want.planned && <span className="badge badge-plan group-tag-planned" title="In this character's plan">planned</span>}
																{want.best ? (
																	<span className="badge badge-plan group-tag-bis" title="Nothing in the game is better for this character in that slot">BiS</span>
																) : (
																	<span className="badge badge-plan group-tag-upgrade" title={`Better than what this character wears, but not their best option: the ${ordinal(want.rank)} best upgrade for that slot`}>alternative, {ordinal(want.rank)} best</span>
																)}
																</span>
																<button className="button button-small" disabled={checking} onClick={event => {
																		cheerBurst(event.currentTarget);
																		got(want.member, want.slotIndex, item);
																	}} title={`${item.name} dropped for ${want.member.label}: equip it and take it out of the plan`}>
																	Got it
																</button>
															</span>
														))}
													</span>
												</li>
											))}
										</ul>
									</div>
								))}
								</div>
	);

	return (
		<section className="panel group-farm" aria-labelledby="group-farm">
			<h2 id="group-farm">
				Farm plan for the group
				{NEW_LAYOUT && (
					<Help label="How to build the group">
						Tick your own character, then add your friends: have them press "Copy character link" under "Check gear" and send you what it copies; paste it here. Friends are kept on this page only and get no tile among
						your characters. Their later changes need a new copy: nothing is synced.
					</Help>
				)}
			</h2>
			{!NEW_LAYOUT && (
				<p className="hint">
					Tick your own character, then add your friends: have them press "Copy character link" under "Check gear" and send you what it copies; paste it here. Friends are kept on this page only and get no tile among your
					characters. Their later changes need a new copy: nothing is synced.
				</p>
			)}
			{(
				<div className="group-tabs" role="tablist" aria-label="Your groups">
					{many.groups.map((g, i) =>
						i === many.at && renaming ? (
							<form
								key={i}
								className="group-tab group-tab-on"
								onSubmit={event => {
									event.preventDefault();
									setRenaming(false);
								}}>
								<GroupSign />
								<input
									autoFocus
									value={g.name}
									maxLength={40}
									aria-label="Name of the group"
									onChange={event => saveMany({ ...many, groups: many.groups.map((other, k) => (k === i ? { ...other, name: event.target.value } : other)) })}
									onBlur={() => setRenaming(false)}
								/>
							</form>
						) : (
							<button key={i} type="button" role="tab" aria-selected={i === many.at} className={i === many.at ? 'group-tab group-tab-on' : 'group-tab'} onClick={() => saveMany({ ...many, at: i })} title={i === many.at ? undefined : `Open ${g.name}`}>
								<GroupSign />
								<span>{g.name.trim() || `Group ${i + 1}`}</span>
								<span className="group-tab-count num">{g.members.filter(m => m < roster.characters.length).length}</span>
							</button>
						),
					)}
					<button
						type="button"
						className="group-tab group-tab-new"
						title="A new, empty group: your open character is in it, add friends to it from there"
						onClick={() => saveMany({ groups: [...many.groups, { name: `Group ${many.groups.length + 1}`, members: [roster.active] }], at: many.groups.length })}>
						+ New group
					</button>
					<span className="group-tab-tools">
						<button type="button" className="link" onClick={() => setRenaming(true)}>
							Rename
						</button>
						{many.groups.length > 1 && (
							<button
								type="button"
								className="link link-danger"
								title="Deletes this group. The characters stay saved and can be ticked in another group."
								onClick={() => saveMany({ groups: many.groups.filter((_, i) => i !== many.at), at: Math.max(0, many.at - 1) })}>
								Delete group
							</button>
						)}
					</span>
				</div>
			)}
			<form
				className="group-add"
				onSubmit={event => {
					event.preventDefault();
					const friend = characterFromShareText(pasted);
					if (friend) {
						onRosterChange({ ...addCharacter(roster, { ...friend, name: friend.name ?? 'Shared character', friend: true }), active: roster.active });
						joinGroup(roster.characters.length, 1);
						setPasted('');
						setAddNote(`${friend.name ?? 'The character'} was added to the group.`);
						return;
					}
					// Not one character: perhaps a whole group.
					groupFromShareText(pasted).then(group => {
						if (!group) return setAddNote('That is not a character or a group copied from this site.');
						const { roster: next, added } = addGroup(roster, group);
						onRosterChange(next);
						joinGroup(roster.characters.length, added);
						setPasted('');
						setAddNote(added ? `${added} character${added === 1 ? '' : 's'} added to the group.` : 'Everyone in that group is already here.');
					});
				}}
			>
				<input type="text" value={pasted} onChange={event => setPasted(event.target.value)} placeholder="Paste a friend's character or a group link" aria-label="A friend's copied character or a group link" />
				<button className="button" type="submit" disabled={!pasted.trim()}>
					Add to the group
				</button>
				{mine && (
					<button className="button" type="button" onClick={copyMine} title="Copies your open character with its equipped and planned gear, to send to your group.">
						{copiedMine ? 'Copied: send it to your group' : `Copy my character (${mineLabel})`}
					</button>
				)}
				{picked.length > 1 && (
					<button className="button" type="button" onClick={copyGroup} title="One link with everyone ticked below, each with equipped and planned gear. Whoever opens it gets the whole group.">
						{copiedGroup ? 'Copied: one link for the whole group' : `Share the whole group (${picked.length})`}
					</button>
				)}
				{addNote && <span className="hint" role="status">{addNote}</span>}
			</form>
			{(
				[
					['Your characters', false],
					['Friends', true],
				] as const
			).map(([title, friends]) => {
				const rows = roster.characters.map((character, index) => ({ character, index })).filter(({ character }) => Boolean(character.friend) === friends);
				if (friends && rows.length === 0) return null;
				return (
					<fieldset key={title} className="group-members">
						<legend>{title}</legend>
						{rows.map(({ character, index }) => {
							const spec = specOf(character);
							return (
								<span key={index} className="group-member">
									<label className="check">
										<input type="checkbox" checked={!out.includes(index)} onChange={event => setIn(index, event.target.checked)} />
										{characterLabel(character, index, spec)} <span className="slot-source">{spec.name}</span>
									</label>
									{friends ? (
										<>
											<button className="link" title="Gives this character a tile among your own, to open and edit it" onClick={() => onRosterChange({ ...roster, characters: roster.characters.map((c, i) => (i === index ? { ...c, friend: undefined } : c)) })}>
												make it mine
											</button>
											<button
												className="link link-danger"
												title="Removes this friend from this browser"
												onClick={() => {
													onRosterChange(removeAt(roster, index));
													change({ out: saved.out.filter(i => i !== index).map(i => (i > index ? i - 1 : i)) });
												}}>
												remove
											</button>
										</>
									) : (
										index !== roster.active && (
											<button className="link" title="Keeps this character for the group only: its tile among your characters goes away" onClick={() => onRosterChange({ ...roster, characters: roster.characters.map((c, i) => (i === index ? { ...c, friend: true } : c)) })}>
												it is a friend's
											</button>
										)
									)}
								</span>
							);
						})}
					</fieldset>
				);
			})}
			{picked.length > MOST && <p className="hint">Only the first {MOST} ticked characters are counted.</p>}
			<div className="group-switches">
				<div className="farm-order" role="group" aria-label="What counts as wanted">
					<span className="slot-source">Count</span>
					<button className="button button-small" aria-pressed={saved.scope === 'plan'} onClick={() => change({ scope: 'plan' })}>
						Planned items only
					</button>
					<button className="button button-small" aria-pressed={saved.scope === 'any'} onClick={() => change({ scope: 'any' })}>
						Every upgrade
					</button>
				</div>
				<div className="farm-order" role="group" aria-label="Order of the dungeons">
					<span className="slot-source">
						Sort by
						{NEW_LAYOUT && mixed && <Help label="How the totals count">The group has healers and damage dealers: a healer's gain is healing per second, the others' damage per second. The totals add both.</Help>}
					</span>
					<button className="button button-small" aria-pressed={saved.sort === 'total'} onClick={() => change({ sort: 'total' })}>
						Total gain
					</button>
					<button className="button button-small" aria-pressed={saved.sort === 'people'} onClick={() => change({ sort: 'people' })}>
						People who need something
					</button>
				</div>
				<div className="farm-order" role="group" aria-label="How the dungeons are shown">
					<span className="slot-source">View</span>
					<button className="button button-small" aria-pressed={saved.look === 'cards'} onClick={() => change({ look: 'cards' })}>
						Cards
					</button>
					<button className="button button-small" aria-pressed={saved.look === 'list'} onClick={() => change({ look: 'list' })}>
						List
					</button>
				</div>
				<label className="check group-low" title="Leaves the dungeons below level 60 out of the list: Deadmines to Maraudon.">
					<input type="checkbox" checked={saved.noLow === true} onChange={event => change({ noLow: event.target.checked })} />
					Hide low-level dungeons{lowCount > 0 ? ` (${lowCount})` : ''}
				</label>
			</div>
			{undo && (
				<p className="undo-toast" role="status">
					{undo.text}{' '}
					<button
						className="link"
						onClick={() => {
							onRosterChange({ ...roster, characters: roster.characters.map((character, index) => (index === undo.index ? undo.before : character)) });
							setUndo(null);
						}}>
						Undo
					</button>
				</p>
			)}
			{mixed && !NEW_LAYOUT && <p className="hint">The group has healers and damage dealers: a healer's gain is healing per second, the others' damage per second. The totals add both.</p>}
			{waiting && <p className="hint">Loading the item data of the group's builds…</p>}
			{!waiting && members.length === 0 && <p className="farm-empty">Tick at least one character.</p>}
			{!waiting && members.length > 0 && dungeons.length === 0 && (
				<p className="farm-empty">{saved.scope === 'plan' ? 'Nobody in the group has a dungeon drop in their plan. Switch to "Every upgrade", or build the plans first.' : 'No dungeon has an upgrade for anybody in the group.'}</p>
			)}
			{saved.scope === 'plan' && dungeons.length > 0 && allCount > dungeons.length && (
				<p className="hint group-scope-note">
					Showing the {dungeons.length} dungeon{dungeons.length === 1 ? '' : 's'} with planned items. {allCount - dungeons.length} more hold upgrades nobody has planned.{' '}
					<button className="link" onClick={() => change({ scope: 'any' })}>
						Show every upgrade
					</button>
				</p>
			)}
			<ol ref={gridRef} className={`plain-list group-dungeons group-dungeons-${saved.look}`}>
				{dungeons.map((dungeon, rank) => {
					const isOpen = open.has(dungeon.key);
					// Every drop once, biggest gain first: the row of icons on the card.
					const byItem = new Map<number, { item: Item; best: number; people: number; who: string }>();
					for (const boss of dungeon.bosses)
						for (const { item, wants } of boss.items) {
							const known = byItem.get(item.id);
							const best = Math.max(...wants.map(want => want.delta));
							if (!known || best > known.best) byItem.set(item.id, { item, best, people: wants.length, who: wants.map(want => `${want.member.label} ${gain(want.delta)}`).join(', ') });
						}
					const strip = [...byItem.values()].sort((x, y) => y.best - x.best);
					const shown = strip.slice(0, saved.look === 'cards' ? 6 : 12);
					// In the card view the details of an open card go below its row, full width, so the cards keep their order.
					const rowEnd = saved.look === 'cards' && (rank % cols === cols - 1 || rank === dungeons.length - 1);
					const rowStart = rank - (rank % cols);
					const details = rowEnd ? dungeons.slice(rowStart, rank + 1).filter(other => open.has(other.key)) : [];
					return (
						<Fragment key={dungeon.key}>
						<li className={`group-dungeon${rank === 0 ? ' group-dungeon-top' : ''}${isOpen ? ' group-dungeon-open' : ''}`}>
							<button className="group-dungeon-head" aria-expanded={isOpen} onClick={() => toggle(dungeon.key)} title={isOpen ? 'Hide the bosses and who wants what' : 'Show the bosses and who wants what'}>
								<DungeonIcon icons={(DUNGEON_ICONS as unknown as Record<string, string[] | undefined>)[dungeon.key.split(':')[0]] ?? []} />
								<span className="group-dungeon-title">
									<strong className="dungeon-name">{dungeon.name}</strong>
									<span className="group-people">
										{dungeon.people} of {members.length} need something
									</span>
								</span>
							</button>
							<span className="group-prio" title={saved.sort === 'total' ? 'Ranked by what the group gains in total' : 'Ranked by how many of the group gain something'}>
								<strong className="num">{rank + 1}</strong>
								<span>Priority</span>
							</span>
							<ul className="plain-list group-strip">
								{shown.map(({ item, best, people, who }) => (
									<li key={item.id} title={who}>
										<a href={wowheadItemUrl(item.id)} data-wowhead={wowheadData('item', item.id)} target="_blank" rel="noreferrer" aria-label={`${item.name}, ${gain(best)}${people > 1 ? `, ${people} want it` : ''}`}>
											<ItemIcon icon={item.icon} quality={item.quality} small />
											{people > 1 && <span className="group-strip-count num" title={`${people} want it`}>{people}</span>}
										</a>
										<span className="num delta-up">{gain(best)}</span>
									</li>
								))}
								{strip.length > shown.length && <li className="group-strip-more">+{strip.length - shown.length}</li>}
							</ul>
							<div className="group-dungeon-numbers">
								<span>
									<strong className="num delta-up">{gain(dungeon.total)}</strong>
									<span className="group-people">for the group</span>
								</span>
								<span>
									<strong className="num delta-up">{gain(strip[0]?.best ?? 0)}</strong>
									<span className="group-people">best drop</span>
								</span>
								<button className="button button-small group-open" aria-expanded={isOpen} onClick={() => toggle(dungeon.key)}>
									{isOpen ? 'Close' : 'Who wants what'} <span aria-hidden="true">{isOpen ? '▴' : '▾'}</span>
								</button>
							</div>
							<ul className="plain-list group-split" aria-label="What each of the group gains here">
								{members
									.filter(member => dungeon.perMember.has(member.index))
									.sort((x, y) => dungeon.perMember.get(y.index)! - dungeon.perMember.get(x.index)!)
									.map(member => (
										<li key={member.index}>
											{member.label} <span className="num delta-up">{gain(dungeon.perMember.get(member.index)!)}</span>
										</li>
									))}
							</ul>
							{isOpen && saved.look === 'list' && bossList(dungeon)}
						</li>
						{details.map(other => (
							<li key={`${other.key}-detail`} className="group-detail">
								<header>
									<h3>{other.name}: who wants what</h3>
									<button className="link" onClick={() => toggle(other.key)}>
										Close
									</button>
								</header>
								{bossList(other)}
							</li>
						))}
						</Fragment>
					);
				})}
			</ol>
		</section>
	);
}
