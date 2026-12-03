# Methodology

The prototype stores original bilateral trade observations. It does not sum
imports with corresponding exports, combine ore with refined copper, infer
metal content from gross weight, or calculate consumption. The public map still
uses the baseline TiCM method described in its README and `etl/README.md`.

Future apparent consumption may be computed only when production, imports,
exports and inventory change cover the same geography, period, stage and metal
content basis. When inventory change is missing, label `P + I − E` as
**unadjusted apparent consumption**. A missing essential input yields no result.

The registry identifies starter HS 2022 trade categories for gold, silver,
steel, copper, brass, titanium and aluminum, each with a stage and quantity
basis. Brass is a copper-zinc alloy and is not added to refined copper totals.
Several steel categories also cover iron. No metal content factor is assumed.
See [MATERIAL_SCOPE.md](MATERIAL_SCOPE.md) for code-level boundaries.
