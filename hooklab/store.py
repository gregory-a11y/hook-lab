"""An account-specific, local history. Tokens and video bytes never reach SQLite."""

from __future__ import annotations

import hashlib
import json
import os
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from uuid import uuid4

from .apify import Problem
from .playbook import learning
from .research import analyze, canonical, normalize, number, patterns, text

SCHEMA = """
CREATE TABLE IF NOT EXISTS runs(
    id TEXT PRIMARY KEY, state TEXT NOT NULL, created TEXT NOT NULL, finished TEXT,
    cost REAL, received INTEGER, stored INTEGER);
CREATE TABLE IF NOT EXISTS observations(
    id TEXT NOT NULL, run TEXT NOT NULL REFERENCES runs(id), row_json TEXT NOT NULL,
    PRIMARY KEY(id,run));
CREATE TABLE IF NOT EXISTS prefs(id TEXT PRIMARY KEY, body TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS drafts(
    id TEXT PRIMARY KEY, created TEXT NOT NULL, body TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS outcomes(
    id TEXT PRIMARY KEY, created TEXT NOT NULL, body TEXT NOT NULL);
"""


def now():
    return canonical(datetime.now(timezone.utc))


def db_path(account):
    slug = hashlib.sha256(("hooklab:" + account).encode()).hexdigest()[:24]
    return Path.home() / ".hooklab" / (slug + ".sqlite3")


class Store:
    def __init__(self, account, directory=None):
        if not account:
            raise Problem("Connect to treg.", 401)
        path = db_path(account)
        if directory is not None:
            path = Path(directory) / path.name
        path.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
        self.db = sqlite3.connect(path, timeout=12)
        if os.name == "posix":
            path.chmod(0o600)
        self.db.row_factory = sqlite3.Row
        self.db.execute("PRAGMA foreign_keys=ON")
        self.db.executescript(SCHEMA)
        self._posts = None

    def __enter__(self):
        return self

    def __exit__(self, *args):
        self.db.close()

    def remember(self, run_id):
        with self.db:
            self.db.execute(
                "INSERT OR IGNORE INTO runs(id,state,created) VALUES (?, 'READY', ?)",
                (run_id, now()),
            )

    def sync(self, api, run_id):
        r = api.run(run_id)
        state = r["status"]
        old = self.db.execute("SELECT * FROM runs WHERE id=?", (run_id,)).fetchone()
        if old and old["stored"] is not None:
            return dict(old)
        rows = {}
        received = None
        if state == "SUCCEEDED":
            raw = api.items(r)
            received = len(raw)
            for item in raw:
                p = normalize(item, r["finishedAt"])
                if p:
                    p["run"] = run_id
                    rows[p["id"]] = p
        cost = number(r.get("usageTotalUsd"))
        with self.db:
            self.db.execute(
                """INSERT INTO runs VALUES(?,?,?,?,?,?,?)
                ON CONFLICT(id) DO UPDATE SET state=excluded.state, finished=excluded.finished,
                cost=excluded.cost, received=excluded.received, stored=excluded.stored
                WHERE runs.stored IS NULL""",
                (
                    run_id,
                    state,
                    r.get("startedAt") or now(),
                    r.get("finishedAt"),
                    cost,
                    received,
                    len(rows) if received is not None else None,
                ),
            )
            self.db.executemany(
                "INSERT OR IGNORE INTO observations VALUES(?,?,?)",
                [(code, run_id, json.dumps(p)) for code, p in rows.items()],
            )
        self._posts = None
        return dict(
            self.db.execute("SELECT * FROM runs WHERE id=?", (run_id,)).fetchone()
        )

    def posts(self, required=False):
        if self._posts is None:
            items = (
                json.loads(x[0])
                for x in self.db.execute("SELECT row_json FROM observations")
            )
            self._posts = analyze(items)
        if not self._posts and required:
            raise Problem(
                "Start or open a run with at least one reel first."
            )
        return self._posts

    def post(self, code):
        p = next((p for p in self.posts(True) if p["id"] == code), None)
        if not p:
            raise Problem("Choose a reel from this workspace.")
        return p

    def get_pref(self, name, default):
        row = self.db.execute("SELECT body FROM prefs WHERE id=?", (name,)).fetchone()
        return json.loads(row[0]) if row else default

    def set_pref(self, name, body):
        with self.db:
            self.db.execute(
                "INSERT OR REPLACE INTO prefs VALUES(?,?)", (name, json.dumps(body))
            )
        return body

    def save(self, table, body):
        assert table in {"drafts", "outcomes"}
        obj = {**body, "id": uuid4().hex, "created": now()}
        with self.db:
            self.db.execute(
                f"INSERT INTO {table} VALUES(?,?,?)",
                (obj["id"], obj["created"], json.dumps(obj)),
            )
        return obj

    def get_draft(self, draft_id):
        row = self.db.execute(
            "SELECT body FROM drafts WHERE id=?", (draft_id,)
        ).fetchone()
        if not row:
            raise Problem("Choose a saved brief from this workspace.")
        return json.loads(row[0])

    def list_all(self, table):
        assert table in {"drafts", "outcomes"}
        return [
            json.loads(row[0])
            for row in self.db.execute(
                f"SELECT body FROM {table} ORDER BY created DESC"
            )
        ]

    def outcome(self, data):
        draft = self.get_draft(data.get("draft"))
        post = self.post(data.get("post"))
        if data.get("owner") is not True or not text(data.get("cut")):
            raise Problem(
                "Select your published reel, confirm ownership and name the cut."
            )
        row = {
            "draft": draft["id"],
            "post": post["id"],
            "cut": text(data["cut"], 64),
            "notes": text(data.get("notes"), 500),
            "views": post["views"],
            "captured": post["captured"],
            "window": post["window"],
            "ratio": post["ratio"],
            "observed": post.get("observed"),
        }
        for key in ("saves", "leads", "retention"):
            val = data.get(key)
            if val is None or val == "":
                row[key] = None
                continue
            try:
                value = number(float(val))
            except (ValueError, TypeError):
                value = None
            if (
                value is None
                or (key == "retention" and value > 100)
                or (key != "retention" and value % 1)
            ):
                raise Problem(
                    "Use whole positive counts or zero and a retention rate from 0 to 100."
                )
            row[key] = value
        return self.save("outcomes", row)

    def notes(self, data):
        p = self.post(data.get("post"))
        return self.set_pref(
            "notes:" + p["id"],
            {
                key: text(data.get(key), 600)
                for key in ("visual", "promise", "turn", "proof", "action")
            },
        )

    def workspace(self):
        posts = self.posts()
        fields = (
            "id",
            "creator",
            "posted",
            "captured",
            "duration",
            "hook",
            "form",
            "source",
            "reason",
            "window",
            "mode",
            "ratio",
            "views",
            "likes",
            "shares",
            "comments",
            "pinned",
            "paid",
            "median",
            "observed",
            "format",
        )
        return {
            "posts": [
                {**{k: p.get(k) for k in fields}, "peersCount": len(p["peers"])}
                for p in posts
            ],
            "runs": [
                dict(r)
                for r in self.db.execute(
                    "SELECT * FROM runs ORDER BY created DESC LIMIT 100"
                )
            ],
            "drafts": self.list_all("drafts"),
            "outcomes": self.list_all("outcomes"),
            "voice": self.get_pref("voice", {}),
            "patterns": patterns(posts),
            "owners": self.get_pref("owners", []),
            "favorites": self.get_pref("favorites", []),
            "learning": learning(self),
        }
