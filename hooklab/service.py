"""Operations shared by local clients. No anonymous research or file-based dataset path."""

from __future__ import annotations

import hmac
import secrets
import threading
import time

from . import VERSION, coach, playbook
from .apify import Problem
from .treg import Treg, estimate, estimate_items, plan, run_reference
from .research import study
from .store import Store
from .writing import candidates, clean_brief, make_draft, review, sources, voice_profile


class Workspace:
    def __init__(self, token="", directory=None, org=""):
        self.env_token = token
        self.env_org = org
        self.client = None
        self.username = ""
        self.directory = directory
        self.pending = {}
        self.nonce = ""
        self.verified = 0
        self.lock = threading.RLock()

    def disconnect(self):
        self.client = None
        self.username = ""
        self.pending = {}
        self.nonce = ""
        self.verified = 0

    def connect(self, token):
        self.disconnect()
        if not isinstance(token, str):
            raise Problem("Connect with your treg token.")
        client = Treg(
            token or self.env_token, "" if token else self.env_org, self.directory
        )
        self.username = client.verify()
        self.client = client
        self.verified = time.monotonic()
        self.nonce = secrets.token_hex(24)
        return self.status()

    def status(self):
        return {
            "connected": bool(self.client),
            "account": self.username,
            "hasEnv": bool(self.env_token),
            "version": VERSION,
            "hasClaude": coach.configured(),
            "session": self.nonce,
        }

    def check(self, nonce, fresh=False):
        if (
            not self.client
            or not self.nonce
            or not isinstance(nonce, str)
            or not hmac.compare_digest(nonce, self.nonce)
        ):
            raise Problem("Reconnect your treg account.", 401)
        if fresh or time.monotonic() - self.verified > 120:
            try:
                self.client.verify()
                self.verified = time.monotonic()
            except Problem as e:
                self.disconnect()
                raise Problem(
                    "treg could not revalidate this session. Reconnect to continue.",
                    401,
                ) from e

    def video(self, data, nonce=""):
        """One reel's MP4, fetched on request. Returns (bytes, cost in USD)."""
        with self.lock:
            if not isinstance(data, dict):
                raise Problem("Use a JSON object.")
            self.check(nonce)
            client = self.client
            with Store(client.account, self.directory) as db:
                code = db.post(data.get("post"))["id"]
        # The download runs outside the lock so the rest of the app stays responsive.
        return client.video(code)

    def dispatch(self, path, data, nonce=""):
        with self.lock:
            if not isinstance(data, dict):
                raise Problem("Use a JSON object.")
            if path == "status":
                if self.client:
                    self.check(self.nonce)
                return self.status()
            if path == "disconnect":
                self.disconnect()
                return self.status()
            if path == "connect":
                return self.connect(data.get("token", ""))
            self.check(nonce, path in {"start", "sync", "generate", "save", "ai"})
            with Store(self.client.account, self.directory) as db:
                return self._action(db, path, data)

    def _action(self, db, action, data):
        api = self.client
        if action == "workspace":
            return db.workspace()
        if action == "recent":
            return api.recent()
        if action == "quote":
            body, cap = plan(data)
            rates, live = api.pricing()
            ident = secrets.token_urlsafe(25)
            self.pending = {ident: (time.monotonic() + 300, body, cap)}
            return {
                "quote": ident,
                "settings": body,
                "rates": rates,
                "items": estimate_items(body, rates),
                "live": live,
                "estimate": estimate(body, rates),
                "cap": cap,
            }
        if action == "start":
            ident = data.get("quote")
            if not isinstance(ident, str) or data.get("confirmed") is not True:
                raise Problem("Review the estimate and confirm this run.")
            match = self.pending.pop(ident, None)
            if not match or time.monotonic() > match[0]:
                raise Problem(
                    "Estimate expired or already used. Check Recent runs before trying again."
                )
            run = api.start(*match[1:])
            db.remember(run)
            return {"id": run}
        if action == "sync":
            return db.sync(api, run_reference(data.get("run")))
        # Every feature below requires at least one record from a finished run.
        posts = db.posts(True)
        voice = db.get_pref("voice", {})
        if action == "study":
            p = db.post(data.get("post"))
            return {
                **study(p),
                "structure": playbook.structure(p),
                "notes": db.get_pref("notes:" + p["id"], {}),
            }
        if action == "profile":
            return playbook.summary(db)
        if action == "notes":
            return db.notes(data)
        if action == "favorite":
            p = db.post(data.get("post"))
            ids = db.get_pref("favorites", [])
            if p["id"] in ids:
                ids.remove(p["id"])
            else:
                ids.append(p["id"])
            return db.set_pref("favorites", ids)
        if action == "owners":
            handles = data.get("handles")
            allowed = {post["creator"] for post in posts}
            if not isinstance(handles, list) or any(
                not isinstance(h, str) or h not in allowed for h in handles
            ):
                raise Problem("Pick your profiles from this workspace.")
            return db.set_pref("owners", sorted(set(handles)))
        if action == "voice":
            return db.set_pref(
                "voice", voice_profile(data.get("examples"), data.get("avoid"))
            )
        if action in {"review", "generate", "ai", "evidence"}:
            b = clean_brief(data.get("brief"))
            if b["reference"]:
                db.post(b["reference"])
            if action == "review":
                return review(data.get("line"), b, posts, voice)
            if action == "evidence":
                return {
                    **coach.evidence(posts, b, voice),
                    **playbook.for_writer(db, sources(posts, b)),
                }
            if action == "ai":
                if data.get("confirmed") is not True:
                    raise Problem(
                        "Confirm sending the brief and research excerpts to Claude."
                    )
                return coach.generate(db, b)
            return candidates(b, posts, voice)
        if action == "save":
            return make_draft(db, data)
        if action == "outcome":
            return db.outcome(data)
        raise Problem("Unknown operation.", 404)
