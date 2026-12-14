"""The only network data source: Instagram reels through treg (https://treg.to).

treg holds the provider keys and bills each call to the team's prepaid balance.
Hook Lab sends the treg token in a header to treg only, never in a URL, a log or
an error message. A "run" is a local scrape executed in a background thread and
recorded on disk, so the rest of Hook Lab sees the same rows an Apify Reel
Scraper dataset would contain.
"""

from __future__ import annotations

import json
import math
import os
import re
import secrets
import socket
import ssl
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from decimal import Decimal, InvalidOperation
from hashlib import sha256
from pathlib import Path

from .apify import NoRedirect, Problem, clean_id, instagram_target, integer

BASE = "https://treg.to"
MAX_ROWS = 1000
MAX_CAP = 25
PAGE_SIZE = 12
TERMINAL = ("SUCCEEDED", "FAILED", "TIMED-OUT", "ABORTED")

REELS = "anyapi.instagram.user.reels"
POST = "scrapecreators.x.v1-instagram-post"
TRANSCRIPT = "anyapi.instagram.media_transcript"
TRANSCRIPT_BACKUP = "scrapecreators.x.v2-instagram-media-transcript"
VIDEO = "anyapi.instagram.post.detail"
MAX_VIDEO = 150 * 1024 * 1024
# Instagram serves reel files from its own CDN only.
VIDEO_HOSTS = (".cdninstagram.com", ".fbcdn.net")


def video_link(payload) -> str:
    """The fresh MP4 link in either provider's answer for one reel."""
    if not isinstance(payload, dict):
        return ""
    data = (payload.get("output") or {}).get("data")
    if isinstance(data, dict):
        media = data.get("media") or [{}]
        link = data.get("videoUrl") or (media[0] or {}).get("videoUrl")
    else:
        media = (payload.get("data") or {}).get("xdt_shortcode_media") or {}
        link = media.get("video_url")
    if not isinstance(link, str):
        return ""
    parts = urllib.parse.urlsplit(link)
    host = (parts.hostname or "").lower()
    if parts.scheme != "https" or not host.endswith(VIDEO_HOSTS):
        return ""
    return link

# Catalog ceilings used when treg's live price cannot be read.
FALLBACK = {"page": 0.002, "reel": 0.00188, "transcript": 0.002}
PRICED = {"page": REELS, "reel": POST, "transcript": TRANSCRIPT}


def local_token() -> tuple[str, str]:
    """TREG_TOKEN first, then the treg CLI sign-in on this machine."""
    token = os.getenv("TREG_TOKEN", "").strip()
    org = os.getenv("TREG_ORG", "").strip()
    if token:
        return token, org
    try:
        config = json.loads((Path.home() / ".treg" / "config.json").read_text())
        if isinstance(config, dict) and isinstance(config.get("token"), str):
            return config["token"].strip(), str(config.get("active_org") or "")
    except (OSError, ValueError):
        pass
    return "", org


def run_reference(value) -> str:
    if isinstance(value, str) and re.fullmatch(r"[A-Za-z0-9_-]{5,64}", value.strip()):
        return value.strip()
    raise Problem("Choose a run from the list of recent runs.")


def plan(spec: dict) -> tuple[dict, str]:
    raw = spec.get("targets")
    if not isinstance(raw, str) or not raw.strip() or len(raw) > 6000:
        raise Problem("Enter at least one creator or reel.")
    targets = list(
        dict.fromkeys(
            instagram_target(s) for s in re.split(r"[,\s]+", raw.strip()) if s
        )
    )
    if not 1 <= len(targets) <= 20:
        raise Problem("Choose 1–20 creators or direct links per run.")
    direct = sum(x.startswith("https://") for x in targets)
    if direct and direct != len(targets):
        raise Problem(
            "Run handles and direct links separately so the estimate is accurate."
        )
    limit = 1 if direct else integer(spec.get("limit"), "Reels per creator", 1, 50)
    try:
        cap = Decimal(str(spec.get("cap")))
        if (
            not cap.is_finite()
            or not Decimal("0.01") <= cap <= MAX_CAP
            or cap.as_tuple().exponent < -2
        ):
            raise InvalidOperation
    except (ValueError, InvalidOperation):
        raise Problem(
            f"Set a per-run cap from $0.01 to ${MAX_CAP}.00 in whole cents."
        ) from None
    return {
        "username": targets,
        "resultsLimit": limit,
        "skipPinnedPosts": True,
        "includeTranscript": spec.get("transcripts") is True,
        # Share counts come with every reel row at no extra cost.
        "includeSharesCount": True,
    }, f"{cap:.2f}"


