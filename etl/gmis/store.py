"""Append-only revisions of original Comtrade observations in SQLite."""

from __future__ import annotations

import hashlib
import json
import sqlite3
from datetime import UTC, datetime
from pathlib import Path

from .connector import Query


def open_store(path: Path) -> sqlite3.Connection:
    path.parent.mkdir(parents=True, exist_ok=True)
    db = sqlite3.connect(path)
    db.execute("PRAGMA journal_mode=WAL")
    db.executescript("""
    CREATE TABLE IF NOT EXISTS observations (
        id INTEGER PRIMARY KEY,
        source TEXT NOT NULL,
        query_json TEXT NOT NULL,
        natural_key TEXT NOT NULL,
        payload_hash TEXT NOT NULL,
        retrieved_at TEXT NOT NULL,
        raw_json TEXT NOT NULL,
        UNIQUE(natural_key, payload_hash)
    );
    CREATE INDEX IF NOT EXISTS obs_key ON observations(natural_key);
    CREATE TABLE IF NOT EXISTS sync_log (
        id INTEGER PRIMARY KEY,
        query_json TEXT NOT NULL,
        attempted_at TEXT NOT NULL,
        status TEXT NOT NULL,
        row_count INTEGER,
        error TEXT
    );
    """)
    return db


def save(db: sqlite3.Connection, query: Query, rows: list[dict]) -> int:
    query_json = json.dumps(query.__dict__, sort_keys=True)
    timestamp = datetime.now(UTC).isoformat()
    inserted = 0
    with db:
        for row in rows:
            raw = json.dumps(row, sort_keys=True, default=str, allow_nan=False)
            identity = {
                field: row.get(field)
                for field in (
                    "period",
                    "reporterCode",
                    "partnerCode",
                    "partner2Code",
                    "flowCode",
                    "classificationCode",
                    "cmdCode",
                    "customsCode",
                    "motCode",
                    "mosCode",
                )
            }
            natural_key = hashlib.sha256(json.dumps(identity, sort_keys=True).encode()).hexdigest()
            payload_hash = hashlib.sha256(raw.encode()).hexdigest()
            cursor = db.execute(
                "INSERT OR IGNORE INTO observations"
                "(source,query_json,natural_key,payload_hash,retrieved_at,raw_json)"
                " VALUES(?,?,?,?,?,?)",
                ("UN Comtrade", query_json, natural_key, payload_hash, timestamp, raw),
            )
            inserted += cursor.rowcount
        db.execute(
            "INSERT INTO sync_log(query_json,attempted_at,status,row_count) VALUES(?,?,?,?)",
            (query_json, timestamp, "ok", len(rows)),
        )
    return inserted


def log_failure(db: sqlite3.Connection, query: Query, error: Exception) -> None:
    with db:
        db.execute(
            "INSERT INTO sync_log(query_json,attempted_at,status,error) VALUES(?,?,?,?)",
            (
                json.dumps(query.__dict__, sort_keys=True),
                datetime.now(UTC).isoformat(),
                "failed",
                str(error),
            ),
        )
