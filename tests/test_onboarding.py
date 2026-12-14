"""Provider boundary and budget checks for the first run."""

import unittest
from datetime import datetime, timezone
from tempfile import TemporaryDirectory
from unittest.mock import patch

from hooklab.apify import (
    ACTOR_ID,
    FALLBACK,
    Apify,
    Problem,
    estimate,
    estimate_items,
    plan,
    run_reference,
)
from hooklab.service import Workspace


class Onboarding(unittest.TestCase):
    def test_console_reference_strips_tab_and_query(self):
        for suffix in ("", "/", "?view=1", "/log#view", "/output?tab=1", "#input"):
            self.assertEqual(
                run_reference(
                    " https://console.apify.com/actors/runs/Run123" + suffix + " "
                ),
                "Run123",
            )
        self.assertEqual(run_reference("  Run123 "), "Run123")

    def test_only_console_run_links_or_ids(self):
        for bad in (
            "",
            "   ",
            None,
            123,
            [],
            "not an id",
            "https://example.org/actors/runs/Run123",
            "https://console.apify.com/storage/datasets/Run123",
            "https://api.apify.com/v2/actor-runs/Run123",
            "http://console.apify.com/actors/runs/Run123",
        ):
            with self.subTest(bad=bad), self.assertRaises(Problem):
                run_reference(bad)

    def test_quote_itemizes_only_selected_add_ons(self):
        for speech in [False, True]:
            for shares in [False, True]:
                payload, _ = plan(
                    {
                        "targets": "example",
                        "limit": 6,
                        "cap": "1.00",
                        "transcripts": speech,
                        "shares": shares,
                    }
                )
                items = estimate_items(payload, FALLBACK)
                self.assertEqual("Speech transcripts" in items, speech)
                self.assertEqual("Share counts" in items, shares)
                if speech:
                    self.assertAlmostEqual(
                        items["Speech transcripts"], 6 * FALLBACK["transcript"]
                    )
                self.assertAlmostEqual(sum(items.values()), estimate(payload, FALLBACK))
