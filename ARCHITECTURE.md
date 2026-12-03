# Architecture

## Current baseline

The checked-out MineralFlows app is React, TypeScript, Vite and MapLibre. It is a
static web map, not the 3D globe described in the GMIS brief. `src/data/schema.ts`
validates files in `public/data/`; `etl/pipeline.py` builds those files from
institutional sources and guarded seed fallback. The existing `etl/sources/comtrade.py`
is inert and the committed trade flows come from ADB-WTO TiCM.

## GMIS prototype boundary

`etl/gmis/connector.py` uses the official `comtradeapicall` package. The
seven-material registry assigns distinct HS 2022 codes and stages. It makes a
count request before retrieving a single reporter, partner, period, six-digit HS
code and direction. A query above the endpoint cap fails; there is no offset
pagination to pretend otherwise. `store.py` keeps original response rows in a
local SQLite database and records each attempt. A stable observation key plus a
payload hash makes reruns idempotent while retaining changed source revisions.
The public `H6` route failed in live testing, so retrieval uses the `HS` route
and verifies that every returned record declares `H6` before storage.

This local store is separate from the public map contract. Publication of UN
Comtrade-derived rows and merge precedence with TiCM require a source-rights
decision and complete coverage design. The existing app therefore continues to
render its existing data.

The React shell now exposes Map and Materials workspaces. Materials imports the
versioned HS registry at build time and derives published-map availability from
the validated MineralFlows dataset. It never reads the ignored local SQLite
store or turns sample retrieval into a public statistic. Workspace and material
selection round-trip through the query string.

## Decisions

| Decision | Reason | Alternative and consequence |
| --- | --- | --- |
| Keep raw Comtrade rows in ignored local SQLite | Preserve provenance and revisions without publishing licensed raw data | Committed JSON would make a clean clone easy but could redistribute source material |
| Reject over-cap partitions | Public preview is limited to 500 rows and the wrapper does not paginate | Silent truncation would create false country totals |
| Keep original map files intact | The current ETL has a strict contract and source precedence | Replacing all flows with one sample would misrepresent global coverage |
| Use the library rather than reimplement HTTP | Reuses official wrapper and its parameter mapping | Direct HTTP would duplicate maintained API code |
