"""Refresh Thailand's monthly HS-code import/export snapshot from the Ministry of Commerce."""

from __future__ import annotations

import hashlib
import json
from datetime import date
from pathlib import Path

import requests

ROOT = Path(__file__).resolve().parents[2]
REGISTRY = ROOT / "etl" / "gmis" / "registry.json"
OUTPUT = ROOT / "public" / "data" / "gmis_thailand.json"
SOURCE = "Thailand Ministry of Commerce Trade Report"
CATALOG = "https://tradereport.moc.go.th/"
API = "https://tradereport.moc.go.th/api/"
TIMEOUT = 30


def fetch_rows(
    session: requests.Session, direction: str, year: int, month: int, hs_code: str
) -> list[dict]:
    response = session.get(
        API + direction + "harmonizecountries",
        params={"year": year, "month": month, "hs_code": hs_code, "limit": 0},
        timeout=TIMEOUT,
    )
    response.raise_for_status()
    rows = response.json()
    if not isinstance(rows, list):
        raise ValueError(f"unexpected API response for {direction} {hs_code}")
    for row in rows:
        if (
            not isinstance(row, dict)
            or str(row.get("year")) != str(year)
            or str(row.get("month")) != str(month)
        ):
            raise ValueError(f"unexpected period in {direction} {hs_code}")
    return rows


def latest_published_month(session: requests.Session) -> tuple[int, int]:
    today = date.today()
    year, month = today.year, today.month - 1
    if month == 0:
        year, month = year - 1, 12
    for _ in range(4):
        rows = fetch_rows(session, "import", year, month, "710812")
        if any(float(row["value_usd"]) > 0 for row in rows):
            return year, month
        month -= 1
        if month == 0:
            year, month = year - 1, 12
    raise ValueError("no published month was found in the latest four completed months")


def summarize(rows: list[dict]) -> dict:
    partners = []
    seen = set()
    for row in rows:
        code = str(row["country_code"]).strip()
        if not code or code in seen:
            raise ValueError("missing or duplicate partner country")
        seen.add(code)
        value = float(row["value_usd"])
        ytd = float(row["acc_value_usd"])
        if value < 0 or ytd < 0:
            raise ValueError("negative trade value")
        partners.append(
            {
                "country_code": code,
                "country_name": str(row["country_name_en"]).strip(),
                "value_usd": round(value, 2),
                "ytd_value_usd": round(ytd, 2),
            }
        )
    partners.sort(key=lambda partner: (-partner["value_usd"], partner["country_code"]))
    return {
        "partner_count": len(partners),
        "value_usd": round(sum(partner["value_usd"] for partner in partners), 2),
        "ytd_value_usd": round(sum(partner["ytd_value_usd"] for partner in partners), 2),
        "top_partners": partners[:5],
    }


def build_feed(session: requests.Session) -> dict:
    year, month = latest_published_month(session)
    entries = json.loads(REGISTRY.read_text(encoding="utf-8"))["entries"]
    records = []
    for entry in entries:
        for direction in ("import", "export"):
            rows = fetch_rows(session, direction, year, month, entry["hs_code"])
            if not rows:
                raise ValueError(
                    f"no partner rows for {direction} {entry['hs_code']}; "
                    "refusing a partial snapshot"
                )
            records.append(
                {
                    "material": entry["metal"],
                    "hs_code": entry["hs_code"],
                    "stage": entry["stage"],
                    "direction": direction,
                    **summarize(rows),
                }
            )
    records.sort(key=lambda record: (record["material"], record["hs_code"], record["direction"]))
    digest = hashlib.sha256(
        json.dumps(records, sort_keys=True, separators=(",", ":")).encode()
    ).hexdigest()
    return {
        "schema_version": 1,
        "source": SOURCE,
        "source_url": CATALOG,
        "license_catalog_import_url": "https://gdcatalog.go.th/en/dataset/gdpublish-dataset_31_071",
        "license_catalog_export_url": "https://gdcatalog.go.th/en/dataset/gdpublish-dataset_31_061",
        "retrieved_at": date.today().isoformat(),
        "period": f"{year}-{month:02d}",
        "value_unit": "USD",
        "ytd_definition": f"January through {year}-{month:02d}",
        "coverage_note": (
            "Only the listed HS 2022 starter categories; sums of all partner rows "
            "returned with limit=0, not whole-material totals."
        ),
        "records_sha256": digest,
        "records": records,
    }


def main() -> None:
    session = requests.Session()
    session.headers["User-Agent"] = "GMIS/0.1 (source-attributed public-data refresh)"
    feed = build_feed(session)
    if OUTPUT.exists():
        old = json.loads(OUTPUT.read_text(encoding="utf-8"))
        if (
            old.get("records_sha256") == feed["records_sha256"]
            and old.get("period") == feed["period"]
        ):
            print(f"Unchanged Thailand trade snapshot for {feed['period']}")
            return
        if old.get("period", "") > feed["period"]:
            raise ValueError("API period is older than the published snapshot")
    OUTPUT.write_text(json.dumps(feed, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"Published {len(feed['records'])} Thailand HS-direction records for {feed['period']}")


if __name__ == "__main__":
    main()