def _direct(body: dict) -> bool:
    return all(t.startswith("https://") for t in body["username"])


def estimate_items(body: dict, rates: dict) -> dict:
    """One reels page per 12 reels per creator, one call per direct link and transcript."""
    count = len(body["username"]) * body["resultsLimit"]
    if _direct(body):
        parts = {"Reels": rates["reel"] * count}
    else:
        pages = len(body["username"]) * math.ceil(body["resultsLimit"] / PAGE_SIZE)
        parts = {"Reel pages": rates["page"] * pages}
    if body["includeTranscript"]:
        parts["Speech transcripts"] = rates["transcript"] * count
    return {k: round(v, 7) for k, v in parts.items()}


def estimate(body: dict, rates: dict) -> float:
    return round(sum(estimate_items(body, rates).values()), 5)


def iso(seconds) -> str | None:
    if type(seconds) not in (int, float) or not 0 < seconds < 10**11:
        return None
    return (
        datetime.fromtimestamp(seconds, timezone.utc)
        .isoformat(timespec="milliseconds")
        .replace("+00:00", "Z")
    )


def now() -> str:
    return iso(time.time()) or ""


def reel_row(r: dict) -> dict | None:
    """An AnyAPI reel row in the field names of an Apify Reel Scraper item."""
    code = r.get("shortcode")
    if not isinstance(code, str):
        return None
    hidden = r.get("countsHidden") is True
    return {
        "shortCode": code,
        "url": f"https://www.instagram.com/reel/{code}/",
        "ownerUsername": r.get("username") or r.get("owner"),
        "timestamp": iso(r.get("createdUtc")),
        "videoPlayCount": None if hidden else r.get("views"),
        "likesCount": None if hidden else r.get("likes"),
        "commentsCount": r.get("comments"),
        "sharesCount": r.get("reshares"),
        "videoDuration": r.get("durationSeconds"),
        "caption": r.get("caption") or "",
        "isPinned": r.get("isPinned") is True,
        "paidPartnership": r.get("paidPartnership") is True,
    }


def mark_pinned(rows: list[dict]):
    """Instagram lists up to three pinned reels first, whatever their date.

    AnyAPI does not always flag them, so a leading reel older than a reel listed
    after it on the first page is treated as pinned.
    """
    for i, row in enumerate(rows[:3]):
        later = [r["timestamp"] for r in rows[i + 1 :] if r["timestamp"]]
        if row["timestamp"] and later and max(later) > row["timestamp"]:
            row["isPinned"] = True


def post_row(data: dict) -> dict | None:
    """A ScrapeCreators post (Instagram's own media object) as an Apify item."""
    m = (data.get("data") or {}).get("xdt_shortcode_media")
    if not isinstance(m, dict) or not isinstance(m.get("shortcode"), str):
        return None
    edges = (m.get("edge_media_to_caption") or {}).get("edges") or []
    caption = edges[0].get("node", {}).get("text", "") if edges else ""
    owner = m.get("owner") or {}
    return {
        "shortCode": m["shortcode"],
        "url": f"https://www.instagram.com/reel/{m['shortcode']}/",
        "ownerUsername": owner.get("username"),
        "timestamp": iso(m.get("taken_at_timestamp")),
        "videoPlayCount": m.get("video_play_count") or m.get("video_view_count"),
        "likesCount": (m.get("edge_media_preview_like") or {}).get("count"),
        "commentsCount": m.get("comment_count")
        or (m.get("edge_media_to_parent_comment") or {}).get("count"),
        "videoDuration": m.get("video_duration"),
        "caption": caption,
        "isPinned": False,
        "paidPartnership": m.get("is_paid_partnership") is True,
    }


