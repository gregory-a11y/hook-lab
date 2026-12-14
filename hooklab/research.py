"""Pure, inspectable measurements over reel observations (fetched through treg).

Every comparable post links back to its cohort. No invented day-seven values,
caption substitutions for spoken hooks, or guesses at retention.
"""

from __future__ import annotations

import math
import re
import statistics
from datetime import datetime, timezone

from .apify import Problem

MEDIAN = statistics.median
FIELDS = ("views", "likes", "comments", "shares")


def stamp(text):
    try:
        point = datetime.fromisoformat(str(text).replace("Z", "+00:00"))
        if point.tzinfo is None:
            return None
        return point.astimezone(timezone.utc)
    except (ValueError, OverflowError):
        return None


def canonical(t):
    return t.isoformat(timespec="milliseconds").replace("+00:00", "Z") if t else None


def number(*values):
    for v in values:
        if type(v) in (float, int) and 0 <= v <= 10**13 and math.isfinite(v):
            return v
    return None


def text(v, limit=14000):
    return re.sub(r"\s+", " ", v).strip()[:limit] if isinstance(v, str) else ""


def normalize(item, at):
    if not isinstance(item, dict) or item.get("error") or item.get("errorDescription"):
        return None
    code = item.get("shortCode") or item.get("shortcode") or item.get("code")
    if not code:
        match = re.search(
            r"/(?:reel|p)/([A-Za-z0-9_-]+)",
            str(item.get("url") or item.get("inputUrl")),
        )
        code = match[1] if match else None
    owner = item.get("owner") or {}
    name = item.get("ownerUsername") or (
        owner.get("username") if isinstance(owner, dict) else ""
    )
    if not isinstance(code, str) or not re.fullmatch(r"[A-Za-z0-9_-]{3,64}", code):
        return None
    if not name or not re.fullmatch(r"[A-Za-z0-9_.]{1,64}", str(name)):
        return None
    captured = stamp(at)
    if not captured:
        raise Problem("This run has no valid completion timestamp.")
    t = item.get("transcript")
    if isinstance(t, dict):
        t = t.get("text") or t.get("transcript") or t.get("segments")
    if isinstance(t, list):
        t = " ".join(
            text(seg.get("text") if isinstance(seg, dict) else seg) for seg in t[:2000]
        )
    return {
        "id": code,
        "creator": str(name).lower(),
        "posted": canonical(stamp(item.get("timestamp"))),
        "captured": canonical(captured),
        "duration": number(item.get("videoDuration")),
        "pinned": item.get("isPinned") is True,
        "paid": item.get("paidPartnership") is True,
        "caption": text(item.get("caption"), 3000),
        "transcript": text(t),
        "views": number(
            item.get("videoPlayCount"),
            item.get("playCount"),
            item.get("videoViewCount"),
        ),
        "likes": number(item.get("likesCount")),
        "comments": number(item.get("commentsCount")),
        "shares": number(
            item.get("sharesCount"), item.get("shareCount"), item.get("reshareCount")
        ),
    }


def spoken_words(line):
    return re.findall(r"[\w]+(?:['’]\w+)*", line.lower())


def opening(transcript, caption):
    for line, source in [(transcript, "spoken"), (caption, "caption")]:
        if len(spoken_words(line)) < 2:
            continue
        if source == "caption" and re.match(
            r"^(comment|follow|dm|save this|link in|tag a|subscribe)\b",
            line,
            re.IGNORECASE,
        ):
            continue
        sentence = re.split(r"(?<=[.?!])\s+", line, maxsplit=1)[0].strip()
        return " ".join(sentence.split()[:26]) + (
            "…" if len(sentence.split()) > 26 else ""
        ), source
    return "", "missing"


def form(line):
    if not line:
        return "Unknown"
    words = set(spoken_words(line))
    if "?" in line:
        return "Question"
    if words & {"stop", "mistake", "never", "wrong", "avoid", "don't", "don’t"}:
        return "Warning"
    if re.search(r"\d", line):
        return "Number"
    if words & {"you", "your", "you're", "you’re"}:
        return "Callout"
    if words & {"i", "i'm", "i’m", "i've", "my", "we"}:
        return "First person"
    return "Statement"


def age_bucket(age):
    if age is None or age < 0:
        return "Unknown age"
    if 18 <= age <= 30:
        return "24 hours"
    if 144 <= age <= 192:
        return "7 days"
    if age < 72:
        return "Early"
    if age < 144:
        return "3–5 days"
    if age < 24 * 31:
        return "8–30 days"
    if age < 24 * 91:
        return "31–90 days"
    return "91+ days"


def window(age):
    return age_bucket(age)


def length_group(seconds):
    if not seconds:
        return "Unknown"
    return "Short" if seconds < 30 else ("Medium" if seconds < 60 else "Long")


