# MineralFlows

> **GMIS development branch:** `feat/gmis-copper-integration` adds local UN
> Comtrade ingestion for [seven requested materials](MATERIAL_SCOPE.md) under
> `etl/gmis/`. The existing public map and
> committed datasets remain the MineralFlows baseline. See [DEPLOYMENT.md](DEPLOYMENT.md)
> and [CODEX_HANDOFF.md](CODEX_HANDOFF.md) for a clean-PC rebuild and hand-off;
> read [KNOWN_LIMITATIONS.md](KNOWN_LIMITATIONS.md) before
> treating the prototype as worldwide coverage.

The GUI now has **Map** and **Thailand trade** workspaces. Thailand trade lists
the seven requested materials and their HS 2022 starter categories. It shows
Thailand Ministry of Commerce monthly import and export values for each code,
plus year-to-date values, with each product form kept separate. The browser
checks the Ministry API on load, hourly, and on **Refresh now**; if the API is
unavailable it labels and displays the saved snapshot. It also shows the World
Bank's dated monthly price series for gold, silver, aluminium, and copper. A
scheduled GitHub Action checks the official workbook and Thailand trade API
daily and opens a PR when either saved dataset changes. The app does not
display local Comtrade sample records. A selection can be shared as
`?workspace=materials&material=gold`; copper links back to the existing map.

