// The figures that cheer beside the Live/Dev switch. Drawings only: no state, no logic.
// Moved out of src/App.tsx unchanged.
import { ICON_SOURCES } from './ItemIcon';

/** The site owner's dwarf as a cartoon: chain coif, long red beard, white tabard, big gauntlets, trousers on again. He rides a white tiger seen from the side, striding to the right with its head up, under a purple and gold saddle cloth. Sunglasses on, a smoke in the mouth, one finger for the world and the other hand pointing up at the Live/Dev switch. Drawn here; the tiger is an own drawing of the animal, not a copy of a game model. */
export function CheerDwarf() {
	return (
		<svg className="cheer-dwarf" viewBox="0 0 260 240" width="260" height="240" aria-hidden="true">
			<defs>
				<linearGradient id="cheer-gold" x1="0" y1="0" x2="0" y2="1">
					<stop offset="0" stopColor="#fff6b0" />
					<stop offset="0.45" stopColor="#ffd100" />
					<stop offset="0.55" stopColor="#c98a00" />
					<stop offset="1" stopColor="#ffe45c" />
				</linearGradient>
				<clipPath id="cheer-plate">
					<rect x="22" y="196" width="136" height="34" rx="8" />
				</clipPath>
				<radialGradient id="cheer-frost" cx="0.5" cy="0.5" r="0.5">
					<stop offset="0" stopColor="#bfe9ff" stopOpacity="0.55" />
					<stop offset="1" stopColor="#bfe9ff" stopOpacity="0" />
				</radialGradient>
			</defs>
			{/* the white tiger from the side, striding right. Back to front: a cold glow, the tail, the far legs, the body, neck and head, the near legs, the saddle cloth */}
			<ellipse className="cheer-bling cheer-bling-2" cx="130" cy="168" rx="124" ry="34" fill="url(#cheer-frost)" />
			<path d="M52 126 Q20 126 20 98 Q20 78 36 76" fill="none" stroke="#f6f4ee" strokeWidth="10" strokeLinecap="round" />
			<path d="M40 121 l2 9 M27 116 l-6 7 M16 102 l9 1 M18 88 l8 4" stroke="#17171c" strokeWidth="3.2" strokeLinecap="round" />
			<path d="M36 76 q6 -1 8 3" fill="none" stroke="#17171c" strokeWidth="10" strokeLinecap="round" />
			{/* far legs, a shade darker */}
			<path d="M88 148 L98 168 L92 186" fill="none" stroke="#dfe3e6" strokeWidth="15" strokeLinecap="round" strokeLinejoin="round" />
			<path d="M164 148 L156 170 L158 186" fill="none" stroke="#dfe3e6" strokeWidth="14" strokeLinecap="round" strokeLinejoin="round" />
			<ellipse cx="97" cy="189" rx="12" ry="5.5" fill="#dfe3e6" />
			<ellipse cx="164" cy="189" rx="12" ry="5.5" fill="#dfe3e6" />
			<path d="M92 160 l8 -2 M90 174 l8 0 M152 162 l8 2 M152 176 l8 0" stroke="#17171c" strokeWidth="2.6" strokeLinecap="round" />
			{/* body: deep chest, lean belly, strong haunch */}
			<path d="M48 132 Q48 112 78 112 L160 110 Q188 108 194 128 Q198 148 178 160 Q150 152 120 154 Q96 156 80 162 Q46 162 48 132 Z" fill="#f6f4ee" stroke="#cfd4d8" strokeWidth="1" strokeLinejoin="round" />
			<path d="M58 118 q8 8 6 20 M70 114 q8 10 5 24 M82 113 q7 10 5 22 M156 112 q-5 10 -1 22 M168 112 q-5 10 0 22 M180 116 q-4 8 0 18 M60 150 q8 -2 14 2 M172 150 q6 -4 12 -2" fill="none" stroke="#17171c" strokeWidth="3.4" strokeLinecap="round" />
			{/* neck and head, held high */}
			<path d="M166 112 Q186 96 198 78 L226 104 Q206 122 194 136 Z" fill="#f6f4ee" stroke="#cfd4d8" strokeWidth="1" strokeLinejoin="round" />
			<path d="M180 104 l10 8 M188 94 l10 9" stroke="#17171c" strokeWidth="3.2" strokeLinecap="round" />
			<path d="M196 110 L190 122 L200 120 L198 132 L208 126 L210 136 L218 126 Z" fill="#ffffff" stroke="#cfd4d8" strokeWidth="1" strokeLinejoin="round" />
			<path d="M200 70 Q198 54 210 58 Q216 62 216 72 Z" fill="#f6f4ee" stroke="#17171c" strokeWidth="2" strokeLinejoin="round" />
			<path d="M203 69 Q202 61 208 62 Q212 64 212 70 Z" fill="#f0b6c0" />
			<path d="M196 84 Q196 66 214 66 Q228 66 234 78 L246 84 Q252 88 250 96 L248 104 Q244 112 232 112 L214 114 Q196 110 196 84 Z" fill="#ffffff" stroke="#cfd4d8" strokeWidth="1" strokeLinejoin="round" />
			<path d="M206 68 l2 9 M214 66 l1 9 M222 68 l-1 8 M200 92 l9 2 M200 101 l9 0" stroke="#17171c" strokeWidth="2.8" strokeLinecap="round" />
			<path d="M220 86 Q227 80 234 86 Q227 90 220 86 Z" fill="#7fe0ff" stroke="#17171c" strokeWidth="1.6" strokeLinejoin="round" />
			<ellipse cx="228" cy="85.5" rx="1.3" ry="2.6" fill="#0a0908" />
			<path d="M217 82 Q227 77 237 84" fill="none" stroke="#17171c" strokeWidth="2.4" strokeLinecap="round" />
			<path d="M244 85 Q251 86 250 92 L245 92 Z" fill="#e58a9a" stroke="#17171c" strokeWidth="1" strokeLinejoin="round" />
			<path d="M248 96 Q240 104 230 102" fill="none" stroke="#17171c" strokeWidth="1.6" strokeLinecap="round" />
			<path d="M240 104 l2 5 l2 -5" fill="#ffffff" stroke="#9aa3ad" strokeWidth="0.8" strokeLinejoin="round" />
			<path d="M238 96 H222 M238 99 L224 103" stroke="#9aa3ad" strokeWidth="0.9" strokeLinecap="round" />
			{/* near legs, mid-stride */}
			<path d="M68 146 L56 166 L66 186" fill="none" stroke="#f6f4ee" strokeWidth="17" strokeLinecap="round" strokeLinejoin="round" />
			<path d="M180 146 L194 166 L198 186" fill="none" stroke="#f6f4ee" strokeWidth="16" strokeLinecap="round" strokeLinejoin="round" />
			<ellipse cx="72" cy="189" rx="14" ry="6" fill="#ffffff" stroke="#cfd4d8" strokeWidth="1" />
			<ellipse cx="205" cy="189" rx="14" ry="6" fill="#ffffff" stroke="#cfd4d8" strokeWidth="1" />
			<path d="M66 190 v3 M72 191 v3 M78 190 v3 M199 190 v3 M205 191 v3 M211 190 v3" stroke="#9aa3ad" strokeWidth="1.3" strokeLinecap="round" />
			<path d="M54 158 l9 3 M52 170 l9 -1 M58 180 l8 -2 M186 158 l9 -3 M192 170 l9 -1 M192 180 l9 0" stroke="#17171c" strokeWidth="2.8" strokeLinecap="round" />
			{/* saddle cloth with tassels, and the girth */}
			<path d="M122 150 V160" stroke="#3a2414" strokeWidth="5" strokeLinecap="round" />
			<path d="M92 110 Q120 104 150 108 L154 142 Q122 150 90 144 Z" fill="#4a1f70" stroke="url(#cheer-gold)" strokeWidth="2.5" strokeLinejoin="round" />
			<path d="M97 115 Q120 110 146 113 L149 138 Q122 144 95 139 Z" fill="none" stroke="#ffd100" strokeWidth="1" strokeDasharray="1.5 3" />
			<path d="M122 120 l6 7 l-6 7 l-6 -7 Z" fill="url(#cheer-gold)" stroke="#8f6d1c" strokeWidth="1" />
			<path d="M96 145 v7 M106 147 v7 M138 147 v7 M148 144 v7" stroke="url(#cheer-gold)" strokeWidth="2.2" strokeLinecap="round" />
			{/* the rider, a size smaller so the two fit */}
			<g transform="translate(64.2 0) scale(0.62)">
			{/* fur coat, worn open */}
			<path d="M40 96 Q24 140 38 176 L64 176 L64 100 Z M140 96 Q156 140 142 176 L116 176 L116 100 Z" fill="#5b2a86" />
			<path d="M40 96 Q24 140 38 176 M140 96 Q156 140 142 176 M38 176 H64 M116 176 H142" fill="none" stroke="#f7f3ea" strokeWidth="9" strokeLinecap="round" />
			<path d="M33 120 l3 2 M31 144 l3 2 M35 164 l3 1 M147 120 l-3 2 M149 144 l-3 2 M145 164 l-3 1 M48 176 l2 2 M130 176 l2 2" stroke="#1a1203" strokeWidth="2.4" strokeLinecap="round" />
			{/* arm pointing up at the switch */}
			<g className="cheer-point">
				<path d="M118 104 L146 62" stroke="#c9895f" strokeWidth="15" strokeLinecap="round" />
				<path d="M140 72 L152 50" stroke="#5f6f66" strokeWidth="21" strokeLinecap="round" />
				<path d="M134 74 L150 82" stroke="#8a9a90" strokeWidth="4" strokeLinecap="round" />
				<circle cx="154" cy="45" r="11" fill="#6f8076" />
				<path d="M158 38 L168 14" stroke="#6f8076" strokeWidth="8" strokeLinecap="round" />
			</g>
			{/* the other arm: one finger up */}
			<g className="cheer-finger">
				<path d="M62 104 L36 84" stroke="#c9895f" strokeWidth="15" strokeLinecap="round" />
				<path d="M40 88 L28 70" stroke="#5f6f66" strokeWidth="21" strokeLinecap="round" />
				<path d="M30 90 L46 78" stroke="#8a9a90" strokeWidth="4" strokeLinecap="round" />
				<rect x="10" y="46" width="30" height="22" rx="8" fill="#6f8076" />
				<path d="M25 50 L25 22" stroke="#6f8076" strokeWidth="8" strokeLinecap="round" />
				<path d="M16 50 V46 M34 50 V46" stroke="#4f5d55" strokeWidth="2" strokeLinecap="round" />
			</g>
			{/* shoulder pads, mail, tabard, belt */}
			<ellipse cx="54" cy="98" rx="23" ry="14" fill="#f7f3ea" />
			<ellipse cx="126" cy="98" rx="23" ry="14" fill="#f7f3ea" />
			<path d="M42 94 l3 3 M54 90 l2 4 M64 98 l3 2 M48 104 l3 1 M116 98 l-3 2 M126 90 l-2 4 M138 94 l-3 3 M132 104 l-3 1" stroke="#1a1203" strokeWidth="2.4" strokeLinecap="round" />
			<rect x="58" y="92" width="64" height="64" rx="16" fill="#8d949c" />
			<path d="M68 92 H112 V148 Q90 160 68 148 Z" fill="#f4f1e8" stroke="#d6a52c" strokeWidth="3" />
			<path d="M80 108 L90 118 L100 108 L96 124 L90 130 L84 124 Z" fill="#3a3a44" />
			<rect x="58" y="132" width="64" height="11" rx="4" fill="#d6a52c" />
			<circle cx="74" cy="137.5" r="3.5" fill="#5fc4e8" />
			<circle cx="90" cy="137.5" r="4.5" fill="#5fc4e8" />
			<circle cx="106" cy="137.5" r="3.5" fill="#5fc4e8" />
			{/* head, chain coif */}
			<circle cx="90" cy="60" r="28" fill="#dba77e" />
			<path d="M60 64 Q56 22 90 22 Q124 22 120 64 L112 58 Q112 40 90 40 Q68 40 68 58 Z" fill="#9aa3ad" />
			<path d="M68 34 H112 M64 42 H74 M106 42 H116 M62 50 H70 M110 50 H118 M74 28 H106" stroke="#6d7680" strokeWidth="2" strokeDasharray="2 3" strokeLinecap="round" />
			{/* beard, braids, moustache */}
			<path d="M64 66 Q58 120 90 142 Q122 120 116 66 Q104 82 90 82 Q76 82 64 66 Z" fill="#b5531f" />
			<path d="M78 100 L74 138 M102 100 L106 138" stroke="#8f3d14" strokeWidth="7" strokeLinecap="round" />
			<path d="M72 112 H80 M71 122 H79 M100 112 H108 M101 122 H109" stroke="#d6a52c" strokeWidth="3" strokeLinecap="round" />
			<path d="M90 74 Q76 72 64 86 Q78 90 90 80 Q102 90 116 86 Q104 72 90 74 Z" fill="#cf6a2a" />
			<ellipse cx="90" cy="70" rx="7" ry="6" fill="#c98f66" />
			{/* gold chain with a medallion */}
			<path d="M66 92 Q90 150 114 92" fill="none" stroke="url(#cheer-gold)" strokeWidth="5" strokeDasharray="5 2.5" strokeLinecap="round" />
			<circle cx="90" cy="124" r="12" fill="url(#cheer-gold)" stroke="#8f6d1c" strokeWidth="2" />
			<text x="90" y="129.5" textAnchor="middle" fontFamily="Georgia, serif" fontWeight="700" fontSize="16" fill="#3b1560">
				1
			</text>
			{/* wide hat with a leopard band and a feather */}
			<path d="M112 20 Q128 -2 118 -8 Q104 2 106 20 Z" fill="#e8455a" />
			<path d="M110 20 Q118 6 117 -6" fill="none" stroke="#ffd7dc" strokeWidth="1.5" strokeLinecap="round" />
			<ellipse cx="90" cy="36" rx="48" ry="9" fill="#4a1f70" />
			<path d="M66 36 Q62 4 90 4 Q118 4 114 36 Q90 42 66 36 Z" fill="#6a329c" />
			<path d="M66 27 Q90 34 114 27 L114 36 Q90 42 66 36 Z" fill="#e2a93a" />
			<path d="M72 32 l3 1 M82 35 l3 0.5 M93 36 l3 0 M103 34 l3 -0.5 M110 31 l2 -0.5" stroke="#3a2414" strokeWidth="3" strokeLinecap="round" />
			<ellipse cx="90" cy="38" rx="48" ry="7" fill="none" stroke="#ffd100" strokeWidth="1.5" />
			{/* rings */}
			<path d="M21 36 H29" stroke="url(#cheer-gold)" strokeWidth="5" strokeLinecap="round" />
			<circle cx="25" cy="36" r="2.5" fill="#7fe0ff" />
			{/* sunglasses */}
			<path d="M64 52 H116" stroke="#0a0908" strokeWidth="3" />
			<path d="M66 52 H87 V60 Q87 68 77 68 Q66 68 66 60 Z" fill="#0a0908" />
			<path d="M93 52 H114 V60 Q114 68 103 68 Q93 68 93 60 Z" fill="#0a0908" />
			<path d="M70 56 L78 56 M97 56 L105 56" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" opacity="0.65" />
			<path d="M66 52 H87 V60 Q87 68 77 68 Q66 68 66 60 Z M93 52 H114 V60 Q114 68 103 68 Q93 68 93 60 Z M64 52 H116" fill="none" stroke="url(#cheer-gold)" strokeWidth="1.6" />
			{/* a big one: fat cone, twisted tip, glowing end, smoke */}
			<path d="M94 83 L100 91 L150 106 L152 90 Z" fill="#f4f1e8" stroke="#cfc8b4" strokeWidth="1" strokeLinejoin="round" />
			<path d="M112 90 L113 95 M124 91 L125 99 M136 92 L137 102" stroke="#cfc8b4" strokeWidth="1.2" strokeLinecap="round" />
			<path d="M146 89 L152 90 L150 106 L144 104 Z" fill="#ff7a1a" />
			<path d="M150 91 L151 104" stroke="#ffd100" strokeWidth="2" strokeLinecap="round" />
			<circle className="cheer-smoke cheer-smoke-1" cx="158" cy="94" r="7" fill="#cfd4d8" />
			<circle className="cheer-smoke cheer-smoke-2" cx="161" cy="92" r="9" fill="#cfd4d8" />
			<circle className="cheer-smoke cheer-smoke-3" cx="157" cy="93" r="6" fill="#cfd4d8" />
			<circle className="cheer-smoke cheer-smoke-2" cx="164" cy="96" r="5" fill="#e3e6e8" />
			</g>
			{/* trousers on: the near leg over the saddle cloth, boot in a gold stirrup */}
			<path d="M118 100 L138 118 L132 142" fill="none" stroke="#7a5a3c" strokeWidth="13" strokeLinecap="round" strokeLinejoin="round" />
			<path d="M126 110 l8 8 M134 124 l-2 10" fill="none" stroke="#5c4229" strokeWidth="1.8" strokeLinecap="round" />
			<path d="M124 132 V150 H146" fill="none" stroke="url(#cheer-gold)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
			<path d="M124 140 Q124 152 138 152 H148 Q152 152 150 146 Q146 140 138 140 Z" fill="#8a7fb8" />
			<g transform="translate(40 0)">
			{/* name plate, as loud as it gets */}
			<path d="M10 204 L22 213 L10 222 H170 L158 213 L170 204 Z" fill="#8f6d1c" />
			<rect x="22" y="196" width="136" height="34" rx="8" fill="#3b1560" stroke="url(#cheer-gold)" strokeWidth="4" />
			<rect x="27" y="201" width="126" height="24" rx="5" fill="none" stroke="#ffd100" strokeWidth="1" strokeDasharray="1.5 3" />
			<text x="90" y="221" textAnchor="middle" fontFamily="Cinzel, Georgia, serif" fontWeight="700" fontStyle="italic" fontSize="23" letterSpacing="1" fill="url(#cheer-gold)" stroke="#5a3d00" strokeWidth="0.8" paintOrder="stroke">
				Bogdan
			</text>
			<g clipPath="url(#cheer-plate)">
				<path className="cheer-shine" d="M0 190 L14 190 L-2 236 L-16 236 Z" fill="#ffffff" opacity="0.55" />
			</g>
			<path d="M22 208 l5 5 l-5 5 l-5 -5 Z M158 208 l5 5 l-5 5 l-5 -5 Z" fill="#bff3ff" stroke="#5fc4e8" strokeWidth="1" />
			{/* bling */}
			<path className="cheer-bling cheer-bling-1" d="M36 186 l2 6 l6 2 l-6 2 l-2 6 l-2 -6 l-6 -2 l6 -2 Z" fill="#fff6b0" />
			<path className="cheer-bling cheer-bling-2" d="M150 182 l2 6 l6 2 l-6 2 l-2 6 l-2 -6 l-6 -2 l6 -2 Z" fill="#fff6b0" />
			<path className="cheer-bling cheer-bling-3" d="M90 108 l1.5 5 l5 1.5 l-5 1.5 l-1.5 5 l-1.5 -5 l-5 -1.5 l5 -1.5 Z" fill="#ffffff" />
			<path className="cheer-bling cheer-bling-2" d="M60 14 l1.5 5 l5 1.5 l-5 1.5 l-1.5 5 l-1.5 -5 l-5 -1.5 l5 -1.5 Z" fill="#fff6b0" />
			</g>
		</svg>
	);
}

