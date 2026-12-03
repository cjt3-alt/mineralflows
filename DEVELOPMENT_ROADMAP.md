# Development roadmap

## Phase 0 — audit: in progress

Both repositories, source adapters, dependencies, API documentation and source
terms have been inspected. Baseline Python tests, frontend tests, static build
and offline ETL dry run were exercised. A clean `npm ci` and interactive browser
inspection remain to be run on the target PC. The local Vite server returned HTTP 200.

## Phase 1 — trade ingestion: in progress

The Comtrade sample connector, completeness checks, seven-material HS 2022
registry starter and local revision store work. One narrow 2023 sample for each
material passed the classification check. Next: older HS revision mappings, systematic
partner/reporter partitioning, country normalization, mirror comparison,
rights-cleared derived map export, and guarded integration with TiCM precedence.

## GUI foundation — complete

Map and Materials navigation is functional. The seven-material screen shows
registry categories and published-map availability without implying that local
trade samples are public data. Remaining GUI work depends on complete,
rights-cleared, provenance-preserving datasets for each material.

## Later phases

Daily incremental scheduling and freshness metadata; institutional production
sources for all seven materials; compatible apparent consumption; integrity dashboard;
deployment and alerts. Each depends on complete partitions and validated
source rights, not merely successful sample retrieval.
