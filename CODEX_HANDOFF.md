# Codex hand-off: GMIS Thailand metal trade

Updated 3 December 2026. Start with [DEPLOYMENT.md](DEPLOYMENT.md) on the new
computer. This file records the state to preserve when Codex resumes.

## Repository and state

- GitHub fork: <https://github.com/KarinKalinta/mineralflows>
- Working branch: `feat/gmis-copper-integration`
- Upstream PR: <https://github.com/cjt3-alt/mineralflows/pull/13>
- Upstream `cjt3-alt/mineralflows` grants the current GitHub account read access,
  so changes were pushed to the fork and submitted as a PR.
- The deployed upstream site still reflects `main` until the PR is merged.
  Scheduled workflows run only from the default branch.
- No credential, local Comtrade database, cached download, virtual environment,
  or `node_modules` directory is committed.

## What is implemented

- Map: the original MineralFlows copper map remains. Thailand can be focused
  with `?country=THA&lens=trade`. Its published 2024 copper flow file is a
  capped 500-route selection for the whole world, so Thailand's 16 visible
  routes are not national import/export totals.
- Thailand trade workspace: all seven requested materials (gold, silver,
  steel, copper, brass, titanium, aluminium) have two HS 2022 starter
  categories each. The browser queries the Ministry API on load, hourly, and
  on demand. It shows the checked time and source status. If a query fails, it
  falls back to the labeled [gmis_thailand.json](public/data/gmis_thailand.json) snapshot, which holds
  one import and one export record per code for the latest published month,
  currently October 2026. Values are USD sums of partner rows returned by the
  Thailand Ministry of Commerce API, with year-to-date values. Different HS
  categories are displayed separately and are not summed into a whole-metal
  total. Exports may include re-exports.
- Price context: [gmis_prices.json](public/data/gmis_prices.json) holds World
  Bank monthly benchmark prices through November 2026 for gold, silver,
  aluminium, and copper. Those are international prices, not Thailand
  transaction prices.
- Daily [GMIS refresh workflow](.github/workflows/refresh-gmis-prices.yml)
  checks both sources, validates the files, and opens a data PR when either
  changes. It does not silently commit to `main`.
- The local UN Comtrade connector in `etl/gmis/` is for scoped research; its
  raw rows and revision history are not published by the GUI.

## Sources and permissions

- Thailand import API: <https://tradereport.moc.go.th/opendata/importharmonizecountries>
- Thailand export API: <https://tradereport.moc.go.th/opendata/exportharmonizecountries>
- The Thai government catalog lists the [import](https://gdcatalog.go.th/en/dataset/gdpublish-dataset_31_071)
  and [export](https://gdcatalog.go.th/en/dataset/gdpublish-dataset_31_061)
  datasets as Creative Commons Attribution. Preserve source attribution.
- World Bank Pink Sheet: <https://www.worldbank.org/en/research/commodity-markets>
- HS 2022 definitions and code scope: [registry.json](etl/gmis/registry.json).

## Resume checklist for Codex

1. Clone the branch from GitHub and follow [DEPLOYMENT.md](DEPLOYMENT.md).
2. Read [MATERIAL_SCOPE.md](MATERIAL_SCOPE.md) and
   [KNOWN_LIMITATIONS.md](KNOWN_LIMITATIONS.md) before broadening material
   coverage or making map claims.
3. Run typecheck, lint, frontend tests/build, Python ruff, and the Thailand
   snapshot test. The current local result was 133 passing frontend tests and
   one passing Thailand snapshot test.
4. If reviewing PR #13, compare source provenance, dates, units, and the 14
   code-by-direction pairs. Merge only after review; the upstream maintainer
   controls that repository.
5. For more Thailand detail, add HS categories only after verifying their
   definitions and avoiding overlaps. Do not infer consumption, contained
   metal, or map routes from trade value alone.

## Known boundaries

- Two starter HS categories per material do not represent the whole material
  economy. Steel's starter headings include iron or non-alloy steel, and
  titanium's categories mix forms. Brass is a copper-zinc alloy and must not
  be added to copper totals.
- Thailand's Ministry API may return a future month with zero placeholders;
  `refresh_thailand.py` chooses the latest month with published gold import
  values and fails if any code/direction has no partner rows. Investigate a
  failure rather than replacing the last good snapshot.
- The Ministry publishes trade statistics monthly. The browser reads the
  source live, but that does not make the underlying statistics real-time
  transactions. The daily workflow keeps the fallback snapshot current.
