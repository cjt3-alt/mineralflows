"""Run a bounded Comtrade synchronization: python -m etl.gmis.sync ..."""

from __future__ import annotations

import argparse
import time
from pathlib import Path

from .connector import Query, fetch
from .registry import load_registry, require_classification, select_entries
from .store import log_failure, open_store, save

ROOT = Path(__file__).resolve().parent


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--period", required=True)
    parser.add_argument("--reporter", required=True, help="UN numeric area code")
    parser.add_argument("--partner", required=True, help="UN numeric area code")
    parser.add_argument("--material", required=True, help="one material ID from registry.json")
    parser.add_argument("--hs-code", help="optional: fetch only this code for the material")
    parser.add_argument("--flow", choices=["M", "X"], required=True)
    parser.add_argument("--frequency", choices=["A", "M"], default="A")
    parser.add_argument("--database", type=Path, default=ROOT / "data" / "trade.sqlite")
    args = parser.parse_args()
    registry = load_registry()
    try:
        entries = select_entries(registry, args.material, args.period, args.hs_code)
    except ValueError as error:
        parser.error(str(error))
    db = open_store(args.database)
    errors = []
    try:
        for index, entry in enumerate(entries):
            if index:
                time.sleep(1.1)
            query = Query(
                args.period,
                args.reporter,
                args.partner,
                entry["hs_code"],
                args.flow,
                args.frequency,
                "HS",
            )
            try:
                rows = fetch(query)
                require_classification(rows, registry)
                added = save(db, query, rows)
                print(
                    f"{args.material} HS {query.hs_code}: {len(rows)} rows, {added} new revisions"
                )
            except Exception as error:
                log_failure(db, query, error)
                errors.append(f"{query.hs_code}: {error}")
    finally:
        db.close()
    if errors:
        raise RuntimeError("synchronization failed for " + "; ".join(errors))


if __name__ == "__main__":
    main()
