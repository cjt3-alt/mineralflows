# MineralFlows — where things stand

Written 1 September 2026, at the end of the build session that completed phases 4 and 5.
**Updated 14 November 2026** — sections 0f (dot positions) and 0e (the map) are the current state; **21 October 2026** — section 0d is the chokepoint redesign. **Updated 13 September 2026** — see section 0 for what changed since; the original
write-up follows it unchanged as a record of that first session, with two pointers added where its
numbers are now stale.

Repo: <https://github.com/cjt3-alt/mineralflows> (public)
Live: <https://cjt3-alt.github.io/mineralflows/>

---

## 0f. Dot positions: where the data stands (14 November 2026, start here for anything about site positions)

**The problem.** ICMM's reported coordinates are not always on the mine or plant: some sit in a town
centre (geocoded to a place name), on a hillside beside the pit, or kilometres off. We cannot fix the
source, so we carry a correction and annotation layer beside it and say on every card how far to trust it.

**How it works**
- `public/data/facilities.geojson` is never edited (the monthly refresh regenerates it).
- `etl/outlines.py` is a side script run by hand. With `--gpkg <Maus polygons>` it rebuilds
  `outlines.geojson` and `site_positions.json`; without it, only `site_positions.json`.
  `site_positions.json` has five maps: `positions` (dots moved), `review` (left as reported, with the
  reason), `hidden` (duplicate records), `doubtful` (position looks wrong, not moved), `verified`
  (looked at and found on the plant).
- Hand decisions live in `etl/reviewed_positions.json`: `reviewed` (placed by hand or from published
  coordinates, source cited), `verified_in_place`, `outline_checks` (imagery review of close calls),
  `doubtful_positions`, `duplicates`, plus `plant_audit` notes. `merge_reviewed` overlays them.
- The browser applies it in `applySitePositions` (`src/data/load.ts`) and `DetailPanel` writes the card
  text. **Every decision applies only while ICMM still reports the point it was made at** (`from`), so
  a refreshed source cannot leave a stale correction. Duplicates hide only while the record keeps its name.

**The rules (constants in `etl/outlines.py`)**

| Rule | Value | Why |
|---|---|---|
| Snap a dot onto the nearest mining outline | within `SNAP_MAX_KM` = 3 km | the calibration covers offsets up to 3 km |
| Clear winner needed | runner-up at least `SNAP_RATIO` = 2x farther | 99% right at 2x, near a coin flip when equal |
| Close call (ratio below 2) | snapped and flagged `close_call` within `CLOSE_CALL_MAX_KM` = 2 km | closer to the truth in 84 to 90% of trials |
| Beyond `SNAP_CLEAR_KM` = 2 km | allowed only for a clear winner, flagged `far_snap` | optimistic for a lone outline |
| Plants (process, refine) | only within `PLANT_SNAP_MAX_KM` = 0.8 km | outlines are pits and tailings, not buildings; tuned on 21 sites, a guess |
| One site's mine and plant records | one claimant, not a conflict (`site_of`) | they share a point |

`etl/snap_calibration.py --gpkg <file>` reproduces the calibration (477 known mines shifted 0.5 to 3 km,
11,448 trials). Its limit: it keeps the true mine within 3 km, so it cannot measure a dot that is wrong
by more.

**Where it ended (1,051 sites, 1,229 records)**

| Outcome | Sites | What the card says |
|---|---|---|
| Snapped to an outline | 238: 155 plain, 29 checked on imagery, 36 close calls, 18 far | moved N km; close and far say "not checked" |
| Placed by hand or from published coordinates | 9 | the source, or "judged by eye" |
| Verified in place | 38 | "position checked against satellite imagery" |
| Flagged "position may be wrong" | 18 | the reason; the dot is not moved |
| Duplicate records hidden | 4 (8 records) | gone from map, search and counts |
| Still in review (left as reported) | 35: 18 conflicts between sites, 9 close calls beyond 2 km, 8 plants | nothing |
| As reported, never flagged | about 700, many already inside an outline | nothing |

**Evidence ladder, best first:** published coordinates corroborated by an outline or imagery; imagery
alone where the plant or pit is unmistakable; the calibration rule (close and far snaps, unchecked);
nothing. A hand move of more than 3 km needs a published description or coordinates.

**Lessons worth keeping**
- Round coordinates (whole arc-minutes, e.g. 51.2000, 16.2000) are place-name geocodes. All 5 sites
  with them that were not duplicates were wrong. Cheap to test on any refreshed data.
- Maus outlines are mining land. A smelter's buildings are often outside one, so plants need the short cap.
- Check for **duplicates before moving**: Glogow, Legnica, Hamburg and Altonorte "refinery" records
  repeated plants held correctly under another name.
- A fraction-of-the-way step toward a big outline's middle once moved a dot 7 km; the step is now a
  few tens of metres (test in `etl/test_outlines.py`).
- Imagery review at 4 km windows cannot settle two outlines 1 to 3 km away. Do not spend tiles there.
- **Run every deploy-workflow step locally before pushing, including `ruff`** (a lint failure blocked
  the deploy once). There is no CI on pull requests.

**Searched and not repeated:** Wikidata name search (confirms or finds nothing for these sites); web
search gives coordinates for US mines (USGS MRDS, TopoQuest, Mindat) and usually only a town or
direction elsewhere; sources disagree by 0.5 to 5 km. Details are in the log below.

**What is left, in the order I would do it**
1. The "how well do we know this?" layer (`ROADMAP.md` section A). All the data it needs now exists:
   plain, checked, close, far, verified, doubtful, review. A fourth lens or a filter that colours by tier.
2. The 18 doubtful sites and 35 review sites need company coordinates or national registers
   (GESTIM for Quebec and the like); imagery and open web search have gone as far as they can.
3. Spot-check some `far_snap` and wider close-call snaps against company coordinates.
4. Real devices, tablet width, an axe pass, slow-phone performance (never tested).

**The detailed log of how we got here** is under 0e below (bullets from 13 and 14 November). Its
intermediate counts are superseded by the table above.

---

## 0e. The living map, November 2026 (the front door)

**Why.** The chokepoint page taught well but was a two-slide deck: about 30 seconds and done. CJ wanted
a place people can spend time in, closer to Google Maps than a presentation: free dragging up and down
as well as across, real zoom, satellite imagery, things to click into.

**What it is now.** One map (`src/map/ExploreMap.tsx`, MapLibre GL, Web Mercator) with three lenses
(Mined, Refined, Trade routes) switched from the top left. On a fresh visit a short guided opening
plays the three lenses in turn, then settles on Mined and hands over (`ExplorerView.tsx`, `BEATS`);
it is skipped by any click, by a shared link (`?lens=` or `?country=`), or with `?intro=0`, and is off
under reduced motion. A "Replay the intro" link brings it back.

- **Free movement.** `src/map/camera.ts` sets a wide resting view per lens (Americas and Africa for
  mined, East Asia for refined, Eurasia for trade) at a zoom where the world is wider than the screen,
  so there is somewhere to drag in every direction. Panel widths are passed as padding so the subject
  is never behind a plate. The world repeats east-west. Min zoom fits the world to the width.
- **Imagery.** Esri World Imagery fades in from zoom 4.2 to 6.4, Esri place labels from 6.8; the
  Satellite button forces them on at every zoom. Markers become hollow rings up close so the site
  shows through. Terms: free with attribution for this kind of use, but it is a third party's tile
  server. If that ever becomes a problem the swap is one source in `STYLE`; NASA GIBS (public domain,
  coarser) and EOX Sentinel-2 cloudless (non-commercial licence) were the alternatives considered.
- **Countries** are 1:50m Natural Earth polygons (`countryGeo.ts`), shown coarse first (110m) and
  sharpened a moment later. The atlas cuts at the antimeridian, so rings are unwrapped (`unwrapRing`);
  Antarctica is dropped. Each carries its mine and refine share, and the two fills cross-fade.
- **Trade** draws curved arcs (`arcGeometry.ts`, tested) with light moving along the top 70.
- **Place cards.** `DetailPanel` facility cards now show the nearest site at the other end of the
  chain and the operator's other sites; clicking one flies there. "Take me somewhere" lands on a random
  mine, smelter or refinery in satellite. Search covers countries, site names and operators.
- On screens under 1440px wide the detail panel takes the summary plate's place; at 1440 and up both
  show. On phones the plate becomes a one-line summary.

**Added after the map shipped (10 November 2026, branch `data/outlines-and-history`)**

