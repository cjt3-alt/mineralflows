# Data dictionary

## Local GMIS SQLite

`observations` stores each original UN Comtrade response as `raw_json` with
`source`, `query_json`, UTC `retrieved_at`, a hash of the reported dimensions
(`natural_key`), and a hash of the entire payload (`payload_hash`). The unique
pair retains revisions but deduplicates identical reruns. `sync_log` stores the
query, attempt time, status, row count or error.

`etl/gmis/registry.json` defines seven material IDs, an HS 2022 revision,
starter six-digit codes, stage, description, quantity basis and source-check
status. `metal_content_factor: null` means no defensible conversion factor is
available; it does not mean zero metal content.

The raw response retains `period`, `freqCode`, `classificationCode`, `cmdCode`,
reporter and partner codes, `flowCode`, `netWgt`, quantity units, `primaryValue`,
and estimate flags when the API supplies them. Nulls remain null. API-provided
`netWgt` is not automatically interpreted as pure metal content.

## Existing map files

`public/data/flows.json` contains ranked visual flows with origin, destination,
mineral, year, value, volume, stage, source and confidence. It is a visual
subset, not a complete trade ledger. The authority for its exact shape is
`src/data/schema.ts` mirrored by `etl/contract.py`.