The price feed is `public/data/gmis_prices.json` and Thailand's trade snapshot is
`public/data/gmis_thailand.json`. Rebuild them on another PC with
`python etl/gmis/refresh_prices.py` and `python etl/gmis/refresh_thailand.py`
after installing `etl/requirements.txt`. The trade source is the [Thailand
Ministry of Commerce import API](https://tradereport.moc.go.th/opendata/importharmonizecountries)
and [export API](https://tradereport.moc.go.th/opendata/exportharmonizecountries),
which the government catalog lists under Creative Commons Attribution. The
snapshot records the period, source, retrieval date, code, direction, partner
count, and USD values. The price feed
records the workbook URL, SHA-256, retrieval date, period, and original units.
The browser gets the latest published monthly trade data directly from the
source. The daily Action keeps a fallback snapshot in GitHub; it does not
provide intraday trade transactions or prices. Merging its reviewed PR triggers
the existing Pages deployment.
Thailand's trade observations cover the two configured starter codes for each
material; they are not full-material import or export totals. The separate map
still has published Thailand routes only for copper. Steel's public monthly
production source and titanium's annual USGS source are linked in the GUI.

A static, client-only web app that visualises critical mineral supply chains on an interactive map:
where minerals are mined, processed, and refined, and how they move between countries. Flow lines
are sized by market value, and every value derived from volume × price is labelled as an estimate
wherever it appears. The interface is styled as an operations console: a control column of layers,
a country search and the largest flows; a full-bleed map you can pan, zoom, hover and click; and a
dossier panel for whatever is selected, including a plain-English summary of each country's role in
the trade.

**The front door is a map you can get lost in.** The page opens with a short guided pass over one
real map: where copper is mined, then where it is refined, then the trade routes between them, and
then it hands the map over. Three buttons along the top flip between those lenses at any time. The
map is a proper slippy map (MapLibre, Web Mercator): drag in every direction, scroll or pinch to
zoom from the whole world down to a single pit, and satellite imagery fades in as you close in on a
place (or stays on if you press Satellite). Click a country for its dossier, a mine, smelter or
refinery for its record (with the nearest site at the other end of the chain and the operator's other
sites), or a route for who ships to whom. Search finds countries and sites; "Take me somewhere" drops
you on a random one. China mines about 8% of the world's copper and refines about 48%; Peru mines
about 12% and refines about 1%. The summary plate has the ranked table, a plain-language read of how
concentrated it is, the "lose this country" arithmetic, a copy link and a CSV. Figures come from
`public/data/production.json`, built from the USGS Mineral Commodity Summaries; see "Sources &
method" in the app for what they do and do not show, and
[`src/styles/palette.ts`](src/styles/palette.ts) for how the colours were chosen and
validated (verdigris ore, copper metal, gold smelter heat, on warm graphite). Satellite imagery and
place labels are Esri World Imagery, loaded live and credited on the map. A year slider runs the
mined and refined pictures from 2020 to 2025 (USGS back-releases, so China's refining share moves
from 40% to 48%), and zoomed in, each mine shows its satellite-mapped footprint
(Maus et al. 2022, CC BY-SA 4.0).

**Currently scoped to copper only.** The app and ETL support four minerals (copper, lithium, cobalt,
rare earths) end to end, but as of 13 September 2026 lithium, cobalt, and rare earths are switched
off in [`etl/config/minerals.json`](etl/config/minerals.json) (`"active": false`), to judge the app
on one commodity before re-expanding — see [`HANDOFF.md`](HANDOFF.md), section 0, for the reasoning.
Flip a mineral's `active` flag back to `true` and re-run the pipeline to bring it back; nothing else
changes.

Live at <https://cjt3-alt.github.io/mineralflows/>.

There is no application backend. The map reads its baseline flat files from the
same origin; the Thailand workspace also calls the Ministry of Commerce API
directly from the browser, with a checked-in fallback snapshot. There is no
database or server rendering in the web app.

## What is here

- **The app** — a dashboard with the map at its centre. The left column has headline numbers, a
  country search, separate layer switches for sites (mines, smelters, refineries) and flows (ore and
  concentrate, smelted intermediates, refined metal), a Top 25/100/300 control, a terrain switch,
  and a clickable list of the largest flows. Hover anything on the map for a tooltip; click a flow
  or site for its record, or a country for its dossier. Every source is credited by name in the footer and in the
  "Sources & method" dialog. Filters round-trip through the query string (`minerals`, `stages`,
  `flows`, `top`, `country`), so a view is a link.
- **The data contract** — [`src/data/schema.ts`](src/data/schema.ts) is the single source of truth
  for the six files in `public/data/`. Everything validates against it on load and fails loudly,
  naming the record that broke.
- **The ETL** — [`etl/`](etl/) reads six public sources, normalises them to that contract, and
  writes `public/data/`. See [`etl/README.md`](etl/README.md).

## The data in the app right now is real, not the seed dataset

As of 13 September 2026, `public/data/` is the output of a real `python etl/pipeline.py` run against
the copper-only config above: 1,229 ICMM facilities and up to 500 ADB-WTO TiCM flows (the map draws
the largest 100 by default, up to 300, and the legend says so). Sources: ICMM v1.5, ADB-WTO TiCM 2024, World
Bank Pink Sheet, World Bank country API — see the data sources table below.

The hand-authored 30-facility seed dataset (`etl/seed/`) still exists and is still what the pipeline
falls back to when a source is unreachable — offline, or on a bare CI runner with no manual drops —
so that fallback path stays exercised. It is not what ships in `public/data/` anymore.

To refresh: `python etl/pipeline.py` locally, or run [`refresh-data.yml`](.github/workflows/refresh-data.yml)
from the Actions tab, which opens a PR with the diff rather than committing it silently.

## Development

```bash
npm install
npm run dev        # vite dev server
npm run typecheck  # tsc --noEmit
npm run lint       # eslint
npm test           # vitest
npm run build      # static bundle into dist/
npm run preview    # serve dist/ locally
```

The ETL has its own toolchain and its own tests:

```bash
pip install -r etl/requirements.txt
python etl/pipeline.py --offline --no-manual
python etl/test_pipeline.py
python -m ruff check etl/ && python -m ruff format --check etl/
```

## How to read the map

- **It is a web-map Mercator, centred where the trade runs.** The map fills its panel top to bottom
  (cropped at 80°N and 58°S, as web maps crop the poles) and repeats east–west: drag in either
  direction and you come back round. It is cut where the least traded value crosses, which for
  copper puts the Pacific in the middle, so Chile and Peru to China stay whole; any flow that does
  cross the edge takes the short way across it. Like any Mercator map it enlarges land toward the
  poles. The rules are in [`src/components/mapDynamics.ts`](src/components/mapDynamics.ts).
- **Data is warm, interface is cool.** Everything copper-to-gold is data. The one cyan accent
  marks what you are pointing at — hover, selection, the focused country, the keyboard cursor — so
  "what am I looking at" is always the cyan thing. Red only ever means caution.
- **The base map is real terrain.** Shaded relief of land and sea floor, tinted to the palette, so
  mountain belts like the Andes, where much of the world's copper is mined, read at a glance. Built
  offline by [`tools/build_basemap.py`](tools/build_basemap.py) from the AWS Terrain Tiles, and
  switchable under Terrain. Country borders are engraved into it as a fine line in a dark channel;
  zoomed in past 2×, more detailed Natural Earth 1:50m outlines load so borders stay smooth.
- **Points are sites**, glowing dots shaded and sized by stage: small dark mines, larger mid-copper
  smelters, the largest and brightest refineries, because processing is where the concentration
  this app is about actually sits. Points have no capacity data, so size shows stage, not output.
- **Arcs are flows**, coloured by what they carry (dark copper for ore and concentrate, mid copper
  for smelted intermediates, pale gold for refined metal), brightening from exporter to importer,
  with width and opacity on a square-root value scale. Each arc draws in once, largest first, and
  carries a comet from exporter to importer; the ten largest import destinations pulse.
- **Selecting dims everything else**, so the selected flow or site stands alone; focusing a country
  narrows the flows to that country's trade and dims sites elsewhere.
- **Country dossiers explain themselves.** Each opens with a role — processing hub, processing gap,
  mine exporter, and so on — and a sentence or two of numbers, generated by fixed rules from the
  country's own data (`countryRole` in [`src/data/derive.ts`](src/data/derive.ts); the rules are
  listed in the Sources & method dialog). Net positions say what they cover: ore, intermediates and
  refined metal, not scrap or finished products.
- **Low confidence is visible without reading anything.** Low-confidence sites are hollow rings;
  importer-reported-only flows are dashed and carry no glow or comet. When most of a country's
  exports are known only from its buyers' records (Russia, in this data), its dossier says so.
- **Estimated values never look like traded ones.** A value derived from volume × price carries a
  badge, a plain-language warning, and the arithmetic that produced it.
- **The view only moves when you move it.** Drag to pan, with a short glide; scroll or pinch to
  zoom about the pointer; double-click or double-tap to zoom in; or use the +/−/reset buttons (or
  the +, − and 0 keys). Clicking a country filters to it without moving the map; search, dossier
  links and the largest-flows list fly to what you picked, and an open dossier panel counts as
  covering the right of the map, so the country you focused is never hidden behind it.

The map draws the largest 25, 100 or 300 flows (100 by default); past a few hundred the picture is
noise. The legend says how many of how many are drawn, and the totals in the control column count
every flow, drawn or not.

## Keyboard and accessibility

- **The map is reachable by keyboard.** A canvas normally is not, which would leave the detail
  panel — the only place a source, a confidence rating, or an estimate warning appears — openable
  by mouse alone. Tab to the map, then arrow keys walk the visible flows and sites, Enter opens the
  one under the cursor, Escape clears it. The map follows, and each move is announced to a screen
  reader.
- The detail panel takes focus when it opens, closes on Escape, and hands focus back.
- Focus is always visible and always the same shape.
- `prefers-reduced-motion` turns off the arc draw-in, comets, landing pulses, the pan glide and the
  map's animated moves.
- Below 768px the control column moves into a "Layers & search" drawer and the dossier becomes a
  sheet over the map. Nothing is hidden on a small screen.

## Installed versions

Resolved against the npm registry and PyPI on 2026-08-31, not pinned from memory. The 3D globe's
`react-globe.gl` and `three` were removed in October 2026 when the app moved to a flat map. In
November 2026 the hand-drawn canvas map was replaced by `maplibre-gl`, and `d3-geo` went with it.

| Package             | Version  |
| ------------------- | -------- |
| vite                | 8.2.2    |
| react / react-dom   | 19.2.8   |
| typescript          | 6.0.3    |
| maplibre-gl         | 5.24.0   |
| tailwindcss         | 4.3.3    |
| zod                 | 4.5.4    |
| vitest              | 4.1.11   |
| eslint              | 10.9.1   |
| typescript-eslint   | 8.68.0   |
| pandas              | 3.0.5    |
| requests            | 2.34.2   |
| openpyxl            | 3.1.5    |
| ruff                | 0.16.5   |

### Deliberate deviations from the brief

**TypeScript is 6.0.3, not the latest 7.0.2.** `typescript-eslint@8.68.0` declares a peer range of
`typescript >=4.8.4 <6.1.0`. Installing TypeScript 7 would leave linting unsupported. 6.0.3 is the
newest release inside that range, pinned as `~6.0.3` so a 6.1 release cannot drift out of it.
Revisit when typescript-eslint ships TS 7 support.

**Vite `base` is `./`, not `/`.** A relative base makes one build work in all three places this is
served from: the project page at `cjt3-alt.github.io/mineralflows/` (live now, before DNS is cut
over), the apex domain once it is, and a plain static file server. An absolute `/` base would 404
every asset at the `github.io` URL. There is no client-side router, so a relative base costs
nothing.

**`world-atlas` and `topojson-client` are dependencies.** Country borders need real geometry and
runtime API calls are not allowed, so public-domain Natural Earth country topology is served from
the same origin: the 1:110m set is bundled for first paint, and the 1:50m set is split into its own
chunk that the map fetches only when zoomed in (`MapCanvas.tsx`).

**Country coordinates are capital cities, not polygon centroids.** They come from the World Bank
country API, which is an official, versioned, no-auth list. It means Australia's arcs land on
Canberra rather than in the middle of the continent. Recorded here, in `meta.json`, and in
[`etl/sources/worldbank_countries.py`](etl/sources/worldbank_countries.py), because a coordinate
that looks like a centroid and is not should not be quiet.

## Deployment

Pushes to `main` run [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml): typecheck,
lint, test, build, and publish `dist/` to GitHub Pages via the official Pages actions. A parallel
job lints and tests the ETL and checks that an offline run still produces a valid dataset
(`python etl/pipeline.py --offline --no-manual --dry-run`). It deliberately does not compare against
the committed `public/data/`, which is a full real run and can never equal the offline seed fallback;
`npm test` validates the committed files against the schema instead, and changes to them arrive as
reviewed refresh PRs.

[`refresh-data.yml`](.github/workflows/refresh-data.yml) runs on the 3rd of each month and on
demand. It runs the pipeline, validates the output with the app's own test suite, and opens a pull
request if `public/data/` changed. It cannot fetch trade flows (TiCM has no API and its extracts are
no longer in the repo), so it fails rather than replace real flows with seed ones; the monthly trade
refresh runs locally or via an agent — see [`etl/AUTOMATION.md`](etl/AUTOMATION.md). Never a push to `main` — a silent auto-commit of a bad extract is
the failure worth designing against.

### Manual steps

These cannot be done from code and are yours to do in the browser.

1. **Repo settings → Pages → Build and deployment → Source: GitHub Actions.** Without this the
   workflow's deploy job fails. Once, and it is already done.
2. **Repo settings → Pages → Custom domain: `mineralflows.com`**, then tick **Enforce HTTPS** once
   the certificate is issued (up to an hour after DNS resolves).
3. **Add the DNS records below** at your registrar, before step 2.
4. **Refresh trade data monthly** — the raw TiCM extracts were removed from the repo on
   21 October 2026 (below), so this is a local or agent-run step. See
   [`etl/AUTOMATION.md`](etl/AUTOMATION.md).

#### The raw TiCM extracts: removed from the repo

`etl/raw/manual/adb-wto-ticm/` held 24 MB of raw bilateral trade CSVs, about 130,000 rows straight
out of critmin.org. They were committed while the app ran on seed data so the monthly refresh could
produce real flows unattended. Real data has since shipped, and the ADB-WTO terms require third-party
data (most of TiCM originates with UN Comtrade) to keep to that provider's limits, which restrict
mirroring the database wholesale. A public repo holding 130,000 unmodified rows looks more like
mirroring than reuse, so the directory is now untracked and gitignored. The files are still on the
maintainer's disk; they remain in git history, and rewriting history (`git filter-repo` or a fresh
repo) is only worth doing if a publisher objects.

