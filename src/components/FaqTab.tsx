import { type ReactNode, useState } from 'react';

/** The layout of 26 Nov (first tried on Dev): the pages in their new order. The answers that name pages follow it there. */
const NEW_LAYOUT = true;
const REPO = 'https://github.com/DM15001/forever-gear-planner';

interface Question {
	q: string;
	a: ReactNode;
}

/** Questions and answers about the planner, in groups. Kept by hand: change it when the site changes. */
const GROUPS: { title: string; questions: Question[] }[] = [
	{
		title: 'What it is',
		questions: [
			{
				q: 'Can I skip a boss or compare a cheaper DPS plan?',
				a: <p>In Build plan, open Compare DPS alternatives. Combine limits, then compare the resulting set with your current plan. Each result is one search, not a guaranteed best set. Use this gear replaces your plan only. The extra filters are temporary, so a later rebuild or simulator check can choose different items. Changing the character or leaving the page clears comparisons.</p>,
			},
			{
				q: 'What does this site do?',
				a: (
					<>
						<p>It plans gear for a WoW Forever character. You bring the character, it shows which items are better than what you wear, where they come from, and which dungeons are worth running, alone or as a group.</p>
						<p>The numbers come from the WoWSims simulator, which runs inside your browser. For the same character and settings, "Simulate" here gives the same result as wowsims.com.</p>
					</>
				),
			},
			{
				q: 'Who is it for?',
				a: <p>Level 60 characters gearing up for raids, and in the first raids: dungeons, quests, crafting, reputation and world drops, plus the loot of the open raids once you switch them on. Every class has at least one damage build, priests have healing builds too, and warriors have a first tank build as a Beta. The other tanks and healers are not covered yet.</p>,
			},
			{
				q: 'Does it cost anything, and do I need an account?',
				a: <p>No and no. There is no login and no server. It is a fan project, not affiliated with or endorsed by Blizzard.</p>,
			},
		],
	},
	{
		title: 'How to use it',
		questions: [
			{
				q: 'How do I start?',
				a: (
					<ol>
						<li>On the start page, paste your character: an export from wowsims.com or a link somebody copied from this site. No export at hand? Load the WoWSims preset for your build and change the items by clicking the slots.</li>
						<li>Pick your build under "Check gear". Talents, consumables and buffs follow the build; change them with the "Sim setup" button in the simulator card on "Build plan".</li>
						{NEW_LAYOUT ? (
							<>
								<li>Open "Content Selection" and go through the list: switch on the dungeons, reputations, sets, PvP and other sources you play. The plan is built from that and rebuilt on every change. Under "Enchants" you can switch off enchants that are too dear for you; the plan is then made without them. "Hide" next to an enchant on Build plan does the same for that one.</li>
								<li>"Customize" is optional: it lists the better items for each slot with the gain in front, to pick single ones yourself. What you pick is locked: a note says so, with "Undo" and "Unlock" right in it.</li>
								<li>Open "Build plan": your planned gear, with enchants and professions in the same panel. "Check the plan with the simulator" tests it with real simulations and keeps your locked picks.</li>
								<li>"Farm it" shows how to get the plan, sorted by dungeon. Press "Got it" when an item drops.</li>
							</>
						) : (
							<>
								<li>Open "Build plan". Say what content you do and it fills every slot with the best set for it; "Reset to the automatic plan" does it again. Enchants and professions are a section at the bottom of that page.</li>
								<li>"Customize" lists the better items for each slot with the gain in front, to pick single ones yourself. What you pick there overrides the plan.</li>
								<li>"Farm it" sorts the planned items by dungeon.</li>
							</>
						)}
					</ol>
				),
			},
			{
				q: 'What do the tabs do?',
				a: (
					<ul>
						{NEW_LAYOUT ? (
							<>
								<li><strong>Check gear</strong>: what you wear, your build, talents and the link to copy your character.</li>
								<li><strong>Content Selection</strong>: what counts for the plan: dungeons, reputations, sets, PvP, quests, crafting, drops, vendors, and which enchants the plan may use.</li>
								<li><strong>Customize</strong>: every better item per slot with its gain, to pick single ones yourself. Optional.</li>
								<li><strong>Build plan</strong>: your planned gear slot by slot, the simulation and the check with the simulator, enchants and professions.</li>
								<li><strong>Farm it</strong>: how to get your plan and where the upgrades drop, best dungeon first.</li>
							</>
						) : (
							<>
								<li><strong>Character</strong>: what you wear, your build, talents and the link to copy your character.</li>
								<li><strong>Plan</strong>: your plan slot by slot, what to count (dungeons, crafting, set bonuses) and the simulation.</li>
								<li><strong>Upgrades</strong>: every better item per slot, with source and gain.</li>
								<li><strong>Enchants &amp; professions</strong>: the best enchant per slot and what your professions add.</li>
								<li><strong>Farm it</strong>: where your planned items drop, best dungeon first.</li>
							</>
						)}
						<li><strong>Group up</strong>: the same for several characters at once, with who wants which drop.</li>
						<li><strong>Sim setup</strong>: talents, rotation, consumables, buffs, the fight.</li>
						<li><strong>News</strong>: what changed in WoW Forever and in WoWSims, and items the simulator cannot value yet.</li>
					</ul>
				),
			},
			{
				q: 'How do I plan with friends?',
				a: (
					<>
						<p>Everyone presses "Copy character (equipped + planned gear)" under "Check gear" and sends what it copies. Paste each one into the box on "Group up". You can keep several groups there: each has its own name and members, and "New group" starts one with your open character in it. Or one person collects everybody and presses "Share the whole group": that link carries all of them.</p>
						<p>Nothing is synced. A link is a snapshot of the moment it was copied; after changes, copy it again.</p>
					</>
				),
			},
			{
				q: 'Can one character have several gear sets?',
				a: <p>Yes, as presets. Under Build on "Check gear", "Create preset" makes a copy of the open preset under a name of your choice: one for fire, one for frost, one against beasts. Each has its own build, worn gear and plan. Switch there or in the menu at the top of the gear panes at the side. A new item you equip in one preset is not equipped in the others.</p>,
			},
			{
				q: 'What do "planned", "BiS" and "upgrade" mean under "Group up"?',
				a: <p>"planned": the item is in that character's plan. "BiS": nothing in the game is better for that character in that slot. "upgrade": better than what they wear, but not their best option.</p>,
			},
		],
	},
	{
		title: 'The numbers',
		questions: [
			{
				q: 'Where do the DPS numbers come from?',
				a: (
					<>
						<p>From two places, and it matters which one you are looking at.</p>
						<ul>
							<li><strong>Simulate</strong> runs the real WoWSims simulator on your exact character. This is the number to trust.</li>
							<li><strong>The lists</strong> (Customize, Farm it, Group up) use values measured in advance: stat weights per build, plus a measured value for every item effect, set bonus and weapon. They are estimates, good for ranking, not exact for your character.</li>
						</ul>
						<p>When it counts, press "Check the top 5 with the simulator" in a slot, or simulate your plan.</p>
					</>
				),
			},
			{
				q: 'Why does a list say an item is better and the simulator says it is not?',
				a: <p>The list values are measured on the build's standard gear, once a night. Your gear is different, and caps (hit, for example) or set bonuses shift what a stat is worth. Small differences in the lists are noise; the simulator decides.</p>,
			},
			{
				q: 'Why does the first simulation take longer?',
				a: 'The first run downloads the simulator, about 6 MB. After that your browser keeps it and every run starts at once.',
			},
			{
				q: 'How current is it?',
				a: <p>The site looks for a new WoWSims version every half hour and takes it over together with WoWSims' own presets. The measurements for the lists follow: after an update only the builds it touches are measured again (a change to one class takes minutes, a change to the shared rules a few hours), and once a night everything is. The note above each list says from when its numbers are.</p>,
			},
			{
				q: 'How are healers handled?',
				a: <p>Healers get healing per second instead of DPS, for the healing situation you pick. Prayer of Mending is worked out by hand, because the simulator cannot cast it yet; its row is marked as an estimate.</p>,
			},
			{
				q: 'How are tanks handled?',
				a: (
					<>
						<p>
							One tank build so far, as a Beta: Warrior, Protection. It is planned and simulated in threat per second (TPS), not damage; the simulator shows the damage beside it. The plan goes for the most threat that still holds a set of survival requirements, and does not pay for defensive stats
							past them. A one-hander and a shield are always planned.
						</p>
						<ul>
							<li><strong>The requirements</strong> are under "Content Selection": Stamina, armor and block value on gear, and if you want them Defense, hit, expertise and health with raid buffs. Four profiles (Lean, Standard, Safe, Raid gear) set the numbers; every single one can be changed, switched off, or made hard.</li>
							<li><strong>Where the numbers come from:</strong> what the top Protection Warriors wore on main-tank kills on Warcraft Logs (15 December 2026). Their health at the pull, with raid buffs, was 9,200 to 11,200. They come from well-geared raids with good healers: a lower bound that worked for them, not a safe value for progression.</li>
							<li><strong>Raid gear</strong> asks for more than most of those tanks have (the upper quarter, plus 331 Defense). Most of them still wear pre-raid sets; raid drops carry more stats, so a plan from raid drops can keep more health in reserve.</li>
							<li><strong>Hard or not:</strong> a hard requirement is never traded away. A requirement that is not hard costs a heavy penalty when missed, so the plan still fills it in nearly every case.</li>
							<li><strong>What it costs:</strong> a button plans once with and once without each requirement and shows the threat given up, for example what 331 Defense costs.</li>
							<li><strong>Shield Block and "being uncrushable":</strong> in those logs, with Shield Block up the boss's swings were blocked 65%, dodged, parried or missed 30%, and landed as a plain hit 5%; crushing blows and crits all but vanished. Without it, 49% were plain hits, 7% crushing and 4% crits. Shield Block was up 64% of the time in the middle.</li>
							<li><strong>Set bonuses:</strong> the plain stats of a set bonus count for the requirements: two pieces of Battleplate of Glory add 7 Defense, four add 12 expertise rating. What a bonus is worth in threat is measured by the simulator, like an item effect.</li>
							<li><strong>What the Beta leaves out:</strong> a choice between most threat and most damage, and a number for avoidance on the character. Item effects, set bonuses and weapons are measured in threat with the nightly runs; until a piece has been measured it carries the "sim it" mark.</li>
						</ul>
					</>
				),
			},
		],
	},
	{
		title: 'Where the data comes from',
		questions: [
			{
				q: 'Which sources does the site use?',
				a: (
					<ul>
						<li><strong>Items, stats, sets, enchants, the simulator itself</strong>: <a href="https://github.com/wowsims/forever">WoWSims Forever</a>.</li>
						<li><strong>Where items drop</strong>: <a href="https://github.com/Hoizame/AtlasLootClassic">AtlasLootClassic</a> and <a href="https://www.curseforge.com/wow/addons/atlasloot-forever">AtlasLoot Classic Forever</a> and AtlasLoot Continued (by Okrah and Lag), drop chances and guide picks from <a href="https://www.wowhead.com/forever">Wowhead</a>, and a hand-kept list for what those miss.</li>
						<li><strong>Icons</strong>: Blizzard's and Wowhead's image servers. Item tooltips are Wowhead's.</li>
						<li><strong>News</strong>: written by hand from official posts and the WoWSims changes, with links.</li>
					</ul>
				),
			},
			{
				q: 'An item is missing or its source is wrong. What now?',
				a: (
					<>
						<p>First check {NEW_LAYOUT ? '"Content Selection"' : '"What content do you do?" on "Build plan"'}: items with no known source and items not in the game yet are switched off by default, and a hidden item stays hidden until you bring it back there. Class-only items show only for that class.</p>
						<p>If the source really is unknown or wrong: next to such items there is a link "know where it drops?", which opens a filled-in report. Or write an <a href={`${REPO}/issues`}>issue</a>.</p>
					</>
				),
			},
		],
	},
	{
		title: 'The limits',
		questions: [
			{
				q: 'What can the site not do?',
				a: (
					<ul>
						<li><strong>Some icons are stand-ins.</strong> WoWSims has no icon yet for a few hundred new items. They show the icon of an item of the same name, or a common one of their slot, until the real one arrives.</li>
						<li><strong>Raid data is still filling up.</strong> Onyxia's Lair, Barrow Deeps and Hyjal Summit can be switched on under {NEW_LAYOUT ? '"Content Selection"' : '"What content do you do?"'}; they are off by default. The rings of The Watchers count only with Barrow Deeps switched on, because that reputation is gained inside the raid. Every boss has one rare piece of item level 75 that drops a few percent of the time; "Rare boss drops" under Raids plans without them. Bosses come from the AtlasLoot addon. About half of the loot of the two new raids has no known boss yet: it sits under its own switch, "New raid loot, not placed yet", and the farm list cannot tell you where to go for it. The later raids are listed greyed out.</li>
						<li><strong>No tanks.</strong> There is no number for survival.</li>
						<li><strong>One target, one standard fight</strong> unless you change it with "Sim setup" in the simulator card on "Build plan". Movement, mistakes and your group's real buffs are not in it.</li>
						<li><strong>Some item effects are unknown.</strong> Where WoWSims has no trigger rate for an effect, the item is left out instead of guessed. "News" lists them under "On the radar".</li>
						<li><strong>Some sources are unknown.</strong> Forever has new items nobody has documented yet.</li>
						<li><strong>Drop chances are Wowhead's</strong> and can be off for Forever.</li>
						<li><strong>It cannot read your character from the game.</strong> You paste an export.</li>
					</ul>
				),
			},
			{
				q: 'Is the simulator always right?',
				a: <p>It is as right as WoWSims is. Forever is new, and WoWSims changes several times a day. A number can move from one day to the next without your gear changing.</p>,
			},
		],
	},
	{
		title: 'Your data',
		questions: [
			{
				q: 'Where are my characters saved?',
				a: (
					<>
						<p>Only in this browser, on this device. Nothing is sent anywhere. Another browser or device starts empty, and clearing the browser's site data deletes them.</p>
						<p>To keep a copy or move a character, use "Copy character" and keep the link: opening it adds the character again.</p>
					</>
				),
			},
			{
				q: 'What is in a share link?',
				a: <p>The character and everything its plan was made with: name, race, build, talents, professions, worn and planned gear with enchants, locked slots, your Content Selection (dungeons, raids, reputations, hidden items and enchants), the enemy you picked and your changes on Sim setup. Whoever opens it sees the same plan for the same reasons. Only the settings of a WoWSims export (rotation and so on) are too long for a link. Nothing is stored on a server: the link is the data.</p>,
			},
		],
	},
];

