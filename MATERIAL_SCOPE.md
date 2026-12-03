# Monitored material scope

The GMIS ingestion registry recognizes the seven requested materials. Its
starter HS 2022 (`H6`) codes are trade categories, not complete measures of
production, use, inventory or pure-metal content. Each code is stored separately.
The `HS` API search route is used because the `H6` public preview route returned
HTTP 500 during testing; every returned record must declare `H6` before storage.

| Material | Starter HS 2022 codes | Coverage boundary |
| --- | --- | --- |
| Gold | 710812, 710813 | Non-monetary unwrought and semi-manufactured forms |
| Silver | 710691, 710692 | Unwrought and semi-manufactured forms |
| Steel | 720610, 720711 | These codes also include iron and non-alloy steel; no pure-steel total |
| Copper | 260300, 740311 | Ore or concentrate material weight versus refined cathodes |
| Brass | 740321, 740721 | Unwrought copper-zinc alloy versus bars, rods and profiles |
| Titanium | 810820, 810890 | Unwrought metal and powders versus other titanium articles |
| Aluminum | 760110, 760120 | Unwrought non-alloyed metal versus alloys |

The code wording and chapter notes were checked against the [WCO HS 2022
nomenclature](https://www.wcoomd.org/en/topics/nomenclature/instrument-and-tools/hs-nomenclature-2022-edition/hs-nomenclature-2022-edition.aspx).
Copper ore code 260300 was also checked against the WCO chapter 26 text.
Historical periods before 2022 need their own revision-specific
registry and cannot use these H6 entries.

The existing public map is still copper-focused. Seven-material trade ingestion
does not imply seven-material production, consumption or dashboard coverage.