**Unaffected:** the derived `flows.json` the app loads — aggregated across HS codes, capped by value,
and credited. That is a published finding, which every party here permits.

**The cost:** the pipeline reports a skip and falls back to seed flows when the extracts are absent
(tested), so refreshing trade data is now a local download plus a PR, not something the Action can do
alone. `refresh-data.yml` refuses to open a PR whose output fell back to seed data.

There is deliberately no `public/CNAME`. When Pages publishes from Actions rather than from a
branch it ignores `CNAME` in the artifact — the custom domain lives in repo settings, which is what
step 2 sets.

### DNS records for `mineralflows.com`

Apex A records, from GitHub's Pages documentation:

| Type | Name | Value             |
| ---- | ---- | ----------------- |
| A    | `@`  | `185.199.108.153` |
| A    | `@`  | `185.199.109.153` |
| A    | `@`  | `185.199.110.153` |
| A    | `@`  | `185.199.111.153` |

Apex AAAA records, if your registrar supports IPv6:

| Type | Name | Value                  |
| ---- | ---- | ---------------------- |
| AAAA | `@`  | `2606:50c0:8000::153`  |
| AAAA | `@`  | `2606:50c0:8001::153`  |
| AAAA | `@`  | `2606:50c0:8002::153`  |
| AAAA | `@`  | `2606:50c0:8003::153`  |

