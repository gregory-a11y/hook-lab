"""treg source: row mapping, pinned reels, budget cap, fallbacks and local runs."""

import json
import time
import unittest
from tempfile import TemporaryDirectory
from unittest.mock import patch

from hooklab.apify import Problem
from hooklab.research import normalize
from hooklab.service import Workspace
from hooklab.treg import (
    FALLBACK,
    POST,
    REELS,
    TRANSCRIPT,
    TRANSCRIPT_BACKUP,
    VIDEO,
    Treg,
    estimate_items,
    first_text,
    mark_pinned,
    plan,
    post_row,
    reel_row,
    run_reference,
    video_link,
)


def reel(code, created, views=100, pinned=False):
    return {
        "shortcode": code,
        "username": "example",
        "createdUtc": created,
        "views": views,
        "likes": 5,
        "comments": 1,
        "reshares": 2,
        "durationSeconds": 30.5,
        "caption": "A caption",
        "isPinned": pinned,
        "paidPartnership": False,
    }


def page(reels, cursor=None):
    return {"output": {"found": True, "data": {"reels": reels, "nextCursor": cursor}}}


def transcript(text):
    return {"output": {"data": {"transcripts": [{"text": text}]}}}


class Fake:
    """Answers treg calls by endpoint and records them, without network."""

    def __init__(self, answers, cost=0.001):
        self.answers, self.cost, self.calls = answers, cost, []

    def __call__(self, endpoint, body=None, query=None):
        self.calls.append(endpoint)
        answer = self.answers[endpoint]
        value = answer(body, query) if callable(answer) else answer
        if isinstance(value, Exception):
            raise value
        return value, self.cost


class Mapping(unittest.TestCase):
    def test_reel_row_reads_as_an_apify_item(self):
        row = reel_row(reel("Abc123", 1_700_000_000, views=42))
        item = normalize({**row, "transcript": "Hello there friend."}, "2026-12-14T00:00:00Z")
        self.assertEqual(item["id"], "Abc123")
        self.assertEqual(item["creator"], "example")
        self.assertEqual(item["views"], 42)
        self.assertEqual(item["shares"], 2)
        self.assertEqual(item["posted"], "2023-11-14T22:13:20.000Z")
        self.assertEqual(item["transcript"], "Hello there friend.")

    def test_hidden_counts_are_unknown(self):
        row = reel_row({**reel("Abc123", 1_700_000_000), "countsHidden": True})
        self.assertIsNone(row["videoPlayCount"])
        self.assertIsNone(row["likesCount"])

    def test_old_reels_listed_first_are_pinned(self):
        rows = [reel_row(reel(c, t)) for c, t in (("Old1", 100), ("Old2", 200), ("New", 900), ("Prev", 800))]
        mark_pinned(rows)
        self.assertEqual([r["isPinned"] for r in rows], [True, True, False, False])

    def test_post_row_reads_instagram_media(self):
        media = {
            "shortcode": "Xyz789",
            "owner": {"username": "example"},
            "taken_at_timestamp": 1_700_000_000,
            "video_play_count": 77,
            "edge_media_preview_like": {"count": 3},
            "comment_count": 4,
            "video_duration": 12.0,
            "edge_media_to_caption": {"edges": [{"node": {"text": "Hi"}}]},
        }
        row = post_row({"data": {"xdt_shortcode_media": media}})
        self.assertEqual((row["shortCode"], row["videoPlayCount"], row["caption"]), ("Xyz789", 77, "Hi"))
        self.assertIsNone(post_row({"data": {}}))

    def test_transcript_text_from_either_provider(self):
        self.assertEqual(first_text(transcript("one")), "one")
        self.assertEqual(first_text({"transcripts": [{"text": "two"}]}), "two")
        self.assertEqual(first_text({"output": {"found": False}}), "")

    def test_estimate_counts_pages_and_transcripts(self):
        body, cap = plan({"targets": "a, b", "limit": 13, "cap": "1.00", "transcripts": True})
        items = estimate_items(body, FALLBACK)
        self.assertEqual(items["Reel pages"], round(4 * FALLBACK["page"], 7))
        self.assertEqual(items["Speech transcripts"], round(26 * FALLBACK["transcript"], 7))
        self.assertEqual(cap, "1.00")

    def test_live_prices_use_dollars_not_provider_credits(self):
        costs = {
            REELS: {"value": 0.002, "currency": "USD", "usd": 0.002},
            POST: {"value": 1, "currency": "credit", "usd": 0.00188},
            TRANSCRIPT: {"value": 0.002, "currency": "USD"},
        }
        api = Treg("unit-test")
        answer = lambda path, **_: ({"endpoint": {"cost": costs[path.rsplit("/", 1)[1]]}}, 0)
        with patch.object(api, "request", side_effect=answer):
            rates, live = api.pricing()
        self.assertTrue(live)
        self.assertEqual(rates, {"page": 0.002, "reel": 0.00188, "transcript": 0.002})
        costs[POST] = {"value": 1, "currency": "credit"}
        with patch.object(api, "request", side_effect=answer):
            self.assertEqual(api.pricing(), (FALLBACK, False))

    def test_run_ids_only(self):
        self.assertEqual(run_reference(" abc123 "), "abc123")
        for bad in ("", None, "https://example.org/x", "../../etc"):
            with self.subTest(bad=bad), self.assertRaises(Problem):
                run_reference(bad)