def first_text(payload) -> str:
    """The transcript text in either provider's answer."""
    data = payload.get("output", {}).get("data", payload) if isinstance(payload, dict) else {}
    items = data.get("transcripts") if isinstance(data, dict) else None
    if isinstance(items, list):
        return " ".join(
            t["text"] for t in items if isinstance(t, dict) and isinstance(t.get("text"), str)
        ).strip()
    return ""


class Treg:
    def __init__(self, token: str, org: str = "", directory=None):
        self._token = token.strip()
        if not self._token or not re.fullmatch(r"[!-~]{1,512}", self._token):
            raise Problem("Paste your treg token, or sign in with the treg CLI.", 401)
        self._org = org if re.fullmatch(r"[A-Za-z0-9_.-]{0,64}", org or "") else ""
        self.account = ""
        self.team = ""
        self._http = urllib.request.build_opener(NoRedirect)
        self._directory = directory

    # ---------- HTTP ----------

    def request(self, path: str, body=None, method=None, query=None, timeout=60):
        headers = {
            "Accept": "application/json",
            "User-Agent": "HookLab/1.0",
            "X-Treg-Token": self._token,
        }
        if self._org:
            headers["X-Treg-Org"] = self._org
        raw = None
        if body is not None:
            raw = json.dumps(body).encode()
            headers["Content-Type"] = "application/json"
        url = BASE + path + ("?" + urllib.parse.urlencode(query) if query else "")
        req = urllib.request.Request(url, data=raw, headers=headers, method=method)
        try:
            with self._http.open(req, timeout=timeout) as res:
                payload = res.read(12 * 1024 * 1024 + 1)
                if len(payload) > 12 * 1024 * 1024:
                    raise Problem("treg returned a very large result.", 502)
                cost = int(res.headers.get("X-Treg-Cost-Micro") or 0) / 1_000_000
                return json.loads(payload), cost
        except urllib.error.HTTPError as e:
            messages = {
                400: "treg rejected the request. Check the handle or link.",
                401: "treg could not verify this token. Run `treg login` or paste a new token.",
                402: "Your treg balance is too low. Top up in the treg dashboard.",
                403: "This treg token cannot use that tool.",
                404: "Instagram has no public reel or account here.",
                429: "treg or the provider is busy. Wait a moment and try again.",
            }
            raise Problem(
                messages.get(e.code, f"treg returned HTTP {e.code}. Try again shortly."),
                e.code if e.code in messages else 502,
            ) from None
        except (socket.timeout, OSError, ValueError, ssl.SSLError, urllib.error.URLError):
            raise Problem(
                "Could not reach treg. Check your network and Python certificates.", 502
            ) from None

    def call(self, endpoint, body=None, query=None):
        method = "POST" if body is not None else "GET"
        return self.request("/call/" + endpoint, body, method, query)

    # ---------- account ----------

    def verify(self):
        me, _ = self.request("/auth/me", timeout=20)
        uid = me.get("org_id") if isinstance(me, dict) else None
        if not uid or (self.account and "treg-" + str(uid) != self.account):
            raise Problem("treg account verification failed. Reconnect to continue.", 401)
        self.account = "treg-" + str(uid)
        self.team = str(me.get("org") or "")
        return f"treg · {self.team}" if self.team else "treg"

    def pricing(self):
        try:
            rates = {}
            for key, endpoint in PRICED.items():
                info, _ = self.request("/catalog/endpoints/" + endpoint, timeout=15)
                cost = info["endpoint"]["cost"]
                # Some providers price in their own credits; `usd` is the dollar price.
                if "usd" in cost:
                    value = float(cost["usd"])
                elif cost.get("currency") == "USD":
                    value = float(cost["value"])
                else:
                    raise ValueError
                if not math.isfinite(value) or value < 0:
                    raise ValueError
                rates[key] = value
            return rates, True
        except (Problem, KeyError, ValueError, TypeError):
            return FALLBACK.copy(), False

    # ---------- one reel's video, on request ----------

    def video(self, code: str) -> tuple[bytes, float]:
        """Ask treg for a fresh link, then fetch the MP4 from Instagram's CDN.

        The file goes straight to the browser tab and is never written to disk.
        The treg token is never sent to the CDN.
        """
        if not re.fullmatch(r"[A-Za-z0-9_-]{3,64}", code or ""):
            raise Problem("Choose a reel from this workspace.")
        url = f"https://www.instagram.com/reel/{code}/"
        link, spent = "", 0.0
        for endpoint, body, query in ((VIDEO, {"url": url}, None), (POST, None, {"url": url})):
            try:
                payload, cost = self.call(endpoint, body, query)
            except Problem as e:
                if e.status in (400, 401, 402, 403):
                    raise
                continue
            spent += cost
            link = video_link(payload)
            if link:
                break
        if not link:
            raise Problem("Instagram returned no video for this reel.", 404)
        req = urllib.request.Request(link, headers={"User-Agent": "HookLab/1.0"})
        try:
            with self._http.open(req, timeout=60) as res:
                body = res.read(MAX_VIDEO + 1)
        except (urllib.error.HTTPError, socket.timeout, OSError, ssl.SSLError, ValueError):
            raise Problem("The video link expired or Instagram refused it. Try again.", 502) from None
        if len(body) > MAX_VIDEO:
            raise Problem("This video is too large to load here.", 413)
        return body, spent

    # ---------- local run records ----------

    def folder(self) -> Path:
        if not self.account:
            raise Problem("Connect to treg first.", 401)
        slug = sha256(("hooklab:" + self.account).encode()).hexdigest()[:24]
        root = Path(self._directory) if self._directory else Path.home() / ".hooklab"
        path = root / "treg-runs" / slug
        path.mkdir(mode=0o700, parents=True, exist_ok=True)
        return path

    def _save(self, record: dict):
        path = self.folder() / (record["id"] + ".json")
        tmp = path.with_suffix(".tmp")
        tmp.write_text(json.dumps(record))
        if os.name == "posix":
            tmp.chmod(0o600)
        tmp.replace(path)

    def _load(self, run_id: str) -> dict:
        try:
            return json.loads((self.folder() / (clean_id(run_id) + ".json")).read_text())
        except (OSError, ValueError):
            raise Problem("This run is not on this computer.", 404) from None

    _live: set[str] = set()

    def start(self, body, cap):
        if not self.account:
            raise Problem("Connect to treg first.", 401)
        run_id = secrets.token_hex(8)
        record = {
            "id": run_id,
            "status": "RUNNING",
            "account": self.account,
            "startedAt": now(),
            "finishedAt": None,
            "usageTotalUsd": 0.0,
            "settings": body,
            "cap": cap,
            "notes": [],
            "items": [],
        }
        self._save(record)
        Treg._live.add(run_id)
        threading.Thread(target=self._work, args=(record,), daemon=True).start()
        return run_id

    def recent(self):
        rows = []
        for path in sorted(self.folder().glob("*.json"), key=os.path.getmtime, reverse=True)[:20]:
            try:
                r = self.run(path.stem)
            except Problem:
                continue
            rows.append({"id": r["id"], "status": r["status"], "at": r.get("startedAt", "")})
        return rows

    def run(self, run_id: str):
        # Read liveness before the file: a worker saves its final record and only
        # then leaves the live set, so a run absent here has nothing left to write.
        live = run_id in Treg._live
        r = self._load(run_id)
        if r.get("account") != self.account:
            raise Problem("Use a run made with the connected treg team.", 403)
        if r["status"] == "RUNNING" and not live:
            # The app stopped while this run was working: keep what it collected.
            r["status"] = "SUCCEEDED" if r["items"] else "ABORTED"
            r["finishedAt"] = r.get("finishedAt") or now()
            r["notes"].append("Hook Lab stopped before the run finished.")
            self._save(r)
        return r

    def items(self, run):
        if run["status"] != "SUCCEEDED":
            raise Problem("Wait for the run to finish before reading its reels.")
        return run["items"][:MAX_ROWS]

    # ---------- the scrape ----------

    def _work(self, record):
        spent = 0.0
        cap = float(record["cap"])
        body = record["settings"]
        rates, _ = self.pricing()
        lock = threading.Lock()

        def charge(cost):
            nonlocal spent
            with lock:
                spent += cost
                record["usageTotalUsd"] = round(spent, 6)

        def room(price):
            with lock:
                return spent + price <= cap

        def attempt(endpoint, body=None, query=None):
            """One retry after a busy or failing provider; never after a 4xx."""
            for wait in (0, 3):
                time.sleep(wait)
                try:
                    payload, cost = self.call(endpoint, body, query)
                    charge(cost)
                    return payload
                except Problem as e:
                    if e.status not in (429, 502, 503) or wait:
                        raise
            return None

        rows: list[dict] = []
        try:
            for target in body["username"]:
                if target.startswith("https://"):
                    if not room(rates["reel"]):
                        record["notes"].append("Stopped at the run cap.")
                        break
                    try:
                        row = post_row(attempt(POST, query={"url": target}) or {})
                    except Problem as e:
                        rows.append({"inputUrl": target, "error": str(e)})
                        continue
                    if row:
                        rows.append(row)
                    else:
                        rows.append({"inputUrl": target, "error": "No public reel here."})
                    continue
                found, cursor = [], None
                for _ in range(math.ceil(body["resultsLimit"] / PAGE_SIZE) + 2):
                    if not room(rates["page"]):
                        record["notes"].append("Stopped at the run cap.")
                        break
                    request = {"handle": target}
                    if cursor:
                        request["cursor"] = cursor
                    try:
                        page = attempt(REELS, request) or {}
                    except Problem as e:
                        record["notes"].append(f"@{target}: {e}")
                        break
                    data = (page.get("output") or {}).get("data") or {}
                    batch = [
                        row
                        for row in (
                            reel_row(r) for r in data.get("reels") or [] if isinstance(r, dict)
                        )
                        if row
                    ]
                    if cursor is None:
                        mark_pinned(batch)
                    found.extend(
                        row
                        for row in batch
                        if not (body["skipPinnedPosts"] and row["isPinned"])
                    )
                    cursor = data.get("nextCursor")
                    if len(found) >= body["resultsLimit"] or not cursor:
                        break
                if not found:
                    record["notes"].append(f"@{target}: no public reels found.")
                rows.extend(found[: body["resultsLimit"]])
                record["items"] = rows
                self._save(record)

            if body["includeTranscript"]:

                def transcribe(row):
                    if row.get("error") or not room(rates["transcript"]):
                        return
                    for endpoint, kind in ((TRANSCRIPT, "body"), (TRANSCRIPT_BACKUP, "query")):
                        try:
                            payload = (
                                attempt(endpoint, {"url": row["url"]})
                                if kind == "body"
                                else attempt(endpoint, query={"url": row["url"]})
                            )
                        except Problem as e:
                            if e.status in (429, 502, 503):
                                continue
                            return
                        text = first_text(payload or {})
                        if text:
                            row["transcript"] = text
                            return
                        # An empty answer from the first provider: ask the backup.

                with ThreadPoolExecutor(max_workers=6) as pool:
                    list(pool.map(transcribe, rows))
                if any(not r.get("error") and "transcript" not in r for r in rows):
                    record["notes"].append(
                        "Some reels have no transcript: no speech, the run cap, or a provider miss."
                    )
            record["items"] = rows
            ok = any(not r.get("error") for r in rows)
            record["status"] = "SUCCEEDED" if ok else "FAILED"
        except Exception:  # noqa: BLE001 - A crash must still close the run record.
            record["status"] = "FAILED"
            record["notes"].append("The run stopped on an unexpected error.")
        finally:
            record["finishedAt"] = now()
            record["usageTotalUsd"] = round(spent, 6)
            self._save(record)
            Treg._live.discard(record["id"])
