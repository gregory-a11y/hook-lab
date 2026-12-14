"""Contract tests use invented inputs and no network or paid run."""

import tempfile
import unittest
from datetime import datetime, timedelta, timezone
from typing import ClassVar
from unittest.mock import patch

from hooklab import lint
from hooklab.apify import ACTOR_ID, FALLBACK, Apify, Problem, estimate, plan
from hooklab.treg import FALLBACK as TREG_RATES, Treg
from hooklab.research import analyze, beats, normalize, opening, patterns, window
from hooklab.service import Workspace
from hooklab.store import Store
from hooklab.writing import clean_brief, review, voice_profile

EPOCH = datetime(2026, 2, 1, tzinfo=timezone.utc)


def row(i, views, hours=168, **kw):
    posted = EPOCH + timedelta(days=i)
    result = normalize(
        {
            "shortCode": f"Reel{i:03}",
            "ownerUsername": "Alex",
            "timestamp": posted.isoformat(),
            "videoPlayCount": views,
            "videoDuration": 40,
            "transcript": "I recorded a short video. Then I cut it.",
        },
        (posted + timedelta(hours=hours)).isoformat(),
    )
    result.update(kw)
    return result


def brief(**changes):
    return clean_brief(
        {
            "idea": "Editing",
            "viewer": "Film students",
            "payoff": "I cut a reel in 15 minutes.",
            "proof": "A timer shows 15 minutes",
            "frame": "Show timer",
            **changes,
        }
    )


class Measurement(unittest.TestCase):
    def test_no_caption_laundering(self):
        self.assertEqual(opening("", "The exact opening")[1], "caption")
        self.assertEqual(opening("", "Comment GUIDE for the PDF")[1], "missing")
        self.assertEqual(
            opening("First thing. Next thing.", "No thanks"), ("First thing.", "spoken")
        )

    def test_missing_views_respected(self):
        self.assertIsNone(normalize({"error": "ineligible"}, ""))
        self.assertIsNone(
            normalize({"ownerUsername": "X", "shortCode": "../x"}, EPOCH.isoformat())
        )
        p = normalize(
            {
                "ownerUsername": "A",
                "shortCode": "ABc",
                "videoPlayCount": 0,
                "videoViewCount": 26,
                "likesCount": -1,
                "transcript": [{"text": "Good morning."}],
            },
            EPOCH.isoformat(),
        )
        self.assertEqual(
            (p["views"], p["likes"], p["transcript"]), (0, None, "Good morning.")
        )

    def test_no_future_or_self_in_denominator(self):
        posts = analyze(
            [row(0, 1), row(1, 10), row(2, 10000), row(3, 30), row(4, 50000)]
        )
        self.assertEqual(posts[1]["ratio"], 3)
        self.assertEqual(len(posts[1]["peers"]), 3)
        self.assertIsNone(posts[2]["ratio"])

    def test_fixed_snapshot_survives_later_reads(self):
        p = analyze(
            [row(i, 100) for i in range(5)]
            + [row(5, 240), row(5, 999, 180), row(5, 4000, 960)]
        )[0]
        self.assertEqual(p["ratio"], 2.4)
        self.assertEqual(p["views"], 4000)
        self.assertEqual(p["observed"]["views"], 240)
        self.assertEqual(p["mode"], "fixed")

    def test_exclude_paid_pinned_new_missing_and_other_profiles(self):
        poor = [
            row(0, 10, paid=True),
            row(1, 10, pinned=True),
            row(2, 10, creator="other"),
            row(3, 99, posted=None),
            row(4, None),
            row(5, 300, 2),
            row(6, 555),
        ]
        self.assertTrue(all(p["ratio"] is None for p in analyze(poor)))

    def test_matches_length_first(self):
        p = analyze(
            [row(i, 100) for i in range(4)]
            + [row(i, 2000, duration=90) for i in range(4, 9)]
            + [row(9, 500)]
        )[0]
        self.assertEqual(p["median"], 100)
        self.assertEqual(len(p["peers"]), 4)

    def test_zero_and_mixed(self):
        self.assertIsNone(analyze([row(i, 0) for i in range(4)])[0]["ratio"])
        self.assertEqual(
            analyze([row(i, 10) for i in range(3)] + [row(3, 20, duration=65)])[0][
                "mode"
            ],
            "context",
        )

    def test_time_boundaries(self):
        self.assertEqual(
            [window(h) for h in (17, 18, 30, 31, 144, 192, 193)],
            ["Early", "24 hours", "24 hours", "Early", "7 days", "7 days", "8–30 days"],
        )

    def test_caption_never_in_spoken_patterns(self):
        posts = analyze(
            [row(i, 100, transcript="Why is this?") for i in range(8)]
            + [
                row(i, 140, transcript="", caption="I have tried it")
                for i in range(8, 14)
            ]
        )
        self.assertEqual(patterns(posts), [])
        self.assertEqual(beats(posts[0]), [])

    def test_beats_account_for_transcript(self):
        sections = beats(
            row(
                0,
                15,
                transcript="It's here. But it failed. I saved 13 hours. Comment code.",
            )
        )
        self.assertEqual(
            [x["tag"] for x in sections],
            ["Opening", "Turn", "Payoff", "Call to action"],
        )
        self.assertEqual(sections[-1]["end"], 1)