class Video(unittest.TestCase):
    good = "https://scontent-mad2-1.cdninstagram.com/o1/v/t2/reel.mp4?x=1"

    def test_link_only_from_instagram_cdn_over_https(self):
        anyapi = lambda link: {"output": {"data": {"videoUrl": link}}}
        self.assertEqual(video_link(anyapi(self.good)), self.good)
        media = {"output": {"data": {"media": [{"videoUrl": self.good}]}}}
        self.assertEqual(video_link(media), self.good)
        creators = {"data": {"xdt_shortcode_media": {"video_url": self.good}}}
        self.assertEqual(video_link(creators), self.good)
        for bad in (
            "http://scontent.cdninstagram.com/a.mp4",
            "https://evil.example/a.mp4",
            "https://cdninstagram.com.evil.example/a.mp4",
            None,
        ):
            with self.subTest(bad=bad):
                self.assertEqual(video_link(anyapi(bad)), "")

    def test_backup_provider_when_first_has_no_video(self):
        api = Treg("unit-test")
        fake = Fake({
            VIDEO: {"output": {"data": {"videoUrl": None}}},
            POST: {"data": {"xdt_shortcode_media": {"video_url": self.good}}},
        })

        class Answer:
            def __enter__(self):
                return self

            def __exit__(self, *a):
                return False

            def read(self, n):
                return b"mp4-bytes"

        with patch.object(api, "call", fake), patch.object(api._http, "open", return_value=Answer()) as get:
            body, cost = api.video("Abc123")
        self.assertEqual(body, b"mp4-bytes")
        self.assertEqual(fake.calls, [VIDEO, POST])
        self.assertAlmostEqual(cost, 0.002)
        sent = get.call_args.args[0]
        self.assertEqual(sent.full_url, self.good)
        self.assertFalse(any("treg" in k.lower() for k in sent.headers))

    def test_no_video_and_bad_codes(self):
        api = Treg("unit-test")
        with patch.object(api, "call", Fake({VIDEO: {}, POST: {}})), self.assertRaises(Problem):
            api.video("Abc123")
        with self.assertRaises(Problem):
            api.video("../etc")


