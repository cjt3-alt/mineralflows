"""Select source-verified, stage-specific HS codes for a material and period."""

from __future__ import annotations

import json
from pathlib import Path

REGISTRY_PATH = Path(__file__).with_name("registry.json")


def load_registry(path: Path = REGISTRY_PATH) -> dict:
    registry = json.loads(path.read_text(encoding="utf-8"))
    material_ids = [material["id"] for material in registry["materials"]]
    codes = [(entry["metal"], entry["hs_code"]) for entry in registry["entries"]]
    if len(material_ids) != len(set(material_ids)) or len(codes) != len(set(codes)):
        raise ValueError("duplicate material or HS code in registry")
    if not all(entry["metal"] in material_ids for entry in registry["entries"]):
        raise ValueError("HS code refers to unknown material")
    if not all(len(code) == 6 and code.isdigit() for _, code in codes):
        raise ValueError("HS codes must contain exactly six digits")
    return registry


def select_entries(registry: dict, material: str, period: str, hs_code: str | None) -> list[dict]:
    if material not in {item["id"] for item in registry["materials"]}:
        raise ValueError(f"unknown material {material}")
    year = int(period[:4])
    if year < registry["valid_from"] or (
        registry["valid_to"] is not None and year > registry["valid_to"]
    ):
        raise ValueError(f"{registry['classification_name']} registry is not valid for {year}")
    entries = [entry for entry in registry["entries"] if entry["metal"] == material]
    if hs_code is not None:
        entries = [entry for entry in entries if entry["hs_code"] == hs_code]
        if not entries:
            raise ValueError(f"HS {hs_code} is not registered for {material}")
    return entries


def require_classification(rows: list[dict], registry: dict) -> None:
    unexpected = {str(row.get("classificationCode")) for row in rows} - {registry["classification"]}
    if unexpected:
        raise ValueError(
            f"expected {registry['classification_name']} records; got {sorted(unexpected)}"
        )
