# Known limitations

- This is a local ingestion prototype, not yet a continuously updated global
  intelligence platform. The public map does not consume the GMIS database.
- Comtrade's keyless preview is capped at 500 records per query. The current
  command requires a single reporter, partner, period, material and direction.
  It retrieves that material's starter codes or a selected HS code.
  It refuses over-cap results and has no automatic partition planner yet.
- A free registered API key may permit larger requests, but credentials are
  never included in the repository. Access limits can change.
- UN Comtrade's usage agreement needs review before automated public
  redistribution of retrieved data or derived records. No Comtrade rows are
  committed or served by this branch.
- The registry has starter codes for seven materials, not exhaustive trade
  coverage. HS 2022 applies from 2022 onward; older revisions need mapping.
  No contained-metal conversion is claimed.
- The public `H6` preview route returned HTTP 500 during testing. The connector
  uses `HS` and verifies that returned records declare `H6`.
- The current map is a 2D MapLibre map. Historical visual flows are a capped
  TiCM subset and do not establish domestic consumption.
- The Materials GUI currently shows registry and coverage information. Only
  copper has published map data; the GUI has no seven-material trade chart,
  production or consumption dashboard yet.
- A directly declared `topojson-specification` type was added so the baseline
  typecheck passes with an isolated package install. A clean `npm ci` remains
  unverified on this machine; the committed npm lockfile was updated.