class Budget(unittest.TestCase):
    spec: ClassVar[dict] = {
        "targets": "@Example, example, https://www.instagram.com/example2/",
        "cap": "0.59",
        "limit": 5,
    }

    def test_dedupe_limits_and_estimate(self):
        body, cap = plan(self.spec)
        self.assertEqual(body["username"], ["example", "example2"])
        self.assertEqual(estimate(body, FALLBACK), 0.027)
        self.assertEqual(cap, "0.59")

    def test_bad_caps(self):
        for c in ("-1", 0, "NaN", "Infinity", "25.01", "0.001", None):
            with self.assertRaises(Problem):
                plan({**self.spec, "cap": c})

    def test_direct_reel_not_multiplied(self):
        body, _ = plan(
            {**self.spec, "targets": "https://instagram.com/reel/AbCdE/?igsh=ignored"}
        )
        self.assertEqual(body["username"], ["https://www.instagram.com/reel/AbCdE/"])
        self.assertEqual(body["resultsLimit"], 1)

    def test_mixed_or_non_instagram_input(self):
        for raw in (
            "example https://instagram.com/reel/AbcDE/",
            "https://example.com/x",
            "/tmp/data.json",
            "@.",
            ",",
        ):
            with self.assertRaises(Problem):
                plan({**self.spec, "targets": raw})

    def test_run_ownership_and_actor(self):
        api = Apify("unit-test")
        api.account = "mine"
        for owner, actor in [("other", ACTOR_ID), ("mine", "not-reels")]:
            with (
                patch.object(
                    api,
                    "request",
                    return_value={
                        "data": {"userId": owner, "actId": actor, "id": "abcdef"}
                    },
                ),
                self.assertRaises(Problem),
            ):
                api.run("abcdef")

    def test_start_passes_the_confirmed_cap(self):
        api = Apify("unit-test")
        api.account = "mine"
        with patch.object(
            api, "request", return_value={"data": {"id": "testid"}}
        ) as req:
            body, cap = plan(self.spec)
            api.start(body, cap)
            self.assertIn("maxTotalChargeUsd=0.59", req.call_args.args[0])
            self.assertIs(req.call_args.args[1], body)


class Editor(unittest.TestCase):
    def test_unsourced_number_fails_beyond_mechanical_checks(self):
        s = "My best reel got 10,000 saves."
        self.assertTrue(lint.passed(lint.check(s)))
        self.assertTrue(review(s, brief(), [])["blocked"])
        self.assertTrue(review(s, brief(proof="10,000 views"), [])["blocked"])

    def test_known_result_requires_human_review(self):
        r = review("I cut my reel in 15 minutes.", brief(), [])
        self.assertEqual(len(r["checks"]), 14)
        self.assertFalse(r["blocked"])
        self.assertEqual(r["checks"][5]["state"], "review")
        self.assertTrue(r["test"])

    def test_near_copy(self):
        posts = analyze(
            [
                row(
                    1,
                    150,
                    transcript="I put every customer interview in a single folder.",
                )
            ]
        )
        r = review("I put every client interview in a single folder.", brief(), posts)
        self.assertTrue(r["blocked"])
        self.assertEqual(r["checks"][13]["state"], "fix")

    def test_voice_exclusions(self):
        v = voice_profile(
            "I found a watch.\\nI found an idea.\\nHow are you?".replace("\\n", "\n"),
            "creator economy,viral",
        )
        self.assertEqual(v["openers"], ["i found"])
        self.assertTrue(
            review("Who understands the creator economy?", brief(), [], v)["blocked"]
        )


class WorkspaceTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.w = Workspace(directory=self.tmp.name)

        def fake(proxy):
            proxy.account = "account"
            return "test"

        p = patch.object(Treg, "verify", fake)
        p.start()
        self.addCleanup(p.stop)
        self.w.connect("unit-test")
        self.api = self.w.client
        self.api.pricing = lambda: (TREG_RATES, False)

    def call(self, name, **data):
        return self.w.dispatch(name, data, self.w.nonce)

    def sync(self):
        self.api.run = lambda key: {
            "id": key,
            "finishedAt": EPOCH.isoformat(),
            "status": "SUCCEEDED",
        }
        self.api.items = lambda r: [
            {
                "ownerUsername": "someone",
                "shortCode": "Post1",
                "videoPlayCount": 12,
                "transcript": "What did you see?",
                "timestamp": (EPOCH - timedelta(days=5)).isoformat(),
            }
        ]
        self.call("sync", run="sample1")

    def test_auth_required_on_every_action(self):
        self.w.disconnect()
        for route in (
            "review",
            "generate",
            "quote",
            "workspace",
            "owners",
            "outcome",
            "sync",
            "voice",
            "ai",
            "save",
            "study",
        ):
            with self.assertRaises(Problem):
                self.call(route)

    def test_profile_rings_require_reels_from_this_workspace(self):
        with self.assertRaises(Problem):
            self.call("owners", handles=["someone"])
        self.sync()
        self.assertEqual(self.call("workspace")["owners"], [])
        self.call("owners", handles=["someone", "someone"])
        self.assertEqual(self.call("workspace")["owners"], ["someone"])
        for value in (None, "someone", ["absent"], [["someone"]], ["someone", None]):
            with self.subTest(value=value), self.assertRaises(Problem):
                self.call("owners", handles=value)
        self.assertEqual(self.call("workspace")["owners"], ["someone"])
        self.call("owners", handles=[])
        self.assertEqual(self.call("workspace")["owners"], [])

    def test_expiry_disconnects(self):
        self.w.verified = -1000
        with (
            patch.object(self.api, "verify", side_effect=Problem("expired")),
            self.assertRaises(Problem),
        ):
            self.call("workspace")
        self.assertFalse(self.w.status()["connected"])

    def test_empty_workspace_cannot_draft(self):
        with self.assertRaises(Problem):
            self.call("generate", brief=brief())

    def test_quote_single_use_and_consent(self):
        with patch.object(self.api, "start", return_value="run001") as start:
            q = self.call("quote", **Budget.spec)
            with self.assertRaises(Problem):
                self.call("start", quote=q["quote"])
            self.call("start", quote=q["quote"], confirmed=True)
            with self.assertRaises(Problem):
                self.call("start", quote=q["quote"], confirmed=True)
            start.assert_called_once()

    def test_snapshot_idempotence_and_scope(self):
        self.sync()
        self.sync()
        self.assertEqual(len(self.call("study", post="Post1")["series"]), 1)
        self.call("sync", run="sample2")
        self.assertEqual(len(self.call("study", post="Post1")["series"]), 2)
        with Store("other", self.tmp.name) as db:
            self.assertEqual(db.posts(), [])

    def test_verify_editorial_review_and_outcomes(self):
        self.sync()
        line = "I cut my reel in 15 minutes."
        with self.assertRaises(Problem):
            self.call("save", line=line, brief=brief())
        draft = self.call("save", line=line, brief=brief(), accepted=list(range(1, 15)))
        with self.assertRaises(Problem):
            self.call("outcome", draft=draft["id"], post="Post1", owner=False, cut="A")
        self.call(
            "outcome", draft=draft["id"], post="Post1", owner=True, cut="A", leads=2
        )
        self.assertEqual(self.call("workspace")["outcomes"][0]["views"], 12)
        with self.assertRaises(Problem):
            self.call(
                "outcome",
                draft=draft["id"],
                post="Post1",
                owner=True,
                cut="B",
                retention=190,
            )