class Runs(unittest.TestCase):
    def setUp(self):
        self.tmp = TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.api = Treg("unit-test", directory=self.tmp.name)
        self.api.account = "treg-1"
        self.api.pricing = lambda: (FALLBACK, False)

    def wait(self, run_id):
        end = time.monotonic() + 10
        while time.monotonic() < end:
            r = self.api.run(run_id)
            if r["status"] != "RUNNING":
                return r
            time.sleep(0.02)
        self.fail("run did not finish")

    def go(self, answers, spec, cost=0.001):
        fake = Fake(answers, cost)
        body, cap = plan(spec)
        with patch.object(self.api, "call", fake):
            run = self.wait(self.api.start(body, cap))
        return run, fake

    def test_pages_until_limit_skips_pinned_and_transcribes(self):
        first = [reel("Pin", 10)] + [reel(f"A{i}", 1000 - i) for i in range(11)]
        second = [reel(f"B{i}", 500 - i) for i in range(12)]
        answers = {
            REELS: lambda b, q: page(second) if b.get("cursor") else page(first, "next"),
            TRANSCRIPT: transcript("We help founders."),
        }
        run, fake = self.go(answers, {"targets": "example", "limit": 14, "cap": "1.00", "transcripts": True})
        codes = [r["shortCode"] for r in run["items"]]
        self.assertEqual(run["status"], "SUCCEEDED")
        self.assertEqual(len(codes), 14)
        self.assertNotIn("Pin", codes)
        self.assertEqual(fake.calls.count(REELS), 2)
        self.assertTrue(all(r["transcript"] == "We help founders." for r in run["items"]))
        self.assertAlmostEqual(run["usageTotalUsd"], 0.016)

    def test_backup_transcript_on_busy_or_empty_answer(self):
        for primary in (Problem("busy", 503), transcript("")):
            with self.subTest(primary=primary), patch("hooklab.treg.time.sleep"):
                answers = {
                    REELS: page([reel("A1", 100)]),
                    TRANSCRIPT: primary,
                    TRANSCRIPT_BACKUP: {"transcripts": [{"text": "From the backup."}]},
                }
                run, _ = self.go(answers, {"targets": "example", "limit": 1, "cap": "1.00", "transcripts": True})
                self.assertEqual(run["items"][0].get("transcript"), "From the backup.", (run["status"], run["notes"]))

    def test_cap_stops_before_overspending(self):
        answers = {REELS: page([reel(f"A{i}", 100 - i) for i in range(5)]), TRANSCRIPT: transcript("Hi there.")}
        run, fake = self.go(answers, {"targets": "example", "limit": 5, "cap": "0.01", "transcripts": True}, cost=0.002)
        self.assertLessEqual(run["usageTotalUsd"], 0.01)
        self.assertLess(fake.calls.count(TRANSCRIPT), 5)

    def test_direct_link_and_unknown_account(self):
        media = {"data": {"xdt_shortcode_media": {"shortcode": "Xyz789", "owner": {"username": "me"}, "video_play_count": 9}}}
        run, _ = self.go({POST: media}, {"targets": "https://www.instagram.com/reel/Xyz789/", "cap": "1.00"})
        self.assertEqual(run["items"][0]["videoPlayCount"], 9)
        run, _ = self.go({REELS: Problem("missing", 404)}, {"targets": "nobody", "limit": 3, "cap": "1.00"})
        self.assertEqual(run["status"], "FAILED")
        self.assertIn("@nobody", run["notes"][0])

    def test_run_from_another_team_is_refused(self):
        run, _ = self.go({REELS: page([reel("A1", 100)])}, {"targets": "example", "limit": 1, "cap": "1.00"})
        self.api.account = "treg-2"
        with self.assertRaises(Problem):
            self.api.run(run["id"])

    def test_interrupted_run_keeps_what_it_collected(self):
        folder = self.api.folder()
        record = {"id": "lost01", "status": "RUNNING", "account": "treg-1", "startedAt": "2026-12-14T00:00:00.000Z",
                  "finishedAt": None, "usageTotalUsd": 0.0, "settings": {}, "cap": "1.00", "notes": [],
                  "items": [reel_row(reel("A1", 100))]}
        (folder / "lost01.json").write_text(json.dumps(record))
        self.assertEqual(self.api.run("lost01")["status"], "SUCCEEDED")


class Workspace_(unittest.TestCase):
    def test_same_run_synced_twice_stores_once(self):
        with TemporaryDirectory() as folder, patch.object(Treg, "request", return_value=({"org_id": 7, "org": "team"}, 0)):
            w = Workspace(directory=folder)
            w.connect("unit-test")
            w.client.pricing = lambda: (FALLBACK, False)
            fake = Fake({REELS: page([reel("Reel123", 100)])})
            with patch.object(w.client, "call", fake):
                body, cap = plan({"targets": "example", "limit": 1, "cap": "1.00"})
                run_id = w.client.start(body, cap)
                end = time.monotonic() + 10
                while w.client.run(run_id)["status"] == "RUNNING" and time.monotonic() < end:
                    time.sleep(0.02)
            for _ in range(2):
                result = w.dispatch("sync", {"run": run_id}, w.nonce)
                self.assertEqual(result["stored"], 1)
            sample = w.dispatch("study", {"post": "Reel123"}, w.nonce)
            self.assertEqual(len(sample["series"]), 1)


if __name__ == "__main__":
    unittest.main()