def combine(history):
    rows = sorted(history, key=lambda x: (x["captured"], x.get("run", "")))
    p = rows[-1].copy()
    for key in ["transcript", "caption", "posted", "duration"]:
        p[key] = next((r.get(key) for r in reversed(rows) if r.get(key)), p.get(key))
    p["paid"] = any(x["paid"] for x in rows)
    p["pinned"] = any(x["pinned"] for x in rows)
    p["hook"], p["source"] = opening(p["transcript"], p["caption"])
    p["form"] = form(p["hook"])
    p["format"] = length_group(p["duration"])
    published = stamp(p["posted"])
    series = []
    for r in rows:
        hours = (
            (stamp(r["captured"]) - published).total_seconds() / 3600
            if published
            else None
        )
        series.append(
            {
                **{k: r.get(k) for k in (*FIELDS, "captured", "run")},
                "hours": round(hours, 3) if hours is not None else None,
                "window": window(hours),
            }
        )
    p["series"] = series
    p["window"] = series[-1]["window"]
    p["ratio"] = p["median"] = None
    p["peers"] = []
    p["mode"] = "unrated"
    p["reason"] = (
        "Paid partnership"
        if p["paid"]
        else "Pinned"
        if p["pinned"]
        else "Unknown post date"
        if p["window"] == "Unknown age"
        else "No views reported"
        if p["views"] is None
        else "Under three days old"
        if p["window"] == "Early"
        else "Too few comparable posts"
    )
    return p


def valid(p):
    return not (p["paid"] or p["pinned"]) and bool(p["posted"])


def analyze(rows):
    histories = {}
    for r in rows:
        histories.setdefault(r["id"], []).append(r)
    posts = [combine(history) for history in histories.values()]
    posts.sort(key=lambda p: (p["posted"] or "", p["id"]), reverse=True)
    buckets = {}
    for p in posts:
        if not valid(p):
            continue
        # One observation per reel and window. Fixed-age readings never float
        # forward to the latest refresh. Snapshot bands can use newer readings.
        best = {}
        for s in p["series"]:
            k = s["window"]
            if s["views"] is None or k in ("Unknown age", "Early"):
                continue
            if k in ("7 days", "24 hours") and k in best:
                continue
            best[k] = s
        for k, val in best.items():
            buckets.setdefault((p["creator"], k), []).append((p, val))
    for p in posts:
        if not valid(p):
            continue
        for label in dict.fromkeys(["7 days", p["window"], "24 hours"]):
            group = buckets.get((p["creator"], label), [])
            own = next((s for post, s in group if post is p), None)
            if not own:
                continue
            peers = [
                (q, s)
                for q, s in group
                if q["posted"] < p["posted"]
                and (
                    label not in ("7 days", "24 hours")
                    or s["captured"] <= own["captured"]
                )
            ]
            matched = [
                (q, s)
                for q, s in peers
                if q["format"] == p["format"] and p["format"] != "Unknown"
            ]
            close = len(matched) >= 3
            entries = (matched if close else peers)[:20]
            if len(entries) < 3:
                continue
            med = MEDIAN([v["views"] for _, v in entries])
            if med <= 0:
                p["reason"] = "Zero median"
                continue
            p["ratio"] = round(own["views"] / med, 4)
            p["median"] = med
            p["observed"] = own
            p["peers"] = [
                {"id": q["id"], "views": s["views"], "at": s["captured"]}
                for q, s in entries
            ]
            p["mode"] = (
                "fixed" if label in ("24 hours", "7 days") and close else "context"
            )
            p["reason"] = label + (" · similar length" if close else " · mixed lengths")
            break
    return posts


def patterns(posts):
    """Require multiple spoken examples on both sides within a comparable group."""
    groups = {}
    for p in posts:
        if p["ratio"] is not None and p["source"] == "spoken":
            groups.setdefault((p["creator"], p["reason"], p["form"]), []).append(p)
    result = []
    for (owner, label, kind), group in groups.items():
        if len(group) < 3:
            continue
        rest = [
            q
            for (o, lab, k), vals in groups.items()
            if o == owner and lab == label and k != kind
            for q in vals
        ]
        if len(rest) < 3:
            continue
        result.append(
            {
                "creator": owner,
                "kind": kind,
                "label": label,
                "yes": MEDIAN([p["ratio"] for p in group]),
                "no": MEDIAN([p["ratio"] for p in rest]),
                "ids": [p["id"] for p in group],
                "against": [p["id"] for p in rest],
            }
        )
    return sorted(result, key=lambda x: x["yes"] - x["no"], reverse=True)


def beats(p):
    """Approximate transcript positions. Provider text is untimed."""
    transcript = p["transcript"]
    if not transcript:
        return []
    sentences = []
    for phrase in re.split(r"(?<=[?.!])\s+", transcript):
        w = phrase.split()
        sentences.extend(" ".join(w[i : i + 24]) for i in range(0, len(w), 24))
    words = len(transcript.split())
    shift = 0
    result = []
    for index, line in enumerate(sentences):
        tag = "Opening" if index == 0 else "Context"
        low = line.lower()
        if index:
            if re.search(
                r"\b(comment|follow|try it|link in|subscribe|dm me|grab the|save this)\b",
                low,
            ):
                tag = "Call to action"
            elif re.search(
                r"\b(but|until|except|however|why|turns out|instead)\b|\?", low
            ):
                tag = "Turn"
            elif re.search(
                r"\d|\b(result|found|now|finally|so|saved|replaced|because)\b", low
            ):
                tag = "Payoff"
            elif re.search(r"\b(first|next|then|click|open|paste|step)\b", low):
                tag = "Method"
        start = shift / max(1, words)
        shift += len(line.split())
        result.append(
            {"tag": tag, "text": line, "start": start, "end": shift / max(1, words)}
        )
    return result


def study(p):
    sections = beats(p)
    p["beats"] = sections
    p["pace"] = (
        round(60 * len(p["transcript"].split()) / p["duration"])
        if p["transcript"] and p.get("duration") and p["duration"] >= 1
        else None
    )
    return p
