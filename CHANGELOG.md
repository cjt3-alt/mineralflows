# Changelog

## 2026-12-03 — GUI foundation

- Added a Materials workspace for the seven requested materials with HS 2022
  category details, stage and weight basis.
- Added Map and Materials navigation, shareable selection URLs and a path back
  to the existing copper map.
- Displayed published-map availability separately from local Comtrade ingestion.
- Added GUI interaction tests; preserved the existing map and data files.

## 2026-12-03 — seven-material scope

- Added starter HS 2022 categories for gold, silver, steel, copper, brass,
  titanium and aluminum, preserving stage and alloy distinctions.
- Added material selection, date validity and returned classification checks.
- Retrieved one local, narrow 2023 sample for each requested material.

## 2026-12-03 — GMIS development branch

- Audited the MineralFlows and comtradeapicall repositories and official API.
- Added bounded UN Comtrade retrieval through the official Python library.
- Added local append-only observation revisions and synchronization log.
- Added initial copper registry entries and focused connector/store tests.
- Preserved all existing `public/data/` files and map behavior.