/** Bogdan's friends, drawn in his style: Larry, a gnome holy priest (she) under a far too big backpack, hauls Afly, a warlock in a purple robe who would rather be carried, along on a rope. Afly's succubus pushes from behind. All are the owner's own characters. */
export function CheerFriends() {
	return (
		<svg className="cheer-friends" viewBox="-26 0 326 240" width="326" height="240" aria-hidden="true">
			{/* Afly: in a wheelchair, arms crossed, towed along */}
			{/* Afly's demon pushes from behind: horns, small wings, a tail, and no enthusiasm */}
			<g className="cheer-pusher">
				<path d="M2 150 Q-10 132 4 120 Q4 134 14 138 Z" fill="#7a2340" />
				<path d="M20 146 Q10 122 26 112 Q24 128 32 138 Z" fill="#8f2a4b" />
				<path d="M10 176 Q-6 186 2 198 l4 -6 l3 6 l2 -7" fill="none" stroke="#b03a5f" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
				<path d="M10 178 L6 198 M22 178 L26 198" stroke="#d98aa0" strokeWidth="7" strokeLinecap="round" />
				<ellipse cx="4" cy="200" rx="7" ry="4" fill="#23232b" />
				<ellipse cx="28" cy="200" rx="7" ry="4" fill="#23232b" />
				<path d="M6 146 Q4 182 16 184 Q28 182 28 146 Q17 140 6 146 Z" fill="#23232b" />
				<path d="M8 160 H27" stroke="#b03a5f" strokeWidth="3" />
				<path d="M22 152 L34 122" stroke="#d98aa0" strokeWidth="7" strokeLinecap="round" />
				<circle cx="34" cy="120" r="4.5" fill="#d98aa0" />
				<path d="M4 122 Q0 104 16 104 Q32 104 30 122 L30 140 Q26 142 26 132 L8 132 Q8 142 2 140 Z" fill="#3a1220" />
				<circle cx="16" cy="124" r="13" fill="#d98aa0" />
				<path d="M5 122 Q6 108 16 110 Q27 108 28 122 Q22 114 16 116 Q10 114 5 122 Z" fill="#3a1220" />
				<path d="M7 112 Q2 102 8 96 Q8 104 12 108 Z M25 112 Q30 102 24 96 Q24 104 20 108 Z" fill="#e9e4d2" />
				<path d="M9 124 l6 2 M24 124 l-6 2" stroke="#23232b" strokeWidth="2" strokeLinecap="round" />
				<circle cx="12" cy="127.5" r="1.6" fill="#ffd100" />
				<circle cx="21" cy="127.5" r="1.6" fill="#ffd100" />
				<path d="M13 133 q3 -2 6 0" fill="none" stroke="#7a2340" strokeWidth="1.8" strokeLinecap="round" />
			</g>
			{/* the soul shards he keeps losing: a trail on the ground behind him */}
			<g><g transform="translate(-18 200) rotate(70) scale(1.0)"><path d="M0 -7 L3.5 -2.5 L2.5 6 L-2.5 6 L-3.5 -2.5 Z" fill="#a45cff" stroke="#4a1f8a" strokeWidth="1" strokeLinejoin="round" /><path d="M0 -7 L0 6 M-3.5 -2.5 L3.5 -2.5" stroke="#d9bcff" strokeWidth="0.7" opacity="0.8" /><path d="M-1.8 -2 L-1.2 4" stroke="#ffffff" strokeWidth="0.9" strokeLinecap="round" opacity="0.8" /></g></g>
			<g><g transform="translate(-6 202) rotate(-60) scale(0.9)"><path d="M0 -7 L3.5 -2.5 L2.5 6 L-2.5 6 L-3.5 -2.5 Z" fill="#a45cff" stroke="#4a1f8a" strokeWidth="1" strokeLinejoin="round" /><path d="M0 -7 L0 6 M-3.5 -2.5 L3.5 -2.5" stroke="#d9bcff" strokeWidth="0.7" opacity="0.8" /><path d="M-1.8 -2 L-1.2 4" stroke="#ffffff" strokeWidth="0.9" strokeLinecap="round" opacity="0.8" /></g></g>
			<g><g transform="translate(36 202) rotate(80) scale(1.0)"><path d="M0 -7 L3.5 -2.5 L2.5 6 L-2.5 6 L-3.5 -2.5 Z" fill="#a45cff" stroke="#4a1f8a" strokeWidth="1" strokeLinejoin="round" /><path d="M0 -7 L0 6 M-3.5 -2.5 L3.5 -2.5" stroke="#d9bcff" strokeWidth="0.7" opacity="0.8" /><path d="M-1.8 -2 L-1.2 4" stroke="#ffffff" strokeWidth="0.9" strokeLinecap="round" opacity="0.8" /></g></g>
			<g><g transform="translate(46 200) rotate(-75) scale(0.85)"><path d="M0 -7 L3.5 -2.5 L2.5 6 L-2.5 6 L-3.5 -2.5 Z" fill="#a45cff" stroke="#4a1f8a" strokeWidth="1" strokeLinejoin="round" /><path d="M0 -7 L0 6 M-3.5 -2.5 L3.5 -2.5" stroke="#d9bcff" strokeWidth="0.7" opacity="0.8" /><path d="M-1.8 -2 L-1.2 4" stroke="#ffffff" strokeWidth="0.9" strokeLinecap="round" opacity="0.8" /></g></g>
			<g><g transform="translate(-22 193) rotate(20) scale(0.7)"><path d="M0 -7 L3.5 -2.5 L2.5 6 L-2.5 6 L-3.5 -2.5 Z" fill="#a45cff" stroke="#4a1f8a" strokeWidth="1" strokeLinejoin="round" /><path d="M0 -7 L0 6 M-3.5 -2.5 L3.5 -2.5" stroke="#d9bcff" strokeWidth="0.7" opacity="0.8" /><path d="M-1.8 -2 L-1.2 4" stroke="#ffffff" strokeWidth="0.9" strokeLinecap="round" opacity="0.8" /></g></g>
			<g className="cheer-dragged">
				{/* the wheelchair: back, handle, seat */}
				<path d="M40 112 L44 178 H108 M40 112 H30" fill="none" stroke="#8d949c" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
				<path d="M44 150 H56" stroke="#8d949c" strokeWidth="4" strokeLinecap="round" />
				<g transform="translate(4 -14)">
				<path d="M48 150 Q46 186 70 188 Q94 186 92 150 Q70 138 48 150 Z" fill="#6a329c" />
				<path d="M60 146 L70 162 L80 146" fill="none" stroke="#d6a52c" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
				{/* medium-length black hair, behind the head */}
				<path d="M42 132 Q36 92 68 92 Q100 92 94 132 L96 152 Q88 158 86 148 L50 148 Q48 158 40 152 Z" fill="#17131c" />
				<circle cx="68" cy="124" r="20" fill="#f0d2bd" />
				<path d="M48 122 Q50 100 68 102 Q88 100 88 122 Q80 108 68 112 Q58 106 48 122 Z" fill="#17131c" />
				{/* very, very high: red eyes, heavy lids, bags under them, eyeliner on top */}
				<ellipse cx="60" cy="126" rx="5.5" ry="4.5" fill="#ff8f8f" />
				<ellipse cx="78" cy="126" rx="5.5" ry="4.5" fill="#ff8f8f" />
				<path d="M55.5 127 l3 -1 M56.5 129 l2.5 -0.5 M64.5 127 l-2.5 -0.5 M73.5 127 l3 -1 M74.5 129 l2.5 -0.5 M82.5 127 l-2.5 -0.5" stroke="#e0364a" strokeWidth="0.8" strokeLinecap="round" />
				<circle cx="60.5" cy="128" r="2.4" fill="#5b2a86" />
				<circle cx="78.5" cy="128" r="2.4" fill="#5b2a86" />
				<circle cx="60.5" cy="128" r="1.5" fill="#0a0908" />
				<circle cx="78.5" cy="128" r="1.5" fill="#0a0908" />
				<path d="M54 126 Q54 120 60 120 Q66 120 66 126 Q60 124 54 126 Z M72 126 Q72 120 78 120 Q84 120 84 126 Q78 124 72 126 Z" fill="#e3bfa8" />
				<path d="M54 126 Q60 124 66 126 M72 126 Q78 124 84 126 L87 123.5" fill="none" stroke="#0a0908" strokeWidth="2.2" strokeLinecap="round" />
				<path d="M54 126 L51 123.5" stroke="#0a0908" strokeWidth="2.2" strokeLinecap="round" />
				<path d="M55 132.5 Q60 135 65 132.5 M73 132.5 Q78 135 83 132.5" fill="none" stroke="#c99a8c" strokeWidth="1.4" strokeLinecap="round" />
				{/* in agony: brows pulled up in the middle, a crease between them, teeth clenched in a crooked grimace */}
				<path d="M53 121.5 Q58 118.5 65.8 115.8 M85 121.5 Q80 118.5 72.2 115.8" fill="none" stroke="#17131c" strokeWidth="2.2" strokeLinecap="round" />
				<path d="M68 117.5 L67.5 121.5 M70.5 117.5 L70.8 121" stroke="#c99a8c" strokeWidth="1" strokeLinecap="round" />
				<g transform="translate(69 139) scale(0.82) rotate(-4) translate(-69 -138.5)">
				<path d="M59.5 135 Q69 131.5 78.5 135 Q80.5 139.5 77.5 143 Q69 140.5 60.5 143 Q57.5 139.5 59.5 135 Z" fill="#4a1420" stroke="#8a3d4f" strokeWidth="1.4" strokeLinejoin="round" />
				<path d="M61 136 Q69 133.5 77 136 Q78 139.3 76.5 141.5 Q69 139.5 61.5 141.5 Q60 139.3 61 136 Z" fill="#f4efe2" />
				<path d="M60.8 138.6 Q69 136.6 77.4 138.6 M64 135.2 L64.3 141 M67.3 134.6 L67.4 140.3 M70.7 134.6 L70.6 140.3 M74 135.2 L73.8 141" fill="none" stroke="#b9ad98" strokeWidth="0.7" />
				</g>
				<path d="M58.5 135 Q57 138.5 59 142.5 M79.5 134 Q81 137.5 79 141.5" fill="none" stroke="#c99a8c" strokeWidth="1" strokeLinecap="round" />
				{/* crossed arms */}
				<path d="M48 162 Q70 176 90 164" fill="none" stroke="#4a1f70" strokeWidth="11" strokeLinecap="round" />
				<path d="M50 172 Q70 160 90 170" fill="none" stroke="#5b2a86" strokeWidth="11" strokeLinecap="round" />
				<circle cx="91" cy="165" r="5.5" fill="#f0d2bd" />
				<circle cx="49" cy="172" r="5.5" fill="#f0d2bd" />
				</g>
				{/* legs bent, feet on the footrest */}
				<path d="M62 166 L106 168" stroke="#6a329c" strokeWidth="17" strokeLinecap="round" />
				<path d="M108 168 L110 188" stroke="#5b2a86" strokeWidth="14" strokeLinecap="round" />
				<ellipse cx="116" cy="192" rx="9" ry="5" fill="#2a1840" />
				{/* soul shards piled in his lap */}
				<g><g transform="translate(76 158) rotate(-25) scale(1.1)"><path d="M0 -7 L3.5 -2.5 L2.5 6 L-2.5 6 L-3.5 -2.5 Z" fill="#a45cff" stroke="#4a1f8a" strokeWidth="1" strokeLinejoin="round" /><path d="M0 -7 L0 6 M-3.5 -2.5 L3.5 -2.5" stroke="#d9bcff" strokeWidth="0.7" opacity="0.8" /><path d="M-1.8 -2 L-1.2 4" stroke="#ffffff" strokeWidth="0.9" strokeLinecap="round" opacity="0.8" /></g></g>
				<g><g transform="translate(86 156) rotate(10) scale(1.2)"><path d="M0 -7 L3.5 -2.5 L2.5 6 L-2.5 6 L-3.5 -2.5 Z" fill="#a45cff" stroke="#4a1f8a" strokeWidth="1" strokeLinejoin="round" /><path d="M0 -7 L0 6 M-3.5 -2.5 L3.5 -2.5" stroke="#d9bcff" strokeWidth="0.7" opacity="0.8" /><path d="M-1.8 -2 L-1.2 4" stroke="#ffffff" strokeWidth="0.9" strokeLinecap="round" opacity="0.8" /></g></g>
				<g><g transform="translate(96 159) rotate(35) scale(1.0)"><path d="M0 -7 L3.5 -2.5 L2.5 6 L-2.5 6 L-3.5 -2.5 Z" fill="#a45cff" stroke="#4a1f8a" strokeWidth="1" strokeLinejoin="round" /><path d="M0 -7 L0 6 M-3.5 -2.5 L3.5 -2.5" stroke="#d9bcff" strokeWidth="0.7" opacity="0.8" /><path d="M-1.8 -2 L-1.2 4" stroke="#ffffff" strokeWidth="0.9" strokeLinecap="round" opacity="0.8" /></g></g>
				<g><g transform="translate(81 151) rotate(-5) scale(1.0)"><path d="M0 -7 L3.5 -2.5 L2.5 6 L-2.5 6 L-3.5 -2.5 Z" fill="#a45cff" stroke="#4a1f8a" strokeWidth="1" strokeLinejoin="round" /><path d="M0 -7 L0 6 M-3.5 -2.5 L3.5 -2.5" stroke="#d9bcff" strokeWidth="0.7" opacity="0.8" /><path d="M-1.8 -2 L-1.2 4" stroke="#ffffff" strokeWidth="0.9" strokeLinecap="round" opacity="0.8" /></g></g>
				<g><g transform="translate(91 150) rotate(20) scale(0.9)"><path d="M0 -7 L3.5 -2.5 L2.5 6 L-2.5 6 L-3.5 -2.5 Z" fill="#a45cff" stroke="#4a1f8a" strokeWidth="1" strokeLinejoin="round" /><path d="M0 -7 L0 6 M-3.5 -2.5 L3.5 -2.5" stroke="#d9bcff" strokeWidth="0.7" opacity="0.8" /><path d="M-1.8 -2 L-1.2 4" stroke="#ffffff" strokeWidth="0.9" strokeLinecap="round" opacity="0.8" /></g></g>
				<g><g transform="translate(102 154) rotate(-30) scale(0.85)"><path d="M0 -7 L3.5 -2.5 L2.5 6 L-2.5 6 L-3.5 -2.5 Z" fill="#a45cff" stroke="#4a1f8a" strokeWidth="1" strokeLinejoin="round" /><path d="M0 -7 L0 6 M-3.5 -2.5 L3.5 -2.5" stroke="#d9bcff" strokeWidth="0.7" opacity="0.8" /><path d="M-1.8 -2 L-1.2 4" stroke="#ffffff" strokeWidth="0.9" strokeLinecap="round" opacity="0.8" /></g></g>
				<path d="M104 196 H126 M108 178 L112 194" fill="none" stroke="#8d949c" strokeWidth="4" strokeLinecap="round" />
				{/* a bag taped under the seat, with a hemp leaf on it so nobody misses it */}
				<path d="M80 180 q-4 20 8 23 q16 3 16 -11 l-2 -12 Z" fill="#e8f3ea" fillOpacity="0.7" stroke="#cfd4d8" strokeWidth="1.2" />
				<path d="M84 196 q4 4 10 3 q6 -1 8 -5" fill="none" stroke="#4f9a3a" strokeWidth="3" strokeLinecap="round" opacity="0.7" />
				<g transform="translate(92 195)" fill="#3fae2a" stroke="#1f6b16" strokeWidth="0.7" strokeLinejoin="round">
					<path d="M0 0 Q2.2 -4.8 0 -9.5 Q-2.2 -4.8 0 0 Z" transform="rotate(0)" />
					<path d="M0 0 Q2.2 -4.0 0 -8.0 Q-2.2 -4.0 0 0 Z" transform="rotate(-38)" />
					<path d="M0 0 Q2.2 -4.0 0 -8.0 Q-2.2 -4.0 0 0 Z" transform="rotate(38)" />
					<path d="M0 0 Q2.2 -3.0 0 -6.0 Q-2.2 -3.0 0 0 Z" transform="rotate(-75)" />
					<path d="M0 0 Q2.2 -3.0 0 -6.0 Q-2.2 -3.0 0 0 Z" transform="rotate(75)" />
					<path d="M0 0 Q2.2 -1.8 0 -3.5 Q-2.2 -1.8 0 0 Z" transform="rotate(255)" />
					<path d="M0 0 Q2.2 -1.8 0 -3.5 Q-2.2 -1.8 0 0 Z" transform="rotate(105)" />
					<path d="M0 0 V4" fill="none" strokeWidth="1.2" strokeLinecap="round" />
				</g>
				<rect x="78" y="176" width="26" height="6" rx="1" fill="#cfd4d8" opacity="0.9" transform="rotate(-6 91 179)" />
				{/* two more on their way down */}
				<g className="cheer-coin cheer-coin-1"><g transform="translate(44 170) rotate(-40) scale(0.9)"><path d="M0 -7 L3.5 -2.5 L2.5 6 L-2.5 6 L-3.5 -2.5 Z" fill="#a45cff" stroke="#4a1f8a" strokeWidth="1" strokeLinejoin="round" /><path d="M0 -7 L0 6 M-3.5 -2.5 L3.5 -2.5" stroke="#d9bcff" strokeWidth="0.7" opacity="0.8" /><path d="M-1.8 -2 L-1.2 4" stroke="#ffffff" strokeWidth="0.9" strokeLinecap="round" opacity="0.8" /></g></g>
				<g className="cheer-coin cheer-coin-3"><g transform="translate(34 160) rotate(25) scale(0.8)"><path d="M0 -7 L3.5 -2.5 L2.5 6 L-2.5 6 L-3.5 -2.5 Z" fill="#a45cff" stroke="#4a1f8a" strokeWidth="1" strokeLinejoin="round" /><path d="M0 -7 L0 6 M-3.5 -2.5 L3.5 -2.5" stroke="#d9bcff" strokeWidth="0.7" opacity="0.8" /><path d="M-1.8 -2 L-1.2 4" stroke="#ffffff" strokeWidth="0.9" strokeLinecap="round" opacity="0.8" /></g></g>
				{/* wheels */}
				<circle cx="58" cy="178" r="21" fill="none" stroke="#23232b" strokeWidth="6" />
				<circle cx="58" cy="178" r="16.5" fill="none" stroke="#8d949c" strokeWidth="2" />
				<path d="M58 161 V195 M41 178 H75 M46 166 L70 190 M70 166 L46 190" stroke="#8d949c" strokeWidth="1.6" />
				<circle cx="58" cy="178" r="4" fill="#d6a52c" />
				<circle cx="110" cy="195" r="5" fill="#23232b" stroke="#8d949c" strokeWidth="2" />
				{/* a small green flame, because warlock */}
				<path className="cheer-bling cheer-bling-2" d="M100 118 q-6 -10 2 -18 q0 8 6 10 q4 6 -2 10 q-4 2 -6 -2 Z" fill="#7dff6a" opacity="0.85" />
			</g>
			{/* the rope, taut */}
			<path d="M124 188 Q170 160 214 140 L240 142" fill="none" stroke="#c9a36a" strokeWidth="4" strokeLinecap="round" />
			<path d="M140 177 l3 3 M162 164 l3 3 M186 152 l3 3" stroke="#a8824a" strokeWidth="2" strokeLinecap="round" />
			{/* Larry: the backpack first, it is most of her */}
			<g className="cheer-haul">
				<g transform="translate(-34 -30) scale(1.15)">
					{/* an overstuffed adventurer's pack: things stick out of every side */}
					<path d="M170 74 L160 30" stroke="#8d949c" strokeWidth="3" strokeLinecap="round" />
					<path d="M160 30 q6 6 2 16" fill="none" stroke="#cfd4d8" strokeWidth="1.2" />
					<path d="M200 70 L206 26" stroke="#75491f" strokeWidth="4" strokeLinecap="round" />
					<path d="M196 30 Q206 18 218 30 L214 34 Q206 26 200 34 Z" fill="#8d949c" />
					<rect x="176" y="40" width="12" height="34" rx="3" fill="#f4f1e8" stroke="#cfc8b4" strokeWidth="1" transform="rotate(-8 182 57)" />
					<path d="M178 46 h8 M178 52 h8" stroke="#b8402e" strokeWidth="1.5" transform="rotate(-8 182 57)" />
					{/* bedroll strapped on top */}
					<rect x="146" y="56" width="74" height="22" rx="11" fill="#b8402e" />
					<circle cx="157" cy="67" r="7" fill="none" stroke="#8f2f22" strokeWidth="2" />
					<circle cx="157" cy="67" r="3" fill="none" stroke="#8f2f22" strokeWidth="1.5" />
					<path d="M172 56 V78 M200 56 V78" stroke="#23232b" strokeWidth="3" />
					{/* the pack itself, bulging */}
					<path d="M146 84 Q138 124 146 164 Q150 174 162 174 H208 Q220 174 222 162 Q228 122 220 84 Q214 76 204 76 H162 Q150 76 146 84 Z" fill="#5f7a4a" />
					<path d="M146 100 Q184 118 222 100 V88 Q216 76 204 76 H162 Q150 76 146 88 Z" fill="#6f8f56" />
					<path d="M170 76 V118 M198 76 V118" stroke="#23232b" strokeWidth="4" />
					<rect x="166" y="112" width="8" height="9" rx="2" fill="#d6a52c" />
					<rect x="194" y="112" width="8" height="9" rx="2" fill="#d6a52c" />
					{/* front and side pockets */}
					<rect x="160" y="128" width="48" height="36" rx="8" fill="#4d653b" />
					<path d="M160 138 H208" stroke="#3a4d2c" strokeWidth="2" />
					<rect x="180" y="134" width="8" height="8" rx="2" fill="#d6a52c" />
					<rect x="132" y="118" width="18" height="34" rx="7" fill="#4d653b" />
					{/* frying pan, rope coil and a lantern hanging off it */}
					<circle cx="226" cy="118" r="11" fill="#3a3a44" />
					<circle cx="226" cy="118" r="7.5" fill="#23232b" />
					<path d="M222 108 L214 92" stroke="#3a3a44" strokeWidth="5" strokeLinecap="round" />
					<circle cx="216" cy="150" r="10" fill="none" stroke="#c9a36a" strokeWidth="4" />
					<circle cx="216" cy="150" r="5" fill="none" stroke="#a8824a" strokeWidth="3" />
					<path d="M150 164 V176" stroke="#23232b" strokeWidth="2" />
					<rect x="144" y="176" width="12" height="15" rx="3" fill="#ffd100" stroke="#3a3a44" strokeWidth="2.5" />
					<path className="cheer-bling cheer-bling-1" d="M150 180 q3 4 0 8 q-3 -4 0 -8 Z" fill="#ff7a1a" />
					{/* a small pils looks out of the side pocket */}
					<g transform="rotate(-10 140 110)">
						<rect x="138" y="84" width="5" height="12" rx="1.5" fill="#6b3a16" />
						<rect x="137" y="81" width="7" height="4" rx="1" fill="#ffd100" />
						<path d="M134 100 Q134 94 138 94 H143 Q147 94 147 100 V124 H134 Z" fill="#6b3a16" />
						<rect x="134" y="103" width="13" height="12" fill="#f4f1e8" />
						<rect x="134" y="103" width="13" height="2.5" fill="#b8402e" />
						<text x="140.5" y="112.5" textAnchor="middle" fontFamily="Georgia, serif" fontWeight="700" fontSize="4.6" fill="#3a1f0a">
							PILS
						</text>
						<path d="M136 97 V101" stroke="#b9824a" strokeWidth="1.2" strokeLinecap="round" />
					</g>
					<rect x="131" y="116" width="20" height="36" rx="7" fill="#4d653b" />
					<path d="M131 124 H151" stroke="#3a4d2c" strokeWidth="2" />
					{/* her staff */}
					<path d="M222 62 L214 176" stroke="#d6a52c" strokeWidth="4" strokeLinecap="round" />
					<circle cx="222" cy="58" r="7" fill="#fff6b0" stroke="#d6a52c" strokeWidth="2" />
				{/* holy light behind her, and a halo */}
				<circle cx="238" cy="108" r="40" fill="#fff6b0" opacity="0.13" />
				<path d="M238 60 V44 M206 72 L196 60 M270 72 L280 60 M194 104 H180 M282 104 H296" stroke="#fff6b0" strokeWidth="3" strokeLinecap="round" opacity="0.55" />
				{/* legs, mid-stride */}
				<path d="M222 182 L210 198 M236 182 L250 196" stroke="#f2c9a8" strokeWidth="9" strokeLinecap="round" />
				<ellipse cx="206" cy="201" rx="11" ry="6" fill="#e9e4d2" />
				<ellipse cx="256" cy="199" rx="11" ry="6" fill="#e9e4d2" />
				{/* robe: white tabard with an emblem, belt, red skirt with a gold hem */}
				<path d="M212 150 Q204 188 210 192 H250 Q256 188 248 150 Z" fill="#f4f1e8" stroke="#d6a52c" strokeWidth="1.5" />
				<path d="M225 160 H235 L237 190 H223 Z" fill="#b8402e" />
				<path d="M230 170 v10 M226 174 h8" stroke="#ffd100" strokeWidth="2" strokeLinecap="round" />
				<path d="M210 184 Q230 190 250 184 L249 191 Q230 196 211 191 Z" fill="#e2a93a" />
				<path d="M212 136 Q210 158 214 160 H246 Q250 158 246 136 Q230 128 212 136 Z" fill="#f4f1e8" stroke="#d6a52c" strokeWidth="2" />
				<path d="M220 140 Q224 150 230 147 Q236 150 240 140 Q240 152 230 156 Q220 152 220 140 Z" fill="#3a3a44" />
				<path d="M222 138 Q230 133 238 138" fill="none" stroke="#d6a52c" strokeWidth="2" strokeLinecap="round" />
				<rect x="211" y="157" width="37" height="7" rx="2" fill="#23232b" />
				<rect x="225" y="156" width="10" height="9" rx="2" fill="none" stroke="#d6a52c" strokeWidth="2" />
				{/* spiked purple shoulder pads */}
				<path d="M196 138 L190 126 L202 130 L204 120 L212 130 L222 128 Q224 142 212 146 Q200 146 196 138 Z" fill="#5b3a8a" stroke="#2f1d4d" strokeWidth="1.5" strokeLinejoin="round" />
				<path d="M264 138 L270 126 L258 130 L256 120 L248 130 L238 128 Q236 142 248 146 Q260 146 264 138 Z" fill="#5b3a8a" stroke="#2f1d4d" strokeWidth="1.5" strokeLinejoin="round" />
				{/* strap, one hand on the rope, the other holding a ball of holy light */}
				<path d="M218 134 Q214 150 216 160" fill="none" stroke="#5c3814" strokeWidth="5" strokeLinecap="round" />
				<path d="M222 148 L240 148" stroke="#f2c9a8" strokeWidth="8" strokeLinecap="round" />
				<circle cx="243" cy="148" r="6" fill="#6a4a9c" />
				<path d="M250 148 L266 160" stroke="#f2c9a8" strokeWidth="8" strokeLinecap="round" />
				<circle className="cheer-bling cheer-bling-2" cx="272" cy="164" r="15" fill="#fff6b0" opacity="0.35" />
				<circle cx="272" cy="164" r="9" fill="#fff9d6" opacity="0.8" />
				<circle cx="272" cy="164" r="5" fill="#ffffff" />
				{/* head: big, as gnomes have them; brown hair parted in the middle, ponytail, earrings */}
				<path d="M216 92 Q184 80 172 108 Q172 124 184 118 Q188 104 212 108 Z" fill="#8a4b22" />
				<circle cx="206" cy="98" r="4.5" fill="#d6a52c" />
				<path d="M214 112 l-10 -5 l8 11 Z M262 112 l10 -5 l-8 11 Z" fill="#f2c9a8" />
				<circle cx="207" cy="117" r="3" fill="none" stroke="#9fd8ff" strokeWidth="2" />
				<circle cx="269" cy="117" r="3" fill="none" stroke="#9fd8ff" strokeWidth="2" />
				<circle cx="238" cy="110" r="24" fill="#f2c9a8" />
				<path d="M212 114 Q206 78 238 78 Q270 78 264 114 Q264 98 240 87 L238 84 L236 87 Q212 98 212 114 Z" fill="#8a4b22" />
				<path d="M213 106 Q206 128 214 144 Q220 136 219 112 Z M263 106 Q270 128 262 144 Q256 136 257 112 Z" fill="#8a4b22" />
				<path d="M238 84 Q230 80 222 84 M238 84 Q246 80 254 84" fill="none" stroke="#a9632f" strokeWidth="1.5" strokeLinecap="round" />
				<ellipse cx="238" cy="72" rx="19" ry="5.5" fill="none" stroke="#ffd100" strokeWidth="3.5" />
				<ellipse cx="238" cy="72" rx="19" ry="5.5" fill="none" stroke="#fff6b0" strokeWidth="1.2" />
				{/* big light blue eyes with lashes, annoyed brows, gritted teeth */}
				<ellipse cx="228" cy="112" rx="7" ry="7.5" fill="#ffffff" />
				<ellipse cx="248" cy="112" rx="7" ry="7.5" fill="#ffffff" />
				<circle cx="229.5" cy="113" r="4.4" fill="#8fdcff" />
				<circle cx="249.5" cy="113" r="4.4" fill="#8fdcff" />
				<circle cx="230" cy="113" r="1.8" fill="#12222c" />
				<circle cx="250" cy="113" r="1.8" fill="#12222c" />
				<circle cx="231.5" cy="111" r="1.1" fill="#ffffff" />
				<circle cx="251.5" cy="111" r="1.1" fill="#ffffff" />
				<path d="M221 108 Q228 102 235 107 M241 107 Q248 102 255 108" fill="none" stroke="#3a2414" strokeWidth="1.8" strokeLinecap="round" />
				<path d="M221 108 l-4 -3 M223 106 l-2 -4 M255 108 l4 -3 M253 106 l2 -4" stroke="#3a2414" strokeWidth="1.6" strokeLinecap="round" />
				<ellipse cx="222" cy="121" rx="4.5" ry="2.5" fill="#f08a8a" opacity="0.55" />
				<ellipse cx="254" cy="121" rx="4.5" ry="2.5" fill="#f08a8a" opacity="0.55" />
				<path d="M220 101 L234 104 M256 101 L242 104" stroke="#6b3a18" strokeWidth="2.2" strokeLinecap="round" />
				<path d="M237 118 q1 2 3 1" fill="none" stroke="#d9a587" strokeWidth="1.5" strokeLinecap="round" />
				<rect x="232" y="123" width="12" height="5.5" rx="2.75" fill="#ffffff" stroke="#d2476a" strokeWidth="2.2" />
				<path d="M236 123 V128 M240 123 V128" stroke="#c9a0a8" strokeWidth="1" />
				{/* sweat */}
				<path className="cheer-bling cheer-bling-1" d="M268 92 q4 7 0 9 q-4 -2 0 -9 Z" fill="#7fd0ff" />
				<path className="cheer-bling cheer-bling-3" d="M276 108 q3 6 0 8 q-3 -2 0 -8 Z" fill="#7fd0ff" />
				</g>
			</g>
			{/* name plates */}
			<rect x="34" y="210" width="72" height="22" rx="6" fill="#3b1560" stroke="#d6a52c" strokeWidth="2.5" />
			<text x="70" y="226.5" textAnchor="middle" fontFamily="Cinzel, Georgia, serif" fontWeight="700" fontStyle="italic" fontSize="15" fill="#ffd100">
				Afly
			</text>
			<rect x="190" y="210" width="84" height="22" rx="6" fill="#3b1560" stroke="#d6a52c" strokeWidth="2.5" />
			<text x="232" y="226.5" textAnchor="middle" fontFamily="Cinzel, Georgia, serif" fontWeight="700" fontStyle="italic" fontSize="15" fill="#ffd100">
				Larry
			</text>
		</svg>
	);
}