const slug = (title: string) => `faq-${title.toLowerCase().replace(/[^a-z]+/g, '-')}`;
/** The plain words of an answer, to search in. */
const textOf = (node: ReactNode): string => {
	if (typeof node === 'string' || typeof node === 'number') return String(node);
	if (Array.isArray(node)) return node.map(textOf).join(' ');
	if (node && typeof node === 'object' && 'props' in node) return textOf((node as { props: { children?: ReactNode } }).props.children);
	return '';
};

/** Everything a new visitor asks: what the planner does, how to use it, where its numbers and data come from, and where it stops. All answers are open; the topics at the side jump, the box filters. */
export function FaqTab() {
	const [search, setSearch] = useState('');
	const words = search.toLowerCase().split(/\s+/).filter(Boolean);
	const groups = GROUPS.map(group => ({ ...group, questions: group.questions.filter(({ q, a }) => words.every(word => `${q} ${textOf(a)}`.toLowerCase().includes(word))) })).filter(group => group.questions.length > 0);
	return (
		<section className="panel faq" aria-labelledby="faq">
			<h2 id="faq">Questions and answers</h2>
			<p className="hint">What the planner does, how to use it, where the numbers come from and where it stops.</p>
			<div className="faq-layout">
				<nav className="faq-topics" aria-label="Topics">
					<input type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Search the answers" aria-label="Search the answers" />
					{groups.map(group => (
						<a key={group.title} href={`#${slug(group.title)}`} onClick={event => {
								event.preventDefault();
								document.getElementById(slug(group.title))?.scrollIntoView({ behavior: 'smooth', block: 'start' });
							}}>
							{group.title}
						</a>
					))}
				</nav>
				<div>
					{groups.length === 0 && <p className="farm-empty">No answer mentions that. Try another word.</p>}
					{groups.map(group => (
						<div key={group.title} id={slug(group.title)} className="faq-group">
							<h3>{group.title}</h3>
							{group.questions.map(({ q, a }) => (
								<article key={q} className="faq-item">
									<h4>{q}</h4>
									<div className="faq-answer">{a}</div>
								</article>
							))}
						</div>
					))}
					<p className="hint">
						Something missing here? <a href={`${REPO}/issues`}>Ask on GitHub</a>.
					</p>
				</div>
			</div>
		</section>
	);
}
