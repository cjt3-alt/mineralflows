# Data quality

The GMIS connector rejects a response when the API count exceeds its access
limit or differs from the retrieved row count. It validates period, frequency,
numeric area codes, one six-digit HS code and flow direction. A failed request
is logged. An unchanged repeat inserts no new observation; a changed response
is retained as a revision.
The material registry rejects a code assigned to another material and rejects
HS 2022 requests for pre-2022 periods. A response with a non-`H6` or missing
classification is logged as a failure and is not saved.

No accuracy percentage is assigned. The current store has no mirror-flow
reconciliation, country-code reference validation, publication-date lookup,
coverage score or anomaly review. A single retrieved partition is never
described as worldwide coverage or consumption.