- **Mine outlines.** `etl/outlines.py` matches the Maus et al. 2022 polygons (CC BY-SA 4.0, so
  `public/data/outlines.geojson` carries that licence and the credit is in the About dialog) to our
  sites: 902 of 1,229 matched (742 of 927 mines), 1,802 outlines, 952 kB, loaded by the browser after
  the map is up. The match is spatial (within 3 km), so a polygon can cover neighbouring mines; cards
  say so and flag "shared". Raw GeoPackage not committed.
- **Timeline.** `etl/history.py` stitches the USGS 2022 to 2024 per-commodity releases into
  `production_history.json` (2020 to 2023); with `production.json` (2024, 2025) that is six years.
  The summary plate has year buttons and play; countries recolour by feature state, tweened. China's
  refining share goes 40% to 48%, DR Congo's mining 8% to 14%. The 2025 per-commodity copper item has
  no world table, and USGS changed its wording between releases (noted in the About dialog). Deeper
  history (BGS, World Mining Data) is still open. Trade is one year (2024), so the slider is hidden in
  the trade lens. No year slider on phones yet.
- **Prices.** `etl/price_history.py` writes `price_history.json` (World Bank annual averages, 2000 to
  2025); the plate shows the year's copper price.
- The three scripts are side scripts: the monthly refresh does not touch their files, so it cannot drop
  them. Tests: `etl/test_outlines.py`, `etl/test_history.py` (both run in CI).
- *The bullets from here to "Not done from the list" are the working log of the dot-position work, in
  order; counts in them are intermediate and superseded by section 0f.*
- **Dots snapped to outlines (13 November 2026).** 265 matched mines (and 52 smelters and refineries)
  had their reported point outside the outline they were matched to. `etl/outlines.py` now also
  writes `site_positions.json`: a dot is moved the shortest distance onto the outline when the
  outline is within 1 km and no other site claims it (165 moved, median 0.3 km, max 1.5 km); the other
  152 are listed under `review` and left alone, because a far or shared outline may be the wrong
  mine. The browser applies a move only while the facility still reports the point it was computed
  from (`applySitePositions` in `load.ts`), so a refreshed ICMM file cannot leave a stale correction.
  The site card says when a marker was moved. Sites already inside an outline are untouched.
- **Review list, round 2: calibrated snap rule (14 November 2026).** `etl/snap_calibration.py` takes the
  477 mines whose reported point already sits inside an outline, moves each away by 0.5 to 3 km in four
  directions (11,448 trials, against the full 44,929-polygon file) and asks what the snap would do.
  Findings: where the nearest outline is 1 to 3 km away, snapping brings the dot closer to the true
  position 95% of the time and wrongly farther 3.7%. The deciding signal is the runner-up: if the
  nearest outline is at least twice as close as the next one, the snap lands on the right outline 99%
  of the time (0.5% worse); when two outlines are about equally close it is closer to a coin flip
  (45 to 52% on the right outline, 8 to 14% worse). `snap_positions` now requires that ratio
  (`SNAP_RATIO`), allows outlines out to 2 km (`SNAP_MAX_KM`, was 1), and no longer treats one site's
  mine and plant records as a conflict (`site_of`). Close calls within 1 km are **still snapped but
  flagged** (`close_call`, with `runner_up_km`; 43 of them, including all 39 that were already live);
  the site card says the marker may sit on the wrong outline and has not been checked. Result: 223
  snapped (was 165), 92 in review (was 150): 31 close calls beyond 1 km, 24 real conflicts between
  sites and 37 with no outline within 2 km. **Limit:** the simulation always keeps the true mine
  within 3 km, so it cannot measure a dot that is wrong by more than that; the "only one outline"
  results are optimistic.
- **The 41 close-call sites, looked at (14 November 2026).** Each was drawn on Esri imagery with the
  snapped outline (cyan) and the runner-up (orange) over it. Decisions live in `outline_checks` in
  `etl/reviewed_positions.json`: 29 records **confirmed** (mining land of the right kind in the same
  complex; the flag is cleared and the card says it was checked, which is a judgement, not proof it is
  that named mine), 3 records **reverted** (Zapolyarny plant, Zhezkazgan smelter: the reported point
  was already on the plant and the nearest mining outline was a different place, so the snap moved
  it off), 11 left **unresolved** and still flagged. Result: 220 snapped, 95 in review. **Lesson:**
  Maus outlines are mining land (pits, dumps, tailings); a smelter or refinery's buildings are
  often not inside one, so snapping a plant to the nearest outline can be wrong even when the ratio
  test passes. The 28 unflagged plant snaps (21 sites) were then looked at too: 13 sites were
  fine (all moved 0.83 km or less), 7 were wrong (each moved the plant 0.87 to 1.9 km onto a tailings
  outline: Yuanqu, Lala, Balkhash, Caletones, Baotou Huading, Qinghai, Tschudi) and 1 (Lepanto) is
  unclear. So plants now snap only short (`PLANT_SNAP_MAX_KM` = 0.8 km); a plant whose nearest outline
  is farther goes to review with a "plant:" reason. That is tuned on 21 sites, so treat 0.8 as a
  reasoned guess, not a calibrated number. Alaverdi's plant (0.83 km, looked right) falls just outside
  the cap and is in review. Result: 209 snapped (189 mine, 13 process, 7 refine), 106 in review.
- **Internet search for the review and doubtful sites (14 November 2026).** What was tried and what
  came back, so it is not repeated:
  - **Wikidata** (name search with coordinates): run on 18 of the 68 sites, then stopped (slow, and it
    mostly confirmed the reported point or found nothing; these sites are not there). Useful once:
    Arizona No. 3 Mine sits 0.1 km from our point.
  - **Web search** for plant and mine locations: good for US mines (USGS MRDS, TopoQuest, Mindat,
    Western Mining History list coordinates), patchy elsewhere, and often only a town or "N km from"
    description. Sources typically disagree by 0.5 to 5 km, so a result only helps where our point is
    off by several km.
  - **Applied** (published coordinates whose point lies in or beside a mapped mining outline, from two
    or more sources where possible): Emerald Isle, Tohono, Cairn Hill, Messina. **Verified in place**
    from published coordinates: Arizona No. 3, San Jose de Oruro.
  - **Plants already looked at on imagery** but never recorded are now verified in place: Yuanqu,
    Balkhash, Caletones, Baotou Huading, Zapolyarny, Zhezkazgan, Jinchang, Mahd adh Dhahab; and three
    looked at today: Atlantic Copper, Nornickel Taimyr, Garfield. Pirdop and Sredneuralsk are doubtful.
  - **No usable result:** Milpo (two databases 5 km apart), Konkola and Mineral Park (area only),
    Twin Buttes (the published point is the mine, the record is the oxide plant), Doyon, Degtyar,
    Duobaoshan, Jiama, Girilambone, Kiwana, Candelaria (concession group, not the mine), Las Tortolas,
    and the doubtful plants (Onahama, Tamano, Guixi, Khetri and others: addresses only).
  - **Left in review: 37 records** (18 conflicts between sites, 10 plants, 9 close calls beyond 2 km).
    Further progress needs company coordinates or national registers (GESTIM for Quebec, SIGEOM, etc.).
- **Close-out pass (14 November 2026).** Goal: give every remaining site a recorded outcome. Decisions
  live in `etl/reviewed_positions.json` (sections `reviewed`, `verified_in_place`, `outline_checks`,
  `doubtful_positions`, `duplicates`) and reach the browser through `site_positions.json`.
  - **41 unsampled plant sites** looked at on imagery: 25 on a plant (`verified`, card says so), 7
    doubtful, 1 duplicate (Hamburg refinery, hidden; Altonorte refinery hidden too), 6 left as
    reported. Plant locations found by web search plus imagery: Cox Creek (published coordinates),
    Tsumeb and Bor (`placed_on_imagery`). Onahama, Tamano, Guixi, Khetri and others could not be placed.
  - **The 106 review sites** could not be settled by eye at this zoom (outlines 1 to 3 km away, no
    decisive evidence), so they were settled by the calibration instead: a close call within 2 km
    (`CLOSE_CALL_MAX_KM`) snaps and is flagged; a lone, clearly nearest outline 2 to 3 km away
    (`SNAP_MAX_KM` = 3, `SNAP_CLEAR_KM` = 2) snaps flagged `far_snap`. The card says each is unchecked.
    A spot check of the close ones showed plausible but unprovable matches. Conflicts between sites and
    plants more than 0.8 km from an outline stay as reported.
  - **Bug found on the way:** `nearest_inside_point` stepped a fraction of the way to a large outline's
    interior point, so a snap onto a 10 km2 outline could move 7 km. It now steps a few tens of metres
    and never farther than the outline is (max move now 2.9 km; test added).
  - **Final tally (1,051 sites):** 238 snapped (155 plain, 29 checked on imagery, 36 close calls, 18
    far), 4 hand-placed, 25 verified in place, 16 doubtful, 4 sites' duplicate records hidden, 52 left in
    review (24 conflicts between sites, 16 plants too far from an outline, 9 close calls beyond 2 km, 3
    reverted plants). The rest are as the source reports, unchecked.
  - **What is guesswork:** the `far_snap` and wider close-call snaps rest on the calibration (which keeps
    the true mine within 3 km and is optimistic for a lone outline), not on imagery. Spot-check a few
    in the field (or against company coordinates) before leaning on them.
