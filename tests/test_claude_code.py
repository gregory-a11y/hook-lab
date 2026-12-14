"""Drafting through the local Claude Code CLI, on the user's own plan."""

import json
import unittest
from types import SimpleNamespace
from unittest.mock import patch

from hooklab import coach
from hooklab.apify import Problem

DRAFTS = {"drafts": [{"angle": a, "line": f"Line {a}.", "why": "w", "frame": "f"} for a in "ABC"]}


def answer(result, error=False):
    return SimpleNamespace(stdout=json.dumps({"is_error": error, "result": result}), stderr="")


class ClaudeCode(unittest.TestCase):
    def setUp(self):
        p = patch.dict("os.environ", {"ANTHROPIC_API_KEY": "", "ANTHROPIC_MODEL": ""})
        p.start()
        self.addCleanup(p.stop)
        w = patch.object(coach.shutil, "which", return_value="/usr/local/bin/claude")
        w.start()
        self.addCleanup(w.stop)

    def test_configured_without_api_key(self):
        self.assertTrue(coach.configured())
        with patch.dict("os.environ", {"HOOKLAB_CLAUDE_CODE": "off"}):
            self.assertFalse(coach.configured())

    def test_text_only_call_returns_three_drafts(self):
        with patch.object(coach.subprocess, "run", return_value=answer("Here:\n" + json.dumps(DRAFTS))) as run:
            drafts = coach._request({"brief": {"idea": "x"}})
        self.assertEqual([d["line"] for d in drafts], ["Line A.", "Line B.", "Line C."])
        args = run.call_args.args[0]
        self.assertEqual(args[args.index("--tools") + 1], "")
        for flag in ("-p", "--strict-mcp-config", "--no-session-persistence", "--disable-slash-commands"):
            self.assertIn(flag, args)
        self.assertNotIn("ANTHROPIC_API_KEY", run.call_args.kwargs["env"])
        self.assertEqual(json.loads(run.call_args.kwargs["input"]), {"brief": {"idea": "x"}})

    def test_signed_out_and_bad_answers_are_clear_problems(self):
        cases = (
            answer("Failed to authenticate: OAuth session expired", error=True),
            answer("no json here"),
            SimpleNamespace(stdout="", stderr="boom"),
        )
        for case in cases:
            with self.subTest(case=case), patch.object(coach.subprocess, "run", return_value=case):
                with self.assertRaises(Problem):
                    coach._request({})


if __name__ == "__main__":
    unittest.main()
