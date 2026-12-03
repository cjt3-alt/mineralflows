"""Checks that a published Thailand snapshot is complete and internally consistent."""

from __future__ import annotations

import hashlib
import json
import unittest

from .refresh_thailand import OUTPUT, REGISTRY


class ThailandFeedTests(unittest.TestCase):
    def test_published_snapshot_covers_every_configured_direction(self):
        registry = json.loads(REGISTRY.read_text(encoding="utf-8"))
        feed = json.loads(OUTPUT.read_text(encoding="utf-8"))
        expected = {
            (entry["metal"], entry["hs_code"], direction)
            for entry in registry["entries"]
            for direction in ("import", "export")
        }
        actual = {
            (record["material"], record["hs_code"], record["direction"])
            for record in feed["records"]
        }
        self.assertEqual(len(feed["records"]), len(expected))
        self.assertEqual(actual, expected)
        self.assertTrue(all(record["partner_count"] > 0 for record in feed["records"]))
        self.assertTrue(all(record["value_usd"] >= 0 for record in feed["records"]))
        digest = hashlib.sha256(
            json.dumps(feed["records"], sort_keys=True, separators=(",", ":")).encode()
        ).hexdigest()
        self.assertEqual(feed["records_sha256"], digest)


if __name__ == "__main__":
    unittest.main()
