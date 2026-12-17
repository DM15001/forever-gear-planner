# DPS validation

Run the WoWSims DPS parity and small pools workflow manually or inspect the daily Actions summary. It requires the same engine commit and compressed binary upstream. A mismatch requires checking the data refresh first. No snapshots or weights are rewritten. The two request paths share an engine and preset inputs. Agreement cannot verify game mechanics or custom rotations.

17 Dec 2026, 90ac634298. All 32 preset results agreed at both 50 and 100 fights. Six three-slot pools with 27 combinations each had zero estimated objective gap. At 100 fights Enhancement and Destruction had observed alternatives ahead by 6.57 and 4.42 DPS. Screen again with longer independent runs before drawing conclusions. The pools cannot prove global optimality.

Helm of Fire (8348), Arms. A stored 5.01 became zero. A 2400-fight recheck measured +2.81 with margin 1.74, below twice the margin. A suppressed effect is uncertain. Zero is not evidence that the effect does nothing.

Native bulk evaluation remains separate. The WASM bulk APIs use protobuf and their own candidate selection. Validate locks, paired slots, enchants, content exclusions and minimum sets against these fixtures before replacing the current search. Do not equate the fastest ranking with legal plans.

AtlasLoot imports use CurseForge project 1422985. The November GitHub copy supplied no additional mappings. All 226 retired mappings in the December check have upstream sources. Keep the Actions secret CURSEFORGE_API_KEY and use manual dispatch after provisioning. The importer refuses losses above five percent of the prior IDs still lacking upstream sources after carry-forward.
