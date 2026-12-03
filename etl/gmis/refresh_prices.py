"""Publish a small, attributed monthly price feed from the World Bank Pink Sheet."""

from __future__ import annotations

import hashlib
import io
import json
import math
import re
import sys
from datetime import date
from pathlib import Path

import openpyxl
import requests

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "etl"))

from sources.worldbank_pinksheet import FALLBACK_XLSX_URL, LANDING_URL, discover_url  # noqa: E402

OUTPUT = ROOT / "public" / "data" / "gmis_prices.json"
SERIES = {
    "Gold": ("gold", "USD per troy ounce", "$/troy oz"),
    "Silver": ("silver", "USD per troy ounce", "$/troy oz"),
    "Aluminum": ("aluminum", "USD per metric tonne", "$/mt"),
    "Copper": ("copper", "USD per metric tonne", "$/mt"),
}
PERIOD_RE = re.compile(r"^(\d{4})M(0[1-9]|1[0-2])$")


def build_feed(workbook: bytes, source_url: str) -> dict:
    book = openpyxl.load_workbook(io.BytesIO(workbook), read_only=True, data_only=True)
    try:
        rows = list(book["Monthly Prices"].iter_rows(values_only=True))
    finally:
        book.close()
    headers = [str(value).strip() if value is not None else "" for value in rows[4]]
    units = [str(value).strip("() ") if value is not None else "" for value in rows[5]]
    columns = {}
    for name, (material, unit, expected) in SERIES.items():
        if name not in headers:
            raise ValueError(f"missing Pink Sheet series: {name}")
        index = headers.index(name)
        if units[index] != expected:
            raise ValueError(f"{name}: unexpected unit {units[index]!r}")
        columns[index] = (material, unit)

    observations = []
    for row in rows[6:]:
        match = PERIOD_RE.match(str(row[0]).strip()) if row[0] is not None else None
        if match is None:
            continue
        period = f"{match.group(1)}-{match.group(2)}"
        for index, (material, unit) in columns.items():
            try:
                value = float(row[index])
            except (TypeError, ValueError, IndexError):
                continue
            if not math.isfinite(value) or value <= 0:
                continue
            observations.append(
                {"material": material, "period": period, "value": round(value, 4), "unit": unit}
            )
    if not observations:
        raise ValueError("workbook has no usable observations")
    latest = max(item["period"] for item in observations)
    cutoff_year = int(latest[:4]) - 2
    recent = [item for item in observations if int(item["period"][:4]) >= cutoff_year]
    if {item["material"] for item in recent} != {value[0] for value in SERIES.values()}:
        raise ValueError("recent data does not cover all expected materials")
    return {
        "schema_version": 1,
        "source": "World Bank Commodity Price Data (The Pink Sheet)",
        "source_url": LANDING_URL,
        "workbook_url": source_url,
        "workbook_sha256": hashlib.sha256(workbook).hexdigest(),
        "retrieved_at": date.today().isoformat(),
        "latest_period": latest,
        "frequency": "monthly",
        "observations": sorted(recent, key=lambda item: (item["material"], item["period"])),
    }


def main() -> None:
    try:
        url = discover_url()
    except requests.RequestException:
        url = FALLBACK_XLSX_URL
    response = requests.get(url, timeout=90)
    response.raise_for_status()
    if not response.content.startswith(b"PK"):
        raise ValueError("download is not an Excel workbook")
    feed = build_feed(response.content, url)
    if OUTPUT.exists():
        old = json.loads(OUTPUT.read_text(encoding="utf-8"))
        if old.get("workbook_sha256") == feed["workbook_sha256"]:
            print(f"Unchanged workbook; latest period {feed['latest_period']}")
            return
        if old.get("latest_period", "") > feed["latest_period"]:
            raise ValueError("source appears older than the published feed")
    OUTPUT.write_text(json.dumps(feed, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"Published {len(feed['observations'])} observations through {feed['latest_period']}")


if __name__ == "__main__":
    main()