/** Another of the owner's group, drawn to his description: a gnome with a grey full beard and grey hair standing up around a bald crown, in a dark blue robe whose pockets spill gold. A bottle of crystal water and a small raisin swirl hang at his hip; on his necklace two dice that show six on every side. */
export function CheerGnome() {
	return (
		<svg className="cheer-gnome" viewBox="0 0 170 240" width="170" height="240" aria-hidden="true">
			<defs>
				<radialGradient id="gnome-skin" cx="0.4" cy="0.3" r="0.8">
					<stop offset="0" stopColor="#ffe1c4" />
					<stop offset="0.6" stopColor="#f2c9a8" />
					<stop offset="1" stopColor="#c98f6e" />
				</radialGradient>
				<linearGradient id="gnome-robe" x1="0" y1="0" x2="1" y2="1">
					<stop offset="0" stopColor="#2f4aa8" />
					<stop offset="0.5" stopColor="#17275c" />
					<stop offset="1" stopColor="#0a1233" />
				</linearGradient>
				<linearGradient id="gnome-beard" x1="0" y1="0" x2="0" y2="1">
					<stop offset="0" stopColor="#f1f3f5" />
					<stop offset="1" stopColor="#8f97a1" />
				</linearGradient>
				<radialGradient id="gnome-arcane" cx="0.5" cy="0.5" r="0.5">
					<stop offset="0" stopColor="#ffffff" />
					<stop offset="0.35" stopColor="#c9a8ff" />
					<stop offset="1" stopColor="#6a3df0" stopOpacity="0" />
				</radialGradient>
				<filter id="gnome-glow" x="-50%" y="-50%" width="200%" height="200%">
					<feGaussianBlur stdDeviation="3" />
				</filter>
			</defs>
			{/* the spell's circle on the ground under him, and light rising from it */}
			<ellipse className="cheer-bling cheer-bling-2" cx="85" cy="198" rx="70" ry="13" fill="#7a4dff" opacity="0.35" filter="url(#gnome-glow)" />
			<ellipse cx="85" cy="198" rx="66" ry="11" fill="none" stroke="#c9a8ff" strokeWidth="2" />
			<ellipse cx="85" cy="198" rx="54" ry="8" fill="none" stroke="#e9dcff" strokeWidth="1" strokeDasharray="3 5" />
			<path d="M85 187 l4 11 l-4 11 l-4 -11 Z M19 198 l12 -3 l12 3 l-12 3 Z M127 198 l12 -3 l12 3 l-12 3 Z" fill="#c9a8ff" opacity="0.8" />
			<path className="cheer-rise cheer-rise-1" d="M30 190 v-26" stroke="#c9a8ff" strokeWidth="2" strokeLinecap="round" />
			<path className="cheer-rise cheer-rise-2" d="M140 190 v-30" stroke="#e9dcff" strokeWidth="2" strokeLinecap="round" />
			<path className="cheer-rise cheer-rise-3" d="M52 196 v-20" stroke="#e9dcff" strokeWidth="1.5" strokeLinecap="round" />
			<path className="cheer-rise cheer-rise-1" d="M118 196 v-22" stroke="#c9a8ff" strokeWidth="1.5" strokeLinecap="round" />
			{/* coins already on the floor */}
			<ellipse cx="34" cy="196" rx="8" ry="3.5" fill="#ffd100" stroke="#8f6d1c" strokeWidth="1" />
			<ellipse cx="46" cy="199" rx="8" ry="3.5" fill="#ffe45c" stroke="#8f6d1c" strokeWidth="1" />
			<ellipse cx="132" cy="198" rx="8" ry="3.5" fill="#ffd100" stroke="#8f6d1c" strokeWidth="1" />
			<ellipse cx="121" cy="195" rx="7" ry="3" fill="#ffe45c" stroke="#8f6d1c" strokeWidth="1" />
			{/* shoes */}
			<path d="M52 198 Q50 186 64 186 H78 Q84 190 82 198 Z" fill="#4a2c16" stroke="#1f1208" strokeWidth="2" strokeLinejoin="round" />
			<path d="M52 198 Q51 191 58 189 Q57 195 60 198 Z" fill="#d6a52c" />
			<path d="M118 198 Q120 186 106 186 H92 Q86 190 88 198 Z" fill="#4a2c16" stroke="#1f1208" strokeWidth="2" strokeLinejoin="round" />
			<path d="M118 198 Q119 191 112 189 Q113 195 110 198 Z" fill="#d6a52c" />
			{/* dark blue robe, wide at the hem, with a gold trim */}
			<path d="M58 118 Q40 170 46 192 Q85 202 124 192 Q130 170 112 118 Q85 108 58 118 Z" fill="url(#gnome-robe)" stroke="#060b22" strokeWidth="2.5" strokeLinejoin="round" />
			<path d="M46 184 Q85 196 124 184 L124 192 Q85 202 46 192 Z" fill="#d6a52c" />
			<path d="M85 122 V186" stroke="#0c1638" strokeWidth="2" />
			<path d="M70 122 Q85 134 100 122" fill="none" stroke="#2c4296" strokeWidth="3" />
			{/* sleeves and hands */}
			<path d="M60 120 Q42 122 26 104 L34 94 Q48 108 66 108 Z" fill="url(#gnome-robe)" stroke="#060b22" strokeWidth="2.5" strokeLinejoin="round" />
			<path d="M110 120 Q128 122 144 104 L136 94 Q122 108 104 108 Z" fill="url(#gnome-robe)" stroke="#060b22" strokeWidth="2.5" strokeLinejoin="round" />
			<circle cx="28" cy="97" r="9" fill="url(#gnome-skin)" stroke="#8a5a3c" strokeWidth="1.5" />
			<path d="M21 92 l-3 -6 M26 89 l-1 -7 M32 89 l2 -6" stroke="#f2c9a8" strokeWidth="4" strokeLinecap="round" />
			<circle cx="142" cy="97" r="9" fill="url(#gnome-skin)" stroke="#8a5a3c" strokeWidth="1.5" />
			<path d="M149 92 l3 -6 M144 89 l1 -7 M138 89 l-2 -6" stroke="#f2c9a8" strokeWidth="4" strokeLinecap="round" />
			{/* shoulder pieces, gold-rimmed, with a glowing stone each */}
			<path d="M46 126 Q40 108 58 104 Q72 106 72 120 Q62 130 46 126 Z" fill="#22357a" stroke="#d6a52c" strokeWidth="2.5" strokeLinejoin="round" />
			<path d="M124 126 Q130 108 112 104 Q98 106 98 120 Q108 130 124 126 Z" fill="#22357a" stroke="#d6a52c" strokeWidth="2.5" strokeLinejoin="round" />
			<circle className="cheer-bling cheer-bling-1" cx="57" cy="115" r="4.5" fill="#c9a8ff" stroke="#ffffff" strokeWidth="1" />
			<circle className="cheer-bling cheer-bling-3" cx="113" cy="115" r="4.5" fill="#c9a8ff" stroke="#ffffff" strokeWidth="1" />
			{/* belt */}
			<path d="M52 146 Q85 156 118 146 L119 153 Q85 163 51 153 Z" fill="#5c3814" />
			<rect x="79" y="148" width="12" height="11" rx="2" fill="none" stroke="#d6a52c" strokeWidth="2.5" />
			{/* the pockets: far too full, coins stacked over the edge */}
			<path d="M54 160 H76 V178 Q65 184 54 178 Z" fill="#101c47" stroke="#2c4296" strokeWidth="1.5" />
			<path d="M94 160 H116 V178 Q105 184 94 178 Z" fill="#101c47" stroke="#2c4296" strokeWidth="1.5" />
			<ellipse cx="59" cy="160" rx="6" ry="3" fill="#ffd100" stroke="#8f6d1c" strokeWidth="1" />
			<ellipse cx="68" cy="158" rx="6" ry="3" fill="#ffe45c" stroke="#8f6d1c" strokeWidth="1" />
			<ellipse cx="63" cy="155" rx="6" ry="3" fill="#ffd100" stroke="#8f6d1c" strokeWidth="1" />
			<ellipse cx="72" cy="161" rx="5" ry="2.5" fill="#ffd100" stroke="#8f6d1c" strokeWidth="1" />
			<ellipse cx="99" cy="160" rx="6" ry="3" fill="#ffe45c" stroke="#8f6d1c" strokeWidth="1" />
			<ellipse cx="108" cy="158" rx="6" ry="3" fill="#ffd100" stroke="#8f6d1c" strokeWidth="1" />
			<ellipse cx="104" cy="155" rx="6" ry="3" fill="#ffe45c" stroke="#8f6d1c" strokeWidth="1" />
			<ellipse cx="112" cy="161" rx="5" ry="2.5" fill="#ffd100" stroke="#8f6d1c" strokeWidth="1" />
			{/* and falling out */}
			<circle className="cheer-coin cheer-coin-1" cx="52" cy="166" r="4" fill="#ffd100" stroke="#8f6d1c" strokeWidth="1" />
			<circle className="cheer-coin cheer-coin-2" cx="118" cy="166" r="4" fill="#ffe45c" stroke="#8f6d1c" strokeWidth="1" />
			<circle className="cheer-coin cheer-coin-3" cx="76" cy="168" r="3.5" fill="#ffd100" stroke="#8f6d1c" strokeWidth="1" />
			<circle className="cheer-coin cheer-coin-1" cx="94" cy="168" r="3.5" fill="#ffe45c" stroke="#8f6d1c" strokeWidth="1" />
			{/* at the left hip, tied to the belt: a bottle of crystal water */}
			<g transform="translate(16 2)">
				<path d="M38 150 Q32 154 30 162" fill="none" stroke="#c9a36a" strokeWidth="2" strokeLinecap="round" />
				<rect x="27" y="162" width="6" height="5" rx="1" fill="#8a5a2b" />
				<path d="M26 167 H34 Q39 172 38 186 Q36 191 30 191 Q24 191 22 186 Q21 172 26 167 Z" fill="#bfeaff" stroke="#5fc4e8" strokeWidth="1.5" opacity="0.92" />
				<path d="M23.5 178 Q30 175 36.5 178 V186 Q35 189.5 30 189.5 Q25 189.5 23.5 186 Z" fill="#6fd0ff" opacity="0.8" />
				<path d="M26 171 Q25 178 26 184" fill="none" stroke="#ffffff" strokeWidth="1.5" strokeLinecap="round" opacity="0.9" />
				<path className="cheer-bling cheer-bling-2" d="M40 166 l1 3 l3 1 l-3 1 l-1 3 l-1 -3 l-3 -1 l3 -1 Z" fill="#ffffff" />
			</g>
			{/* at the right hip, tied to the belt: a small raisin swirl */}
			<g transform="translate(-16 2)">
				<path d="M132 150 Q138 154 140 163" fill="none" stroke="#c9a36a" strokeWidth="2" strokeLinecap="round" />
				<circle cx="141" cy="174" r="11" fill="#d9a05a" stroke="#9a6428" strokeWidth="1.5" />
				<path d="M141 174 q3 -3 5 0 q1 5 -5 6 q-8 0 -8 -7 q1 -8 9 -8 q9 1 9 9" fill="none" stroke="#9a6428" strokeWidth="2" strokeLinecap="round" />
				<circle cx="136" cy="170" r="1.4" fill="#3a1f2a" />
				<circle cx="146" cy="178" r="1.4" fill="#3a1f2a" />
				<circle cx="139" cy="180" r="1.3" fill="#3a1f2a" />
				<circle cx="147" cy="170" r="1.2" fill="#3a1f2a" />
				<path d="M133 167 q4 -3 9 -2" fill="none" stroke="#fff6e0" strokeWidth="1.5" strokeLinecap="round" opacity="0.8" />
			</g>
			{/* head: big, as gnomes have them, with large ears */}
			<path d="M52 82 l-14 -8 l10 18 Z M118 82 l14 -8 l-10 18 Z" fill="#f2c9a8" stroke="#d9a587" strokeWidth="1" />
			<circle cx="85" cy="78" r="32" fill="url(#gnome-skin)" stroke="#8a5a3c" strokeWidth="1.5" />
			{/* bald crown with a shine, grey hair standing up at both sides */}
			<path d="M72 52 Q80 46 90 49" fill="none" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" opacity="0.7" />
			<path d="M55 76 L40 62 L52 62 L42 44 L56 52 L54 34 L66 50 L68 58 Q58 64 55 76 Z" fill="url(#gnome-beard)" stroke="#5f6770" strokeWidth="1.8" strokeLinejoin="round" />
			<path d="M115 76 L130 62 L118 62 L128 44 L114 52 L116 34 L104 50 L102 58 Q112 64 115 76 Z" fill="url(#gnome-beard)" stroke="#5f6770" strokeWidth="1.8" strokeLinejoin="round" />
			{/* eyes, bushy brows, a round nose */}
			<ellipse cx="74" cy="76" rx="6" ry="6.5" fill="#ffffff" />
			<ellipse cx="96" cy="76" rx="6" ry="6.5" fill="#ffffff" />
			<circle cx="75" cy="77" r="6" fill="#b06bff" opacity="0.45" filter="url(#gnome-glow)" />
			<circle cx="75" cy="77" r="3.6" fill="#b06bff" />
			<circle cx="97" cy="77" r="6" fill="#b06bff" opacity="0.45" filter="url(#gnome-glow)" />
			<circle cx="97" cy="77" r="3.6" fill="#b06bff" />
			<circle cx="75.500" cy="77" r="1.5" fill="#12222c" />
			<circle cx="97.500" cy="77" r="1.5" fill="#12222c" />
			<path d="M65 68 Q74 62 82 68 M88 68 Q96 62 105 68" fill="none" stroke="#b9bec5" strokeWidth="4.5" strokeLinecap="round" />
			<ellipse cx="85" cy="86" rx="7" ry="6" fill="#e8b08e" />
			{/* the full grey beard, with a moustache and a grin in it */}
			<path d="M54 84 Q52 118 70 132 Q85 142 100 132 Q118 118 116 84 Q108 96 96 92 Q85 100 74 92 Q62 96 54 84 Z" fill="url(#gnome-beard)" stroke="#5f6770" strokeWidth="2" strokeLinejoin="round" />
			<path d="M64 104 Q68 122 78 130 M85 104 V136 M106 104 Q102 122 92 130" fill="none" stroke="#9aa1a9" strokeWidth="1.5" strokeLinecap="round" />
			<path d="M85 90 Q70 86 52 98 Q56 102 62 100 Q74 104 85 96 Q96 104 108 100 Q114 102 118 98 Q100 86 85 90 Z" fill="#dfe3e7" stroke="#8d949c" strokeWidth="1" strokeLinejoin="round" />
			<path d="M70 103 Q85 118 100 103 Q85 108 70 103 Z" fill="#7a2a2a" stroke="#5a1c1c" strokeWidth="1" strokeLinejoin="round" />
			<path d="M75 105.500 Q85 109 95 105.500 L93 108 Q85 111 77 108 Z" fill="#ffffff" />
			{/* the necklace: two dice, six on every side */}
			<path d="M62 122 Q85 150 108 122" fill="none" stroke="url(#cheer-gold)" strokeWidth="2.5" strokeLinecap="round" />
			<g transform="translate(-21 -34) scale(1.25)">
			<g transform="rotate(-10 76.5 142.5)">
			<path d="M70 136 l4.94 -4.94 h13 l-4.94 4.94 Z" fill="#ffffff" stroke="#8d949c" strokeWidth="0.6" strokeLinejoin="round" />
			<path d="M83 136 l4.94 -4.94 v13 l-4.94 4.94 Z" fill="#d9dde2" stroke="#8d949c" strokeWidth="0.6" strokeLinejoin="round" />
			<rect x="70" y="136" width="13" height="13" rx="1.2" fill="#f4f1e8" stroke="#8d949c" strokeWidth="0.6" />
			<circle cx="73.64" cy="138.86" r="1.10" fill="#12222c" />
			<circle cx="73.64" cy="142.50" r="1.10" fill="#12222c" />
			<circle cx="73.64" cy="146.14" r="1.10" fill="#12222c" />
			<circle cx="79.36" cy="138.86" r="1.10" fill="#12222c" />
			<circle cx="79.36" cy="142.50" r="1.10" fill="#12222c" />
			<circle cx="79.36" cy="146.14" r="1.10" fill="#12222c" />
			<ellipse cx="76.71" cy="132.54" rx="0.97" ry="0.52" fill="#12222c" />
			<ellipse cx="74.73" cy="134.52" rx="0.97" ry="0.52" fill="#12222c" />
			<ellipse cx="79.96" cy="132.54" rx="0.97" ry="0.52" fill="#12222c" />
			<ellipse cx="77.98" cy="134.52" rx="0.97" ry="0.52" fill="#12222c" />
			<ellipse cx="83.21" cy="132.54" rx="0.97" ry="0.52" fill="#12222c" />
			<ellipse cx="81.23" cy="134.52" rx="0.97" ry="0.52" fill="#12222c" />
			<ellipse cx="84.48" cy="137.38" rx="0.52" ry="0.97" fill="#12222c" />
			<ellipse cx="84.48" cy="141.02" rx="0.52" ry="0.97" fill="#12222c" />
			<ellipse cx="84.48" cy="144.66" rx="0.52" ry="0.97" fill="#12222c" />
			<ellipse cx="86.46" cy="135.40" rx="0.52" ry="0.97" fill="#12222c" />
			<ellipse cx="86.46" cy="139.04" rx="0.52" ry="0.97" fill="#12222c" />
			<ellipse cx="86.46" cy="142.68" rx="0.52" ry="0.97" fill="#12222c" />
			</g>
			<g transform="rotate(8 95.5 143.5)">
			<path d="M89 137 l4.94 -4.94 h13 l-4.94 4.94 Z" fill="#ffffff" stroke="#8d949c" strokeWidth="0.6" strokeLinejoin="round" />
			<path d="M102 137 l4.94 -4.94 v13 l-4.94 4.94 Z" fill="#d9dde2" stroke="#8d949c" strokeWidth="0.6" strokeLinejoin="round" />
			<rect x="89" y="137" width="13" height="13" rx="1.2" fill="#f4f1e8" stroke="#8d949c" strokeWidth="0.6" />
			<circle cx="92.64" cy="139.86" r="1.10" fill="#12222c" />
			<circle cx="92.64" cy="143.50" r="1.10" fill="#12222c" />
			<circle cx="92.64" cy="147.14" r="1.10" fill="#12222c" />
			<circle cx="98.36" cy="139.86" r="1.10" fill="#12222c" />
			<circle cx="98.36" cy="143.50" r="1.10" fill="#12222c" />
			<circle cx="98.36" cy="147.14" r="1.10" fill="#12222c" />
			<ellipse cx="95.71" cy="133.54" rx="0.97" ry="0.52" fill="#12222c" />
			<ellipse cx="93.73" cy="135.52" rx="0.97" ry="0.52" fill="#12222c" />
			<ellipse cx="98.96" cy="133.54" rx="0.97" ry="0.52" fill="#12222c" />
			<ellipse cx="96.98" cy="135.52" rx="0.97" ry="0.52" fill="#12222c" />
			<ellipse cx="102.21" cy="133.54" rx="0.97" ry="0.52" fill="#12222c" />
			<ellipse cx="100.23" cy="135.52" rx="0.97" ry="0.52" fill="#12222c" />
			<ellipse cx="103.48" cy="138.38" rx="0.52" ry="0.97" fill="#12222c" />
			<ellipse cx="103.48" cy="142.02" rx="0.52" ry="0.97" fill="#12222c" />
			<ellipse cx="103.48" cy="145.66" rx="0.52" ry="0.97" fill="#12222c" />
			<ellipse cx="105.46" cy="136.40" rx="0.52" ry="0.97" fill="#12222c" />
			<ellipse cx="105.46" cy="140.04" rx="0.52" ry="0.97" fill="#12222c" />
			<ellipse cx="105.46" cy="143.68" rx="0.52" ry="0.97" fill="#12222c" />
			</g>
			</g>
			{/* he is casting the intellect buff: arcane light in both hands, streams of it up to the spell's sign over his head, sparks all round */}
			<circle className="cheer-bling cheer-bling-1" cx="28" cy="92" r="20" fill="url(#gnome-arcane)" />
			<circle className="cheer-bling cheer-bling-3" cx="142" cy="92" r="20" fill="url(#gnome-arcane)" />
			<circle cx="28" cy="90" r="5" fill="#ffffff" opacity="0.95" />
			<circle cx="142" cy="90" r="5" fill="#ffffff" opacity="0.95" />
			<path d="M28 90 Q30 40 70 18" fill="none" stroke="#c9a8ff" strokeWidth="2.5" strokeLinecap="round" strokeDasharray="2 5" opacity="0.9" />
			<path d="M142 90 Q140 40 100 18" fill="none" stroke="#c9a8ff" strokeWidth="2.5" strokeLinecap="round" strokeDasharray="2 5" opacity="0.9" />
			<circle className="cheer-bling cheer-bling-2" cx="85" cy="17" r="30" fill="url(#gnome-arcane)" />
			<ellipse cx="85" cy="17" rx="26" ry="7" fill="none" stroke="#d9c6ff" strokeWidth="1.5" opacity="0.8" transform="rotate(-18 85 17)" />
			<ellipse cx="85" cy="17" rx="26" ry="7" fill="none" stroke="#d9c6ff" strokeWidth="1.5" opacity="0.8" transform="rotate(18 85 17)" />
			<rect x="70" y="2" width="30" height="30" rx="5" fill="#1b1340" stroke="#d9c6ff" strokeWidth="2" />
			<path d="M85 7 l2.5 7.500 l7.500 2.500 l-7.500 2.500 l-2.500 7.500 l-2.500 -7.500 l-7.500 -2.500 l7.500 -2.500 Z" fill="#c9a8ff" />
			<image href={ICON_SOURCES[0]('spell_holy_magicalsentry')} x="72" y="4" width="26" height="26" preserveAspectRatio="xMidYMid slice" clipPath="inset(0 round 3px)" onError={event => (event.currentTarget.style.display = 'none')} />
			<path className="cheer-bling cheer-bling-1" d="M52 30 l1.5 5 l5 1.5 l-5 1.5 l-1.5 5 l-1.5 -5 l-5 -1.5 l5 -1.5 Z" fill="#e9dcff" />
			<path className="cheer-bling cheer-bling-3" d="M120 26 l1.5 5 l5 1.5 l-5 1.5 l-1.5 5 l-1.5 -5 l-5 -1.5 l5 -1.5 Z" fill="#e9dcff" />
			<path className="cheer-bling cheer-bling-2" d="M14 72 l1.2 4 l4 1.2 l-4 1.2 l-1.2 4 l-1.2 -4 l-4 -1.2 l4 -1.2 Z" fill="#c9a8ff" />
			<path className="cheer-bling cheer-bling-1" d="M156 70 l1.2 4 l4 1.2 l-4 1.2 l-1.2 4 l-1.2 -4 l-4 -1.2 l4 -1.2 Z" fill="#c9a8ff" />
			<path className="cheer-bling cheer-bling-3" d="M40 56 l1 3 l3 1 l-3 1 l-1 3 l-1 -3 l-3 -1 l3 -1 Z" fill="#ffffff" />
			<path className="cheer-bling cheer-bling-2" d="M132 54 l1 3 l3 1 l-3 1 l-1 3 l-1 -3 l-3 -1 l3 -1 Z" fill="#ffffff" />
			{/* name plate */}
			<rect x="35" y="210" width="100" height="22" rx="6" fill="#3b1560" stroke="#d6a52c" strokeWidth="2.5" />
			<text x="85" y="226.5" textAnchor="middle" fontFamily="Cinzel, Georgia, serif" fontWeight="700" fontStyle="italic" fontSize="15" fill="#ffd100">
				Knallar
			</text>
		</svg>
	);
}
