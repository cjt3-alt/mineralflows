"""Retrieve small, complete UN Comtrade partitions through comtradeapicall.

The API has no offset pagination for these endpoints. We refuse any partition
larger than the endpoint cap instead of silently treating a preview as complete.
"""

from __future__ import annotations

import os
import time
from dataclasses import dataclass

import comtradeapicall


@dataclass(frozen=True)
class Query:
    period: str
    reporter: str
    partner: str
    hs_code: str
    flow: str
    frequency: str = "A"
    classification: str = "HS"

    def validate(self) -> None:
        if self.frequency not in {"A", "M"}:
            raise ValueError("frequency must be A or M")
        if len(self.period) != (4 if self.frequency == "A" else 6) or not self.period.isdigit():
            raise ValueError("period must be YYYY or YYYYMM")
        if self.frequency == "M" and not 1 <= int(self.period[4:]) <= 12:
            raise ValueError("invalid month")
        if len(self.hs_code) != 6 or not self.hs_code.isdigit():
            raise ValueError("one six-digit HS code is required")
        if self.flow not in {"M", "X"}:
            raise ValueError("flow must be M or X")
        if self.classification not in {"HS", "H6", "H5", "H4", "H3", "H2", "H1", "H0"}:
            raise ValueError("unsupported HS classification revision")
        if not self.reporter.isdigit() or not self.partner.isdigit():
            raise ValueError("reporter and partner must be UN numeric codes")


def fetch(query: Query, *, retries: int = 3, pause: float = 1.1) -> list[dict]:
    query.validate()
    key = os.getenv("COMTRADE_KEY") or None
    cap = 100_000 if key else 500
    args = dict(
        typeCode="C",
        freqCode=query.frequency,
        clCode=query.classification,
        period=query.period,
        reporterCode=query.reporter,
        partnerCode=query.partner,
        cmdCode=query.hs_code,
        flowCode=query.flow,
        partner2Code=None,
        customsCode=None,
        motCode=None,
    )

    def call(function, **kwargs):
        for attempt in range(retries):
            try:
                return function(**kwargs)
            except Exception:
                if attempt == retries - 1:
                    raise
                time.sleep(pause * 2**attempt)

    if key:
        count_frame = call(comtradeapicall.getCountFinalData, subscription_key=key, **args)
    else:
        count_frame = call(comtradeapicall.previewCountFinalData, **args)
    count = int(count_frame.iloc[0]["count"])
    if count > cap:
        raise ValueError(
            f"partition has {count} records, above API cap {cap}; narrow the partner or period"
        )
    time.sleep(pause)
    if key:
        frame = call(
            comtradeapicall.getFinalData,
            subscription_key=key,
            maxRecords=cap,
            format_output="JSON",
            **args,
        )
    else:
        frame = call(comtradeapicall.previewFinalData, maxRecords=cap, format_output="JSON", **args)
    rows = frame.to_dict(orient="records")
    if len(rows) != count:
        raise ValueError(f"count changed or response truncated: expected {count}, got {len(rows)}")
    return rows