And a CNAME so `www` redirects to the apex:

| Type  | Name  | Value                |
| ----- | ----- | -------------------- |
| CNAME | `www` | `cjt3-alt.github.io` |

The CNAME target has no repository name in it. Verify the A record IPs against
<https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site>
before relying on them; GitHub has changed them before.

## Reactivating lithium, cobalt, or rare earths — or adding a fifth mineral

The app is currently scoped to copper only (see the top of this file). To bring back one of the
other three, which are already fully configured: flip its `"active"` field to `true` in
[`etl/config/minerals.json`](etl/config/minerals.json) and re-run the pipeline. Nothing else changes.

To add a genuinely new, fifth mineral: add a row to `etl/config/minerals.json` with its HS codes and
the stage each code represents, add its source spellings to
[`etl/config/commodity_aliases.json`](etl/config/commodity_aliases.json), give it a price series in
[`etl/config/usgs_price_series.json`](etl/config/usgs_price_series.json), and run the pipeline. No
component branches on a mineral id, and no source module knows what copper is.

## Data sources

| Source | Licence | Used for |
| --- | --- | --- |
| [World Bank country API](https://datahelpdesk.worldbank.org/knowledgebase/articles/898590-country-api-queries) | CC BY 4.0 | Country coordinates and canonical names |
| [World Bank Pink Sheet](https://www.worldbank.org/en/research/commodity-markets) | CC BY 4.0 | Copper prices |
| [USGS Mineral Commodity Summaries](https://www.usgs.gov/centers/national-minerals-information-center) | Public domain | Prices and country production |
| [ICMM Global Mining Dataset](https://www.icmm.com/en-gb/research/social-performance/2025/global-mining-dataset) | CC BY 4.0 | Facilities |
| [ADB-WTO TiCM](https://critmin.org) | Non-commercial reuse with attribution | Bilateral trade flows |
| [IEA Critical Minerals Data Explorer](https://www.iea.org/data-and-statistics/data-tools/critical-minerals-data-explorer) | CC BY 4.0 | Mine-versus-refine supply |
| [Natural Earth via world-atlas](https://github.com/topojson/world-atlas) | Public domain | Landmass outlines |
| [Terrain Tiles on AWS](https://registry.opendata.aws/terrain-tiles/) (Mapzen/Tilezen: SRTM, GMTED2010, ETOPO1) | Open data, attribution | Shaded relief base map, built by `tools/build_basemap.py` |

## Open ideas

### Account for recycled copper

The app tracks primary copper only: ore and concentrate, smelted intermediates, and refined metal.
Recycled copper is missing, and it is a large part of supply: scrap feeds smelters and refineries
alongside mined ore. It also matters to the story. China imports large volumes of copper scrap,
and the US exports a lot of it, so leaving scrap out understates China's import dependence and
hides another way US copper leaves the country before it is refined. Country roles and net
positions are currently computed without it.

Where to start:

- **The trade code is already in the config.** HS 7404, "Copper waste and scrap", is listed in
  [`etl/config/minerals.json`](etl/config/minerals.json) with `"active": false`.
- **It does not fit the three stages.** Scrap is not mine, process or refine output; it re-enters
  the chain at the smelter or refinery. It probably needs its own flow kind ("scrap"), with its own
  colour, layer switch and line in the country dossier, rather than being filed under an existing
  stage.
- **Check the source.** The TiCM extracts under `etl/raw/manual/adb-wto-ticm/` would need a 7404
  extract; confirm TiCM carries it, or find another bilateral source.
- **Decide how roles treat it.** For example, whether exporting scrap counts toward a
  "processing gap", and whether a scrap-importing smelter country reads differently from one
  importing ore.
- **Say so in the app until then.** The Sources & method caveats already state that scrap is not
  included.


## Learning more

Notes for getting from fascinated to well read on mining, copper and critical minerals, before
putting claims out in public. Compiled from memory in October 2026, not from a fresh search: check
editions and dates before citing any of it.

### Start here (books)

- **Ed Conway, *Material World* (2023).** Six raw materials that underpin modern life, copper among
  them; the best single overview of how a mineral gets from the ground into everything.
- **Ernest Scheyder, *The War Below* (2024).** A Reuters reporter on lithium, copper and the fight
  over US mines and permitting. Closest to this project's national-security angle.
- **Javier Blas and Jack Farchy, *The World for Sale* (2021).** The commodity traders (Glencore,
  Trafigura, Vitol and others). Explains why Switzerland shows up as a copper "trading hub" with no
  mines.
- **Guillaume Pitron, *The Rare Metals War* (English edition 2020).** How China came to dominate
  rare-earth and minor-metal processing; useful contrast with copper.
- **Siddharth Kara, *Cobalt Red* (2023).** Cobalt mining in the DR Congo, the same Copperbelt that
  produces much of the world's copper.
- **Henry Sanderson, *Volt Rush* (2022).** The battery-metals race and China's place in it.
- **Timothy LeCain, *Mass Destruction* (2009).** The history of the giant open-pit copper mines
  that wired America.

### Primary sources (free, and what to cite)

- **USGS Mineral Commodity Summaries** — the annual two-page copper chapter: US production,
  imports, reliance, world mine production by country. The standard citation for US figures.
- **International Copper Study Group, *The World Copper Factbook*** — free annual primer covering
  mining, smelting, refining, scrap, trade and use.
- **IEA Global Critical Minerals Outlook** — annual; supply concentration in mining versus refining
  and how it is changing.
- **The US critical minerals list** (USGS, updated every few years) — check the current list to see
  which minerals are officially "critical" before saying so.
- **USGS porphyry copper deposit model (Scientific Investigations Report 2010-5070-B)** — the
  geology of the deposit type behind most mined copper, and why it clusters along the Andes.

### Keeping current

- **Andy Home's metals column at Reuters** — regular, data-driven copper market commentary.
- **Bloomberg's *Odd Lots* podcast** — frequent episodes on commodities, mining and supply chains.
- **CSIS Critical Minerals Security Program** — US-focused policy analysis.

### Vocabulary worth having straight

- **Concentrate:** ore crushed and floated to roughly 20–40% copper; what Chile and Peru ship to
  smelters. Trade tonnages are often gross weight, not copper content.
- **Smelting and refining:** concentrate is smelted to matte, then blister and anode, then refined
  to cathode (about 99.99% copper). **SX-EW** skips the smelter by leaching ore and plating copper
  directly, which is how the DR Congo exports refined copper straight from the mine.
- **TC/RCs (treatment and refining charges):** the fee miners pay smelters. Very low or negative
  TC/RCs mean too much smelting capacity chasing too little concentrate.
- **Porphyry and sediment-hosted deposits:** the two main sources of mined copper (the Andes versus
  the Central African Copperbelt).
- **Primary versus secondary copper:** mined versus recycled. See "Account for recycled copper"
  above.

### Before posting with your name on it

- **Say which stage.** "China controls X% of copper" means very different things for mining,
  smelting, refining and use. Pick one and name it.
- **Say value or volume, gross or contained.** Trade values (this app) and tonnes of copper content
  (USGS) rank countries differently.
- **Date every number.** Markets, sanctions and lists change yearly. Cite the year and the source.
- **Check this app's own caveats.** Capital-city endpoints, the 500-flow limit, mirror data for
  countries such as Russia, no scrap or finished products. They are listed in Sources & method.
- **Trace every claim to a primary source.** USGS, ICSG or IEA for the big numbers; a news report
  for an event; this app for the trade picture it actually shows.

## Licence

MIT, for the code. The data files carry the licences of their sources, listed above and recorded per
source in `meta.json`, which is what the legend bar reads.

Trade flows are derived from the **ADB-WTO Trade in Critical Minerals Database**
(<https://critmin.org>), reused here for non-commercial public research. Facility records are from
the **ICMM Global Mining Dataset** (CC BY 4.0) and production figures from the **IEA Critical
Minerals Data Explorer** (CC BY 4.0). Reusing anything from this repository commercially means
clearing it with those publishers first, not with me.