- **Plant audit (14 November 2026).** Of the 249 plant dots the land-use check did not flag: 94 sit
  inside a mining outline, 15 are snapped, 23 are in the review list and 117 have no outline within
  3 km (the real unknown). Two checks: (1) the 5 sites whose coordinates are whole arc-minutes (Bor,
  Irtysh, Onahama, Tamano, Wuhu) look like place-name geocodes and **all 5 are wrong** (hills,
  floodplain, apartment blocks); (2) a random 30 of the 71 sites with no outline within 3 km: 24 on or
  beside a plant, **6 doubtful (20%)**. With n = 30 that is roughly 8 to 35% at 95% confidence, so
  perhaps 6 to 25 of those 71 sites are off. These 11 sites (20 records) are flagged `doubtful` in
  `etl/reviewed_positions.json` and `site_positions.json`, and the card says the position may be
  wrong. **They are not moved**: Wikipedia has town coordinates but not plant coordinates, and I could
  not pick the plant out on imagery with enough confidence (Bor is probably the complex east of town).
  The other 41 unsampled sites in that pool are unreviewed. Round coordinates are a cheap detector
  worth reusing on any refreshed data.
- **Refinery and smelter positions, first pass (13 November 2026).** Nominatim land use under the 302
  smelter and refinery dots flagged 53 (38 distinct points) on residential streets or in a named
  place; that check is too noisy to move dots on its own (Hoboken and Hayden are real plants beside
  towns). Reviewing all 38 on Esri imagery: about 23 sit on or beside a plant, about 15 are off
  (city centres, empty hills). Wider views could re-place only a few; the rest need outside
  coordinates. Hand-reviewed moves live in `etl/reviewed_positions.json` (source cited, applied only
  while ICMM still reports the original point). Applied so far: Mednogorsk (2 records, 2.6 km, from
  the combine's Wikipedia coordinates). Looked up and **rejected**: Glogow and Legnica "refinery"
  records are duplicates of the existing "metallurgical complex" records, so moving them would stack
  dots. They are now **hidden** (4 records, `duplicates` in `etl/reviewed_positions.json`, passed on
  through `hidden` in `site_positions.json`; the loader drops one only while it still has the
  reviewed name; `facilities.geojson` is untouched and `meta.json` still counts the source's 1,229);
  Chelyabinsk's Wikipedia
  match is the zinc plant, not our copper record. Still unplaced: Carteret, Hoboken (about 300 m off,
  left), Leninogorsk and Alaverdi (candidate points found by eye, not applied), Monywa, Liaoning,
  Lala, Miaogou, Zlatna, Rudnany. The other 249 smelter and refinery dots were not reviewed.
- **Not done from the list:** CEPII BACI needs a registration form, so trade history waits on that.

**Removed** (git history has them): `ChokepointView`, `MapCanvas`, `FlowsOverlay`, `FilterRail`,
`mapDynamics`, `cameraDynamics`, and the `d3-geo` dependency. Gone with them: the scrubber, the
"switch a country off" toggle (its arithmetic survives as one sentence on the summary plate), the
layer toggles and the top-N slider. The citation button went too; CSV and copy link stayed. Say if any
of these should come back.

**Checked.** Typecheck, lint, 112 tests, production build (main chunk 106 kB gzipped; the map chunk,
MapLibre included, is 322 kB gzipped and loads on arrival). Looked at the opening, all three lenses,
satellite on a smelter in Inner Mongolia, a country dossier, a site card, and a phone width, in the
in-app browser. **Not checked:** real-device touch gestures, tablet width, axe, performance on a slow
phone, and the intro's pacing at real frame rates (the in-app pane does not run animation frames
unless poked, so flights were judged by state, not watched).

**Next.** See `ROADMAP.md`: more data on the mines themselves (outlines, capacity, history), making uncertainty and modelled estimates a visible feature, a second mineral, and curated tours.

---

## 0d. The chokepoint redesign, 21 October 2026 (superseded by 0e for the front door; the data work stands)

**Where the work lives.** Branch `redesign/chokepoint`, branched from `main` at `9be46a8`. It is
committed and **not pushed**; `main` and the live site are untouched, so merging is a fast-forward.
Pushing the branch is safe (the deploy workflow only runs on `main`); merging it to `main` puts the
redesign live. CJ liked where it landed and had not yet asked for either.

**What changed**

- **Front door: "The Chokepoint"** (`src/components/ChokepointView.tsx`, model in
  `src/data/chokepoint.ts`). One world map morphed between where copper is mined and where it is
  refined. China mines ~8% and refines ~48% (USGS MCS 2026, 2025 estimate). A scrubber, hover,
  click a country to switch it off (arithmetic on output, not a forecast), HHI beside the top-3
  share, copy link (`?stage=refined&off=CHN`), CSV, citation. The existing explorer is the second
  view (`?view=flows`), redesigned to match (`FlowsOverlay.tsx`).
- **New data file `public/data/production.json`**: mine and refinery output by country, mineral,
  stage and year, with the USGS world total as denominator. ETL: `usgs_nmic.py`
  `_extract_production_table`, `contract.py` `validate_production`, wired through `pipeline.py`.
  Tests pin the finding's shape, not exact figures.
- **CI** now runs `--offline --no-manual --dry-run` instead of comparing to `public/data` (which is
  a full run and can never match the fallback). The raw TiCM CSVs are gitignored but were never
  untracked, so all five are still in the repo (checked 27 December 2026); CJ is leaving them for
  now. The monthly Action rebuilds trade flows from them. If they are removed, `refresh-data.yml`
  fails rather than open a PR that replaces real flows with seed ones. See
  `etl/AUTOMATION.md` for the local or agent-run monthly loop.
- **Design system, written down in `DESIGN.md`** (read it before touching visuals; it has a
  does-it-look-vibecoded checklist). Palette: warm graphite, verdigris ore `#35a395`, gold heat,
  copper metal `#d07a45`, champagne accent; validated with the dataviz palette validator
  (`src/styles/palette.ts`). Type: Archivo (wide headlines), Martian Mono (microtype only),
  Newsreader (serif for sentences), all self-hosted. Flat plates with one chamfered corner; no glass,
  glow or fake status chrome. Stage colours are global, not per-mineral (`stageShade`).
- Share metadata is computed at build time from `production.json` (`vite.config.ts`), so the page
  title and link previews cannot go stale. The trade-flow map is lazy-loaded.

**Decisions CJ made**

- Copper only for now; more minerals later, so keep things generic (they are: the story picks up any
  active mineral that has both mine and refinery tables).
- Direction: defence, minerals and energy startup feel with a slight AI-lab influence; modern,
  thoughtful, **not vibecoded**. CJ likes the current state.
- Explicitly deferred: photography or satellite imagery, and a long-form "paper" method page.

**Checked, and not checked**

- Typecheck, lint, 119 JS tests and the ETL tests pass; production build works.
- axe-core: 0 violations (contrast over the canvas checked by hand). Production build on localhost:
  first paint 108 ms, largest paint 272 ms, layout shift 0 (a floor, not real-world numbers).
- Looked at desktop and 375px. **Tablet width has not been checked.** The animation was judged from
  frames, not watched at speed in a live browser.

**Open items, roughly in order**

1. **Decide: push the branch / merge to `main`.** Then watch the Deploy run (the first with a
   working ETL job and the redesign).
2. **Smelting has no country data.** USGS publishes only mine and refinery output by country. The
   scrubber's middle is the ore journey (trade data), and the page says so. Options: ICSG smelter
   capacity, or ICMM facility counts and capacities. This is the stage CJ cares most about.
3. **Second mineral.** USGS has no refinery-by-country table for cobalt or rare earths; another
   source is needed (IEA outlook is the likely one). Do not hard-code figures from memory.
4. **Social card image (`public/og.png`, 1200x630)** and a rebuilt **explorer terrain image** both
   need Pillow (`pip install pillow`, build-time only; ask CJ first). The relief image is switched
   off until it is rebuilt in the warm palette (`tools/build_basemap.py` is already retinted).
5. Remaining design ideas: a custom wordmark, real imagery, a light method page (all deferred).
6. **`CLAUDE.md` pending action is still open:** enable "Allow GitHub Actions to create and approve
   pull requests" in repo settings. Raise it at the start of the next session.

**Small things to know**

- Prettier is not configured in the repo. When formatting by hand use
  `--no-semi --single-quote --print-width 110 --trailing-comma all`; running it with defaults
  rewrites a file into double quotes and semicolons. `AppShell.tsx` was reflowed once, so its diff
  is larger than the change.
- The README has an old encoding glitch (a replacement character where a multiplication sign
  should be) that predates this work.
- `npm install` printed an `npm audit` notice that predates this work and has not been looked at.

---

## 0c. Country roles, 12 October 2026

The country dossier opens with a role ("Processing hub", "Processing gap", "Mine exporter", ...) and
one or two sentences of numbers, generated by `countryRole` in `src/data/derive.ts` from the
country's own trade and site counts: rules tried in order, listed verbatim in the Sources & method
dialog (keep the two in step). Partners are tracked per kind of material so a sentence about ore
names who supplies the ore. The map's hover readout shows the role beside the country name.
Deliberately rule-based, not AI-written, so every label traces to figures on screen. Country names
from the World Bank are swapped for common ones at load (`COMMON_NAMES` in `load.ts`), e.g. DR Congo,
Russia, South Korea.

## 0b. Branch `design/flat-map`, 11 October 2026 — a flat-map alternative

CJ asked for a flat-map version alongside the globe, keeping the globe as a backup. Three versions
now exist: `main` (the live globe), `design/polish` (the polished globe, not merged), and this
branch, built on top of `design/polish`, which swaps the globe for a flat map.

- `src/components/MapCanvas.tsx` replaces `GlobeCanvas.tsx` with the same props and the same
  interactions (hover tooltips, click to select, click a country to focus, keyboard walk, +/−/reset).
  It draws on a 2D canvas in the Mercator projection (d3-geo), cropped at 78°N and 56°S like a web map (Equal Earth was tried first; CJ preferred Mercator's familiar look): a static layer (ocean, graticule,
  dot-matrix land, borders) re-rendered only when the view settles and reused, shifted and scaled,
  while panning; and a per-frame layer (arcs with halo, colour ramp and comet, landing pulses,
  glowing sites, highlights).
- **Where the map is cut** is chosen from the data (`chooseSeam` in `mapDynamics.ts`): among
  meridians clear of land south of 58°N, the one the least traded value crosses. For copper that is
  the Atlantic, centring the map on the Pacific at 150°E so Chile and Peru to China stay whole.
- **Fills the panel and wraps, like a web map (GeoGuessr's guess map was the reference).** The
  projection is fitted by height, so the cropped world (80°N to 58°S) fills the panel top to bottom
  at zoom 1, and the world repeats east–west: panning never hits an edge, flows crossing the map's
  cut take the short way across it (`shortWay`), and drawing and picking ask which copies are on
  screen (`copyOffsets`). Vertical pan is clamped (`clampWrapView`). The static layer is cached with
  a margin and re-rendered when a pan nears it; land for the dot matrix comes from a lat/lng mask
  painted once (rings crossing the 180th meridian are unwrapped first, or they paint stripes).
- **Terrain base map instead of the dot matrix.** `tools/build_basemap.py` (run by hand; needs numpy
  and Pillow) builds `public/basemap/`: `relief.webp` (shaded relief of land and sea floor from the
  AWS Terrain Tiles, zoom 4, tinted to the palette, already in Web Mercator).
  Tectonic plate boundaries and mountain-range labels were tried and cut at CJ's request. The
  map loads them after first paint; a "Terrain" section in the control column switches each on and
  off. Natural Earth's own download host is blocked by this environment's network policy, so the
  relief comes from the AWS tiles rather than Natural Earth's shaded-relief raster.
- **Borders** are engraved: a dark channel cut along each border with a bright hairline, plus a soft
  coastline. Zoomed past 2×, the map lazily loads Natural Earth 1:50m outlines (its own ~240 kB
  chunk) so borders stay smooth.
- **Panels:** an open dossier panel counts as covering the right of the map (`insetRight`), so the
  map slides out from under it and a focused country is fitted, with its partners, into what is
  visible. Pan and zoom rules are in `mapDynamics.ts` with tests.
- three.js and react-globe.gl are removed on this branch: the bundle drops from 2.4 MB to 0.49 MB
  (158 kB gzipped). `cameraDynamics.ts` keeps only the tap rules the map uses.

## 0a. Update, 11 October 2026 — interface overhaul

Supersedes the globe and layout notes in section 0 below where they disagree. The previous version is
preserved on the `backup/pre-redesign` branch and the `pre-redesign-2026-10-11` tag.

- **Fixed a real bug: arcs never drew on first load.** The arc-building effect was keyed on `arcs`,
  which is already populated on `GlobeCanvas`'s first render, before the globe exists, so it ran once,
  bailed, and never ran again until a filter changed. Every scene effect is now keyed on a `ready`
  flag set from a callback ref on the globe. (Section 0's "polling every frame" workaround for points
  is gone with the points layer it patched.)
- **Bloom removed.** At 300 arcs with additive blending it turned the globe into a white mass. Arcs
  now use normal blending, so overlaps converge on the arc colour rather than white.
- **Points are one `THREE.Points` draw call** with round sprites (filled = documented, hollow ring =
  low confidence), replacing globe.gl's cylinder points layer, its ring layer and the material patch.
- **Hover tooltips and click picking run in screen space** against cached positions (points first,
  then arc samples), so there is no per-move raycasting. Clicking land focuses that country; the
  ISO-numeric to ISO3 table in `src/data/geo.ts` was generated once with pycountry.
- **Filters split**: `stages` now picks site layers only; new `flowKinds` picks flows by the stage they
  leave (ore and concentrate / smelted intermediates / refined metal). The dollar slider and
  `?minValue=` are retired in favour of `topN` (25/100/300, `?top=`); `?country=` focuses a country.
- **New UI**: classification-style banner, console top bar with UTC clock, a control column (overview
  numbers, country search, layer switches, largest-flows list), a floating legend, a dossier panel with
  a country view (exports, imports, partners, sites), a sources footer and a "Sources & method" dialog.
  Tokens and rationale are in `src/styles/tokens.css`.
- **Camera dynamics reworked (same day, after CJ found spin and zoom fighting back).** Causes:
  a refit-on-resize effect snapped the view home whenever the phone address bar resized the
  viewport; any sub-5px press counted as a click, so the end of a pinch focused a country and flew
  the camera out; auto-rotate switched back on mid-drag; damping at 0.07 made the drag lag; globe.gl
  overrides rotateSpeed/zoomSpeed on every change and zooms toward the cursor before re-centring.
  Now: no camera moves except on explicit request, strict tap rules (quick, still, single-pointer),
  grab-tuned rotate speed re-applied after globe.gl's own listener, damping 0.14, zoom to centre
  with limits, double-tap zoom, +/−/reset buttons, and auto-rotate only as an idle screensaver.
  All the constants and rules are in `src/components/cameraDynamics.ts`, with tests. The drag feel
  (`GRAB_GAIN`, `DAMPING`) was verified numerically in a headless browser, not by hand on a phone.
- **Visual polish pass (`design/polish` branch).** Dot-matrix land painted into the surface texture
  (dots evenly spaced on the sphere, not the texture), a globe shader with a camera-relative key
  light and a fresnel rim, arcs as a thin core plus an additive halo with an exporter-to-importer
  colour ramp, a comet on its own phase per arc, a largest-first staggered draw-in, eased
  highlight and dim, landing pulses at the top ten importers, glowing smelter and refinery points,
  and a lighter interface (hairline-divided headline numbers, borderless layer switches, glass
  panels). Knobs: `DOT_SPACING_DEG`, `RIM_COLOR` and the rim maths in `GLOBE_FRAGMENT_SHADER`,
  `ARC_RADIUS_SCALE`, `ARC_HALO_SCALE`, `ARC_STAGGER_MS`, `ARC_COMET_SPEED`, `PULSE_COUNT`,
  `POINT_SPRITE_SCALE`. The globe shader output is sRGB-encoded, so small linear values read
  bright; that is why the rim is confined to the outer band.
- **Tuning knobs** now live at the top of `GlobeCanvas.tsx`: `HOME_VIEW`, `FILL`, the `OCEAN`/`LAND`
  texture colours, `BORDER_BASE_ALPHA`, the arc `base` alpha in `ARC_FRAGMENT_SHADER`,
  `ARC_RADIUS_SCALE`, and `POINT_REFERENCE_DISTANCE`. Stage shades are `stageShade` in `derive.ts`.

## 0. Update, 13 September 2026 — copper-only, real data, and a rebuilt globe

Start here; this supersedes the counts in sections 3 and 6 below. Everything in this section is
committed on `main`, typechecked, linted, and passing all 67 tests.

### The scope call: copper only, for now

On the plan-vs-build tradeoff, the call was to **stop tracking all four minerals at once and scope
down to copper**, to get a real critique of the app on one commodity before re-expanding. This did
**not** simplify the app or the ETL — the architecture was already built so a mineral is a config
edit, not a code change — what it did was let us sidestep the two genuinely hard data problems
(rare earths' missing mine-stage HS code, and the shaky NdPr price-proxy) while judging the design.

**To bring a mineral back**: flip its `"active"` field to `true` in
[`etl/config/minerals.json`](etl/config/minerals.json) (lithium, cobalt, and rare earths are
currently `false`), then re-run `python etl/pipeline.py`. Nothing else changes — the frontend, the
filters, and the ETL merge logic all already key off that flag.

### Real ETL data is now what's committed, not the seed

`public/data/` is no longer the 30-facility seed set — a full pipeline run for copper was executed
and committed:

| | Before (seed) | Now (real, copper only) |
| --- | --- | --- |
| Facilities | 30 (all 4 minerals) | 1,229 |
| Flows | 28 | 500 extracted, top 300 drawn |
| Countries | 17 | 99 |
| Data payload | 38 kB | ~960 kB |

Sources: ICMM v1.5 (facilities), ADB-WTO TiCM 2024 (flows), World Bank Pink Sheet (price),
World Bank country API (centroids). Section 6 below, about shipping real data, is now moot — it's
done — but the reasoning in it about the ICMM-coverage caveat and the TiCM raw-file decision (repo
visibility) still applies and hasn't been acted on.

### New: a value-threshold slider

`Filters` gained `minValueUsd` ([derive.ts](src/data/derive.ts)), round-tripping through the URL
like the other filters. A new "Value" control in [FilterRail.tsx](src/components/FilterRail.tsx)
(both the desktop rail and the mobile strip) filters flows below a dollar threshold, scaled on the
same square-root curve arc width already uses so the slider isn't wasted on the bottom 1% of a
$1k–$21B range. Facility points are deliberately **not** filtered by it — a flow only records
origin/destination country, not which specific mine or refinery it moved through, so there's no
honest way to tie a dollar threshold to one dot.

One interaction worth knowing about: the value slider and the existing 300-arc render cap can fight
each other. If the threshold you pick still leaves more than 300 flows, the globe won't visibly
change at all until the threshold climbs past the value of the current 300th-ranked flow, because
the cap was already dropping everything below that. The "N of M" numbers in the filter rail and
legend update immediately regardless, so the feedback isn't silent — but the globe itself can lag
behind what the slider says.

### The globe was substantially rebuilt

This was the bulk of the session, done in response to live feedback while looking at the running
app, ending in a deliberate rebuild to match **criticalatlas.com**'s globe (a competitor/reference
site — its actual JS bundle was read to reverse-engineer the technique, not guessed from
screenshots). Full detail is in the git history and in [GlobeCanvas.tsx](src/components/GlobeCanvas.tsx)'s
own comments; the short version:

- **Country borders and arcs are no longer a globe.gl layer.** They're raw Three.js objects (a
  `LineSegments` for borders, one `TubeGeometry` mesh per arc) with hand-written shaders, added
  directly into `globe.scene()`. The reason: globe.gl's declarative layers only support depth-buffer
  occlusion for "hide the far side of the globe," which hard-clips at the horizon. The shaders
  instead compute per-fragment whether a point faces the camera (`dot(surfaceNormal, viewDirection)`)
  and fade alpha smoothly between a dim floor and full strength — so the far hemisphere fades
  gracefully at any rotation instead of snapping off.
- **Arcs stay copper-colored**, not the rainbow criticalatlas.com uses, per instruction. Each arc
  shader does a one-time "grow" reveal plus a continuously traveling brightness band (replacing the
  old two-layer base/pulse dash trick from earlier in the session with one shader doing both jobs).
  Low-confidence flows get a dashed look and no traveling band instead.
- **Facility points are untouched** — still globe.gl's own `pointsData`/`ringsData` layers, per
  instruction, including the low-confidence dimming and ring treatment from earlier in the session.
- **The mouse-following "spotlight" highlight** criticalatlas.com has was deliberately left out, per
  instruction.
- **Camera**: `OrbitControls.autoRotate` + `enableDamping` are now on, giving a slow continuous idle
  turn and a momentum coast after a drag — matching criticalatlas.com's feel without hand-rolling a
  physics loop. It pauses automatically whenever something is selected or keyboard navigation is
  active, so the globe doesn't carry what you're looking at out of view.
- **Clicking an arc now needs a hand-built `Raycaster`**, since arcs aren't a globe.gl layer
  globe.gl's own click handling doesn't see. Confirmed working, including correctly resolving to
  whichever arc is geometrically nearest when two overlap on screen.

### Rough edges and tuning knobs, if you pick this back up

- **Two overexposure bugs were found and fixed by eye, not by a formula.** Both the border shader and
  the arc shader initially blew out to solid white at full density, because turning off depth testing
  (needed for the smooth far-side fade) also means overlapping objects can no longer occlude each
  other — every border segment or arc behind another one in screen space stacks additively instead.
  The alpha constants (`BORDER_BASE_ALPHA`, `BORDER_FAR_FLOOR` and the arc shader's `baseAlpha`
  values, all in GlobeCanvas.tsx) are tuned for the current density (full country topology, up to 300
  arcs) — revisit them if the arc cap or the topology resolution ever changes materially.
  `BORDER_FAR_FLOOR` was lowered again (0.16 → 0.07) on 13 September after CJ found the far-side
  countries too visible; the same knob if it ever needs to go the other way.
- **`ARC_RADIUS_SCALE` (currently `1`) was originally wrong by ~100x** — tubes were being built with a
  sub-pixel radius and were invisible until this was caught by inspecting the live Three.js scene
  graph directly, not by looking at screenshots. If arcs ever look wrong again after a change near
  the tube-geometry code, check this first.
- **No hover tooltip on arcs anymore.** globe.gl used to give this for free; supporting it now would
  mean raycasting on every `pointermove`, which wasn't judged worth the per-frame cost for
  information the detail panel already shows on click. Click and keyboard nav both still work fully.
- **Facility points also got the same facing-based dim-near-the-edge treatment** on 13 September
  (CJ: "dim the dots on the far side too"), by patching globe.gl's own point materials to a small
  `ShaderMaterial` with the same formula, rather than replacing the points layer entirely. Real depth
  testing stays on, so the existing far-side hide (proven working — confirmed a genuinely far-side
  point renders at zero alpha) is untouched; this only adds a graceful fade for points that already
  pass that test but sit near the horizon, so they stop looking untouched next to lines that were
  already fading.

  **Getting this to actually run took a real bug fix, worth remembering if you patch globe.gl
  internals again.** A dependency-array `useEffect` keyed on `[points, ...]` looked reasonable but
  never fired once the globe was actually ready: `GlobeCanvas` only mounts after the dataset has
  already loaded, so `points` is populated on the very first render and never changes identity again
  — there is no later render where the effect's dependencies change to give it a second chance, and
  `globeRef.current` was still `undefined` on that first render. The fix was to stop depending on
  React's dependency array for this at all: the effect now polls every frame via
  `requestAnimationFrame`, checking whether the globe exists yet and applying the patch when it does.
  It's cheap to run forever afterward, since an already-patched material fails the "is this a plain
  MeshLambertMaterial" check immediately. The arc-mesh-building effect nearby looks similar but
  doesn't have this bug, because `arcs` is read the same way and would have the identical problem if
  its one-extra-`requestAnimationFrame` retry hadn't happened to land after the globe ref populated —
  worth switching that one to the same polling pattern if it ever misbehaves.
- **This session's own sandboxed browser preview could not show live animation at all** — it reports
  its tab as backgrounded to the page's Visibility API even when active, which throttles
  `requestAnimationFrame` (confirmed via direct GPU pixel-diffing: zero change across several
  seconds). Everything animated — the arc grow/band, the ring pulse, the camera auto-rotate — was
  verified by code review and by reading real values back out of the live Three.js scene, not by
  watching it move. Worth a real look in an actual focused browser tab.

### What I'd do next

**Resolved 11 October 2026: CI's ETL check.** `deploy.yml` used to run
`python etl/pipeline.py --offline --no-manual --check`, which compared the committed `public/data/`
against the seed-fallback output and so failed on every push once real data was committed. That
blocked the 14 September deploy, so the live site stayed on the 1 September build. The step now
runs `--dry-run` (the fallback still has to validate, but no longer has to match), and the monthly
`refresh-data.yml` PR is the drift check. Its 3 October run confirmed that a full run reproduces the
committed data except for dates. The same fix stopped ICMM facilities stamping `last_updated` with
today's date, which rewrote all 1,229 rows on every refresh.

**⚠ Still open: `refresh-data.yml` cannot open its PR.** Both scheduled runs (3 Sept and 3 Oct) failed
at the last step with "GitHub Actions is not permitted to create or approve pull requests". Fix:
repo **Settings → Actions → General → Workflow permissions →** tick **"Allow GitHub Actions to
create and approve pull requests"**. CJ will do this; see `CLAUDE.md`.

0. **Keep iterating on how the arcs look.** CJ's read after the rebuild (13 September): better than
   before, but still not landed — no specifics on what's wrong yet, just that the look isn't there.
   Worth revisiting the tube radius scale, the traveling-band width/speed, and the base/highlight
   colour before adding anything new to the globe.
1. **Judge the copper-only result, then decide on re-expanding** to lithium/cobalt/rare earths — see
   the scope-call note above; it's a config edit away.
2. **The TiCM raw-file decision** (section 7, item 3 below) is now more pressing than it was — real
   trade data is shipping and shown, which was one of the three trigger conditions for stripping the
   raw extracts out of the repo.
3. **Re-tune the arc cap** (currently 300, in `derive.ts`) now that you're looking at a real 500-flow
   extract instead of the seed's 28 — see if 300 is still the right density judgement.
4. **Incorporate Mindat data** — flagged by CJ on 13 September as something to work on. Mindat is
   already named in section 8 below as a candidate for facility coverage beyond ICMM's
   member-reported large-scale operations, especially rare earths. No design work has started on
   this yet — it would need a new source module under `etl/sources/` (see `icmm_mining.py` for the
   shape one takes) and a look at Mindat's actual data access terms and format before anything else.

---

## 1. The short version

All six planned phases are built, committed, pushed, and deploying green. The app works, the data
contract holds, the ETL runs end to end against six real public sources, and both GitHub workflows
are live.

**The one thing that is not done is the thing that will most change how the app feels: the site is
still running on the 30-facility hand-authored seed dataset, not on real extracted data.** That was
deliberate, it is one workflow run away, and section 6 explains the choice and how to undo it.

| Phase | Scope | Status |
| --- | --- | --- |
| 0 | Repo, tooling, CI, Pages deploy | Complete |
| 1 | Data contract, schema validation, seed dataset, loader | Complete |
| 2 | Globe canvas: points, arcs, bloom, interaction | Complete |
| 3 | Dashboard shell: top bar, filter rail, detail panel, legend | Complete |
| 4 | ETL skeleton and refresh workflow | Complete |
| 5 | Polish: responsive, keyboard, reduced motion, states, README | Complete |

Health: 63 frontend tests, 48 ETL assertions, TypeScript, ESLint, Ruff check, Ruff format and the
production build all clean. Three CI jobs (`build`, `etl`, `deploy`) green on the latest push.
Roughly 6,200 lines of TypeScript and Python.

---

## 2. What was built this session

Five commits, on top of phases 0–3 which were already done.

| Commit | What it did |
| --- | --- |
| `27fc26b` | Phase 4 — ETL skeleton, six source modules, refresh workflow |
| `0b78d07` | Phase 5 — responsive layout, keyboard access to the globe, README rewrite |
| `02e0430` | Attribution: full source names in the legend, TiCM terms recorded |
| `d02a8c7` | CI fix — deterministic provenance dates, a working reproducibility check |
| `5a21280` | Recorded the TiCM raw-file decision and when to revisit it |

### Phase 4: the ETL

`etl/` reads six public sources through one uniform interface and writes the six files in
`public/data/` that the browser loads. No database, no service. It runs on a laptop or in a GitHub
Action.

| Source | Type | Writes | Note |
| --- | --- | --- | --- |
| World Bank country API | auto-fetch | `countries.json` | Capital-city coordinates as arc endpoints |
| World Bank Pink Sheet | auto-fetch | `prices.json` | Copper only — it carries nothing else we track |
| USGS Mineral Commodity Summaries | auto-fetch | `prices.json` | Prices for the other three, plus country production |
| ICMM Global Mining Dataset | manual drop | `facilities.geojson` | Geocoded sites with confidence ratings |
| ADB-WTO TiCM | manual drop | `flows.json` | Bilateral trade by HS code, 2024 |
| IEA Critical Minerals | manual drop | nothing | Mine-vs-refine supply, cross-check only |
| UN Comtrade | manual drop | nothing | Deliberately inert — needs a key a workflow cannot hold |

Auto sources fetch over the network and treat failure as a skip, not a crash. Manual sources read a
file a human dropped into `etl/raw/manual/<source>/`, and a missing file is the normal case. The
pipeline runs to a valid result with all of them absent.

**The design decision that mattered most**: seed data is a *fallback*, not a layer. When a real
source produces facilities or flows, the seed rows for that file are dropped whole rather than added
to — because the seed's Escondida and ICMM's Escondida are one mine with two ids, and mixing them
double-counts. Prices and country centroids merge key-by-key instead, because a price is identified
by mineral and year and a centroid by ISO3, so a real row displaces exactly the row it replaces.
That asymmetry matters: no single price source covers all four minerals, so dropping the whole
prices file the moment copper arrived from the Pink Sheet would leave three minerals unpriced.

Also: `etl/config/` holds everything that is a judgement rather than a fact — which HS codes are
active and what stage each represents, how each source spells our minerals, which USGS price series
to use and why, country name aliases, and unit conversions. Adding a fifth mineral is an edit to
those files. No component branches on a mineral id and no source module knows what copper is.

### Phase 5: polish

- **The globe is now keyboard-operable.** A WebGL canvas is normally unreachable by keyboard, which
  meant the detail panel — the only place a source, a confidence rating or an estimated-value
  warning appears — was openable by mouse alone. Tab to the globe, arrow keys walk the visible flows
  and sites with the camera following, Enter opens, Escape clears. Each move is announced to a
  screen reader.
- **Responsive below 768px.** The filter rail becomes a horizontal strip under the top bar and the
  detail panel becomes a sheet over the globe. Both are variants of the same components — nothing is
  hidden on a small screen. Bloom switches off there on cost grounds.
- **Camera altitude is computed from viewport aspect** rather than fixed. globe.gl's field of view
  is vertical, so a tall phone viewport cropped the sphere at any fixed distance.
- **Contrast fix**: the muted text colour was 4.2:1 on the page ground, under AA for the 10–11px
  sizes it is mostly used at. Now 4.9:1.

Verified in a real browser at desktop, tablet and mobile sizes, on both the dev server and the
production bundle, with no console errors.

---

## 3. What the app shows right now

> **Superseded — see section 0.** This describes the seed-data state as of 1 September; the app now
> runs on real copper data. Left as-is below as a record of that session.

Every bit of the seed dataset, with nothing filtered or capped. The arc cap is 300 and the seed has
28 flows, so it never fires.

| Mineral | Arcs (flows) | Points (facilities) |
| --- | --- | --- |
| Copper | 10 | 14 |
| Lithium | 7 | 6 |
| Cobalt | 6 | 6 |
| Rare earths | 5 | 6 |
| **Total** | **28** | **30** |

Plus 8 prices and 17 country centroids. The whole data payload is 38 kB.

**Why it looks sparser than 28 arcs.** The globe is a sphere, so you see about half at once. At the
opening camera position over Africa, only 6 arcs have both endpoints facing you and 5 are entirely
round the back. That skew is not random: China, Japan and Korea are the destination for 21 of the 28
flows, and they are all on the far side when you are looking at the Atlantic. Dragging east fills
the picture in noticeably.

### What a full data run produces, for comparison

| | Seed (live now) | Full ETL run |
| --- | --- | --- |
| Facilities | 30 | 1,364 |
| Flows | 2,000 (top 300 drawn) | 2,000 |
| Countries | 17 | 138 |
| Data payload | 38 kB | ~1.5 MB |

At that density the legend reports "showing the top 300 of 2,000 flows by value", which is a
visibly different picture. This has been run and verified to validate against the app's own schema —
it just has not been committed. See section 6.

---

## 4. Data gaps and honesty caveats you should know

This is the section to read before you go hunting for more data or judge what the app is telling
you. Every item here is a real limitation, not a bug.

### Rare earths have no mine-stage trade, and cannot

**There is no 6-digit HS code for rare earth ore or concentrate.** Customs authorities do not have a
box to tick for it. It ends up buried inside `253090`, "mineral substances not elsewhere specified",
which is a grab-bag that also carries spodumene — which is exactly why we already use that code for
*lithium's* mine stage. There is no way to split the rare-earth share out of it without inventing
the split.

Consequences you will notice:

- Rare-earth arcs are all `refine → refine`. All five of them.
- With the mine-stage filter on, rare earths contribute no flows at all. The stage filter was
  deliberately built to match on *either* arc endpoint so a refine-only mineral does not vanish
  entirely, and a test asserts this.
- Rare-earth *mines* do show as points — Bayan Obo, Mountain Pass, Mount Weld, and the
  low-confidence Kachin State district. It is only the arcs that are missing.

This is a hole in world trade statistics, not in our seed dataset. No source fixes it.

### We have rare-earth mining data we are throwing away

The USGS publishes rare-earth mine production by country and the pipeline reads it on every single
run: 18 countries for 2024, China 270,000 t, US 45,500 t, Australia 29,000 t, Myanmar 27,000 t. The
IEA gives the same shape for magnet rare earths.

**None of it reaches the interface**, because the data contract has no production table — the brief
specified facilities, flows, prices, countries and meta, and nothing else. The figures are read
purely to sanity-check flow volumes and then discarded.

This is the single highest-value upgrade available. Adding a production table would give rare-earth
mining, and every other mineral's country-level output, somewhere to land. See section 7.

### ICMM will not fill the rare-earth gap either

Their entire dataset carries 17 sites with any rare-earth token, 14 with a mine component. That is
up from 4, not up to hundreds. ICMM is built around large-scale operations reported by its members,
and most rare-earth capacity is not.

### Prices are thinner than they look

- The **World Bank Pink Sheet** is the reference series for exchange-traded metals, but it carries
  copper and nothing else we track. No lithium, no cobalt, no rare earths.
- The **USGS** fills the other three, but each needs a judgement about *which* published series to
  use. Those judgements are documented with reasoning in `etl/config/usgs_price_series.json`.
- **The rare-earth price is the least comfortable number in the project.** There is no published
  price for a mixed rare-earth oxide basket. The two USGS series are a cheap cerium-lanthanum
  mischmetal and an expensive NdPr oxide. We use NdPr, because it drives the economics of the magnet
  supply chain this app is about — but using it as a basket proxy *overstates* the value of
  low-value rare-earth trade. Every value derived from it is tagged `estimated` and labelled as such
  in the UI. Worth revisiting if you find a better series.

### Trade values and estimated values are different things, deliberately

A value that came from trade statistics is a traded value. A value that came from
`volume × average price` is an estimate, and the app never lets the two look alike: it gets a badge,
a plain-language warning, and the arithmetic that produced it shown in the detail panel.

Note a consequence of moving to real data: **TiCM reports values but not volumes**, so real trade
flows arrive with a real traded value and no estimate. The estimated-value code path currently runs
on the seed data's 14 estimated flows. After a full data run there would be zero estimated flows
until a volume-carrying source is added. The code path stays alive and tested regardless — the seed
now stores estimated flows with a null value and the pipeline derives it on every run.

### Choices made about trade direction that you may want to revisit

Each country pair appears twice in TiCM, once as the exporter's `Export` row and once as the
importer's `Import` row, and **the two disagree** — sometimes wildly. Chile to China under one code
reads $21.0bn as an export and $2,554 as an import, because they describe different physical
shipments.

We use exports: reporter as origin, partner as destination. Import rows only fill pairs that have no
export row at all, and those flows are marked low confidence. On the 2024 data that mirror fill
covered 3,799 country pairs — a meaningful share, so the low-confidence marking matters.

### Other things the raw data does that the pipeline has to handle

All confirmed by reading the actual files, and all things that would silently corrupt output if
missed:

- **A TiCM file holds far more HS codes than its filename says.** The 740100 extract carries 42
  codes. Every file is read whole and filtered on the codes the config marks active.
- **The same code appears in several files.** 4,676 duplicate rows in the 2024 extracts. Without
  deduplication, rare earths get counted three times.
- **Aggregate partners sit alongside real ones.** 6,609 rows had "World" or "European Union" on one
  side. Summing those with their members doubles the total.
- **Lithium units differ by a factor of 5.3.** The USGS reports contained lithium; our flow volumes
  are lithium carbonate equivalent. The cross-check caught this by flagging Australia as exporting
  five times what it mines.

### Country coordinates are capitals, not centroids

They come from the World Bank country API — an official, versioned, no-auth list. It means
Australia's arcs land on Canberra rather than in the middle of the continent. Recorded in
`meta.json` and the README because a coordinate that looks like a centroid and is not should not be
quiet. Four places the list omits (Taiwan, French Guiana, Montserrat, the Holy See) are hand-added.

### Low confidence is visible without reading anything

Low-confidence facilities are drawn faint and flush against the sphere while verified ones stand
proud of it. Low-confidence flows are dashed. The difference survives greyscale and colourblindness,
and does not disappear under reduced motion. ICMM rates sites High, Moderate or Very Low; only High
maps to our `high`. Moderate and Very Low both map to `low`, so a moderately-sourced point is never
promoted to look verified.

### The country name resolver refuses to guess

A name it cannot match to an ISO3 code is counted, reported in the run log, and its rows dropped —
never fuzzy-matched to the nearest neighbour, because a trade flow attributed to the wrong country
is worse than a missing one. On the 2024 data this drops a handful of rows. Watch the run log after
any source update; a new spelling shows up there.

### UN Comtrade is wired in but deliberately inert

Its API needs a subscription key, and the pipeline runs unattended in a public GitHub Action where a
committed key is a leaked key. The module reports a skip on every run naming what it would need,
rather than pretending to be implemented. TiCM's gaps stay gaps.

---

## 5. Things you may want to change, and how hard each is

Roughly ordered by effort. This is aimed at UI feedback — knowing what is a config edit versus an
architecture change should help you aim.

### Data edits, no code

- **Mineral colours, glow intensity, display order, names** — `etl/config/minerals.json`, then
  re-run the pipeline. The whole UI reads from this.
- **Which HS codes count, and what stage each represents** — same file. Codes marked inactive are
  retained deliberately (copper semis, alloys, batteries) so switching one on later is a data edit.
- **Adding a fifth mineral** — a row in `minerals.json`, source spellings in
  `commodity_aliases.json`, a price series in `usgs_price_series.json`. No component changes.
- **Which USGS price series to use** — `usgs_price_series.json`, which carries the reasoning for
  each current choice.
- **How many flows survive per mineral** — currently the top 500 by value, in
  `etl/sources/ticm_trade.py`.

### Single-file CSS or component changes

- **Colours, type scale, spacing, border radius** — all in `src/styles/tokens.css`. There are no
  hardcoded hex values in components. The palette is deliberately near-monochrome so that every
  saturated pixel on screen is a mineral; if you want the chrome to carry its own accent colour,
  that is a token change but it is also a reversal of the design's central idea.
- **Arc width scale** — square root today, in `src/data/derive.ts`. Linear makes copper a solid band
  and everything else a hairline. The legend reads the same function, so the swatches and the arcs
  cannot drift apart.
- **How many arcs are drawn before the cap** — `DEFAULT_ARC_CAP` in `derive.ts`, currently 300. Past
  a few hundred the frame rate suffers.
- **Point size by stage, colours, bloom strength and threshold** — `src/components/GlobeCanvas.tsx`.
- **What the detail panel shows** — `src/components/DetailPanel.tsx`.

### New feature, but the seam already exists

- **Year, region or confidence filters.** `FilterRail` and the `Filters` type in `derive.ts` were
  built for this: a new filter is a field on the type, a clause in two match functions, and a block
  in the rail. Not a layout change.

### Architecture change

- **A production table** (see section 7). Touches the schema, the loader, the ETL and the UI.
- **Time series / animating a year slider.** The contract carries a year per flow, so the data
  supports it, but the app currently has no concept of a time axis.

---

## 6. The seed-versus-real-data decision

> **Superseded — see section 0.** Real data shipped on 13 September. Left as-is below because the
> reasoning (and the ICMM-coverage caveat at the end) is still worth knowing.

`public/data/` is still the seed dataset. This was a deliberate call, and the reasoning is worth
knowing because it is the first thing you may want to reverse.

**Why it was left:** swapping 30 checkable facilities for 1,364 and 28 flows for 2,000 is a change
worth reading a diff for, and the brief scoped this session as a scaffold rather than a data
project. The `refresh-data.yml` workflow exists precisely to deliver that change as a reviewable
pull request rather than a commit nobody looked at.

**What is committed is exactly what `python etl/pipeline.py --offline --no-manual` produces**, and
CI asserts that on every push. So `public/data/` is genuinely generated output, not a hand-edited
file nobody can reproduce.

**To ship real data**, either:

- Run `refresh-data.yml` from the Actions tab (`workflow_dispatch`), review the PR it opens, merge.
- Or locally: `python etl/pipeline.py && npm test`, then commit.

Expect: 1,364 facilities, 2,000 flows, 138 countries, ~1.5 MB of data. The globe draws the top 300
arcs and says so in the legend.

### One caveat before you merge it

The full run's facilities come from ICMM, whose coverage is uneven by mineral — 1,054 copper sites
but 17 rare-earth ones. The globe will look dramatically denser around copper and barely changed
around rare earths. That is real, not a bug, but it is worth expecting so it does not read as a
failure.

---

## 7. Next steps, in the order I would do them

### 1. ~~Ship the real data — one workflow run~~ Done, 13 September

Shipped locally rather than via the workflow PR this described, but the outcome is the same — see
section 0.

### 2. Add a production table to the contract — the biggest single upgrade

We are currently reading country-level mine and refinery production from the USGS and the IEA on
every run and discarding it. A production table would:

- Give rare-earth mining a visible presence for the first time.
- Show the mine-versus-refine concentration story directly — that the DRC mines the cobalt and China
  refines it — which is arguably the single most important fact in critical minerals and which the
  app currently cannot state.
- Give the globe something to draw for stages and minerals that have no trade data.

Scope: a seventh file and schema, loader changes, an ETL merge path (the extract logic already
exists and works), and a UI decision about how to render it — country-level choropleth, sized
markers at country centroids, or a panel figure. Probably the largest remaining piece of work, and
the one that most changes what the app can say.

### 3. Take the raw TiCM extracts out of the repo — once real data is shipping

Deferred deliberately, with the reasoning in the README under "The raw TiCM extracts: still in the repo".
Short version: ADB-WTO permit non-commercial reuse with attribution, which we do. But TiCM is a
middleman for UN Comtrade data, and its terms pass Comtrade's bulk-redistribution limits through to
us. 24 MB of raw bilateral rows in a public repo looks more like mirroring than using. The derived
`flows.json` is unaffected — it is aggregated, capped and credited.

**Order matters**: run the refresh and merge its PR *first*, so the derived data is banked, then
`git rm -r --cached etl/raw/manual/adb-wto-ticm/` and gitignore it. Do it the other way round and
you are stuck on seed flows until someone re-downloads by hand.

### 4. Custom domain

DNS records are in the README. Three steps, all in a browser: add the records at your registrar, set
the custom domain in repo settings, tick Enforce HTTPS once the certificate issues.

### 5. Filters the rail was built for

Year, region, confidence. The seam exists; each is a small piece of work.

---

## 8. Where to hunt for more data

Concrete candidates, with what each would actually add. Ordered by what I would chase first.

### Fills a real gap

- **UN Comtrade direct** (<https://comtradeplus.un.org>) — a subscription key would let us fill the
  pairs TiCM does not cover and reduce reliance on mirrored import rows. The module is already
  wired; it needs a key and a fetch implementation. Note the key cannot live in the public workflow.
- **A volume-carrying trade source.** TiCM gives values, not tonnages. Anything that reports trade
  in tonnes would let the estimated-value path work on real data and let you compare physical flows
  rather than dollar flows — which behave very differently when prices swing, as lithium did.
- **S&P Global Market Intelligence / Mining Intelligence, or Mindat** — for facility coverage beyond
  ICMM's member-reported large-scale operations, especially rare earths. Commercial, but the gap
  they would fill is the one most visible in the app.
- **A rare-earth basket price index.** Argus, Fastmarkets and Asian Metal all publish REO basket
  prices commercially. Any of them would replace the NdPr proxy that is currently the weakest number
  in the project.

### Would deepen what exists

- **USGS Mineral Industry Surveys** — monthly and annual commodity detail beyond the Mineral
  Commodity Summaries we already read. Same publisher, same no-auth access, more granularity.
- **IEA Critical Minerals Data Explorer, refreshed annually** — we hold the 2026 workbook; it is a
  manual download each year.
- **BGS World Mineral Statistics** (<https://www2.bgs.ac.uk/mineralsuk/statistics/>) — long
  historical production series, which would support a time axis.
- **Company disclosures** for facility capacity. `capacity_tonnes_per_year` is nullable and
  currently null for every ICMM record, because ICMM v1.5 publishes no capacity column. The detail
  panel renders it as "not recorded". Filling it would make facility points meaningful in size, not
  just position.

### Worth knowing about, lower priority

- **EITI** (<https://eiti.org>) for governance and payment data by country.
- **World Bank Pink Sheet** already integrated; watch whether they ever add lithium or cobalt, at
  which case the pipeline picks it up with no code change because it matches on mineral name.
- **Natural Earth / geoBoundaries** if you ever want real polygon centroids instead of capital
  cities, or country polygons for a choropleth.

---

## 9. Open questions for you

1. **Ship the real data now, or keep the seed while iterating on UI?** The seed is easier to reason
   about while making design changes; the real data is more honest about what the app is for.
2. **Is the density right at 300 arcs?** That cap is a frame-rate judgement made before real data
   existed. Worth re-judging once you see 2,000 flows.
3. **Does the near-monochrome chrome work for you?** The design's central idea is that every
   saturated pixel is a mineral. It is defensible but it is a strong constraint, and reversing it is
   a token-file change.
4. **Is the production table worth the work?** It is the biggest remaining piece and the one that
   most changes what the app can say. It is also not in the original brief.
5. **Repo visibility.** It is public now, which is fine, but section 4 and step 3 of section 7 are
   both about consequences of that.

---

## 10. Reference

### Commands

```bash
npm install
npm run dev          # dev server
npm run build        # static bundle into dist/
npm run preview      # serve the built bundle
npm run typecheck
npm run lint
npm test

pip install -r etl/requirements.txt
python etl/pipeline.py                         # everything reachable
python etl/pipeline.py --offline               # no network
python etl/pipeline.py --no-manual             # ignore the manual drops
python etl/pipeline.py --offline --no-manual   # what a bare CI runner sees
python etl/pipeline.py --dry-run               # validate and report, write nothing
python etl/pipeline.py --check                 # fail if the run would change public/data
python etl/test_pipeline.py
python -m ruff check etl/ && python -m ruff format --check etl/
```

### Where things live

| Path | What |
| --- | --- |
| `src/data/schema.ts` | The data contract. Single source of truth for all six files. |
| `src/data/load.ts` | Fetch, validate, join, and check references between files. |
| `src/data/derive.ts` | Filtering, value resolution, arc geometry, the width scale. |
| `src/components/GlobeCanvas.tsx` | The globe. Presentational — props in, callbacks out. |
| `src/components/AppShell.tsx` | Owns all state and data loading. |
| `src/styles/tokens.css` | Every colour, size and spacing value. |
| `etl/pipeline.py` | The orchestrator. |
| `etl/contract.py` | Python mirror of `schema.ts`. |
| `etl/sources/` | One module per source, all satisfying `base.py`. |
| `etl/config/` | Everything that is a judgement rather than a fact. |
| `etl/seed/` | The hand-authored fallback dataset. |
| `etl/raw/manual/` | Committed human-dropped source files. |
| `public/data/` | Generated output. What the browser loads. |
| `README.md` | Setup, deployment, DNS, sources, licences. |
| `etl/README.md` | How the pipeline works and how to refresh each source. |
| `PROGRESS.md` | Phase-by-phase log and every assumption made without asking. |

### Documents worth reading next

- `README.md`, section "Before this runs on real data" — the TiCM decision in full.
- `etl/README.md`, section "Seed data is a fallback, not a layer" — why the merge rules are what
  they are.
- `PROGRESS.md`, "Assumptions and deferred items" — every call made without asking, listed so it can
  be reversed cheaply.

### Licences

MIT for the code. Data carries its sources' licences: ICMM Global Mining Dataset and IEA Critical
Minerals Data Explorer are CC BY 4.0; USGS is public domain; World Bank data is CC BY 4.0; ADB-WTO
TiCM permits non-commercial reuse with attribution. Commercial use of any of it needs clearance from
the publishers.
