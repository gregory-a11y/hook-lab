"""Run 'python3 -m hooklab' from source, or launch the release archive."""

from __future__ import annotations

import argparse
import getpass
import json
import sys
import time
from pathlib import Path

from . import VERSION
from .apify import Problem
from .treg import TERMINAL, local_token
from .server import serve
from .service import Workspace
from .store import db_path


def args_for_cli(argv=None):
    p = argparse.ArgumentParser(
        prog="hooklab", description="FounderOS · Hook Lab. Launch with no arguments."
    )
    p.add_argument("--version", action="version", version=VERSION)
    p.add_argument(
        "--no-browser",
        action="store_true",
        help="Print the loopback URL without opening it.",
    )
    p.add_argument(
        "--port",
        type=int,
        default=0,
        help="Use a specific loopback port (default 8765, or a free one if taken).",
    )
    sub = p.add_subparsers(dest="command")
    sub.add_parser(
        "doctor", help="Check Python and the application bundle, without any requests."
    )
    sub.add_parser("account", help="Verify your treg connection.")
    sub.add_parser("runs", help="List recent runs on this computer.")
    sub.add_parser(
        "profile", help="Show creator baselines, outliers and the personal playbook."
    )
    sub.add_parser("report", help="Return workspace evidence as JSON.")
    sub.add_parser(
        "sync", help="Open an existing run by ID."
    ).add_argument("run")
    sub.add_parser("study", help="Get a line-by-line reel breakdown.").add_argument(
        "post"
    )
    scrape = sub.add_parser(
        "scrape", help="Review a per-run budget, then confirm in the terminal."
    )
    scrape.add_argument(
        "targets", nargs="+", help="Public handles OR Instagram reel URLs."
    )
    scrape.add_argument("--limit", type=int, default=6)
    scrape.add_argument("--cap", default="1.00")
    scrape.add_argument("--transcripts", action="store_true")
    scrape.add_argument("--shares", action="store_true")
    for action in ("evidence", "review"):
        cmd = sub.add_parser(
            action, help="Read a writing brief JSON from stdin or --file."
        )
        cmd.add_argument("--file", type=Path)
    return p.parse_args(argv)


def main(argv=None):
    a = args_for_cli(argv)
    token, org = local_token()
    w = Workspace(token, org=org)
    if a.command == "doctor":
        from importlib.resources import files

        print("Python", sys.version.split()[0])
        ok = files("hooklab").joinpath("app.html").is_file()
        print("App bundle", "ready" if ok else "missing")
        print("treg token", "available" if token else "run `treg login` or set TREG_TOKEN")
        return int(not ok)
    if not a.command:
        if a.port < 0 or a.port > 65535:
            raise Problem("Pick a port between 0 and 65535.")
        serve(w, a.port, not a.no_browser)
        return 0
    if not token:
        if not sys.stdin.isatty():
            raise Problem("Run `treg login` or set TREG_TOKEN for non-interactive use.")
        token = getpass.getpass("treg token (hidden): ")
    state = w.connect(token)

    def call(path, **data):
        return w.dispatch(path, data, w.nonce)

    if a.command == "account":
        result = {
            "account": state["account"],
            "localFile": str(db_path(w.client.account)),
        }
    elif a.command == "runs":
        result = call("recent")
    elif a.command == "profile":
        result = call("profile")
    elif a.command == "report":
        result = call("workspace")
    elif a.command == "sync":
        result = call("sync", run=a.run)
    elif a.command == "study":
        result = call("study", post=a.post)
    elif a.command in {"evidence", "review"}:
        data = json.loads(
            a.file.read_text(encoding="utf-8") if a.file else sys.stdin.read(256001)
        )
        result = w.dispatch(a.command, data, w.nonce)
    else:
        q = call(
            "quote",
            targets=",".join(a.targets),
            limit=a.limit,
            cap=a.cap,
            shares=a.shares,
            transcripts=a.transcripts,
        )
        print(json.dumps(q["settings"], indent=2), file=sys.stderr)
        for label, amount in q["items"].items():
            print(f"  {label}  ${amount:.4f}", file=sys.stderr)
        if not q["live"]:
            print(
                "Using bundled reference rates. Check prices with `treg catalog get`.",
                file=sys.stderr,
            )
        print(
            f"Estimate ${q['estimate']:.4f} from treg catalog prices. Run cap ${q['cap']}.",
            file=sys.stderr,
        )
        if q["estimate"] > float(q["cap"]):
            print(
                "Estimate exceeds your cap. You may get fewer results.", file=sys.stderr
            )
        if (
            not sys.stdin.isatty()
            or input("Type RUN to authorize one treg run: ").strip() != "RUN"
        ):
            print("Cancelled.", file=sys.stderr)
            return 1
        run = call("start", quote=q["quote"], confirmed=True)["id"]
        print(
            f"Run {run}. Hook Lab must stay open until the run finishes.",
            file=sys.stderr,
        )
        end = time.monotonic() + 900
        while True:
            result = call("sync", run=run)
            if result["state"] in TERMINAL or time.monotonic() >= end:
                break
            time.sleep(3)
    print(json.dumps(result, indent=2))
    if a.command in ("scrape", "sync") and result["state"] != "SUCCEEDED":
        return 2
    return 0


def entry():
    try:
        return main()
    except Problem as e:
        print(f"Hook Lab · {e}", file=sys.stderr)
    except (ValueError, EOFError, OSError) as e:
        print(
            f"Hook Lab · Check your file, port and input ({type(e).__name__}).",
            file=sys.stderr,
        )
    except KeyboardInterrupt:
        print("Cancelled.", file=sys.stderr)
    return 1


if __name__ == "__main__":
    sys.exit(entry())
