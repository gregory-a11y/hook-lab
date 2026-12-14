import { useMemo, useState } from "react";
import {
  ArrowRight,
  Bookmark,
  ArrowUpRight,
  Search,
  RefreshCw,
  Shuffle,
  ArrowLeft,
  Mic2,
  AlignLeft,
} from "lucide-react";
import {
  call,
  counts,
  download,
  fmt,
  ratio,
  compact,
  errorMessage,
  type Context,
  type Reel,
  repository,
} from "./model";
import { Badge, Ext } from "./pieces";

import { pairFor } from "./pair";

function FaceOff({ posts, go }: { posts: Reel[]; go: Context["navigate"] }) {
  const [round, change] = useState({ seed: 0, previous: "" });
  const [decision, choose] = useState({ key: "", index: -1 });
  const { pair, id, more } = useMemo(
    () => pairFor(posts, round.seed, round.previous),
    [posts, round],
  );
  const key = pair.map((p) => p.id).join(":");
  const pick = decision.key === key ? decision.index : -1;
  function answer(index: number) {
    choose({ key, index });
  }
  if (pair.length < 2)
    return (
      <div className="panel pad stack">
        <div className="eyebrow green">Blind comparison</div>
        <h2>Compare spoken openings</h2>
        <p>
          Bring in two different transcribed reels with view counts from one
          creator. Pinned posts, ads and caption-only results stay out of this
          comparison.
        </p>
      </div>
    );
  const win =
    pair[0].views === pair[1].views!
      ? -1
      : pair[0].views! > pair[1].views!
        ? 0
        : 1;
  return (
    <div className="panel pad stack face">
      <div className="bar">
        <div className="eyebrow green">
          <span className="signal" />
          Blind comparison
        </div>
        {more && (
          <button
            className="plain"
            onClick={() => {
              change((r) => ({ seed: r.seed + 1, previous: id }));
              answer(-1);
            }}
          >
            <Shuffle size={15} />
            New pair
          </button>
        )}
      </div>
      <div>
        <h2>Which reel got more views?</h2>
        <p className="small">
          Two spoken openings from @{pair[0].creator}. Pick one to reveal the
          counts.
        </p>
      </div>
      <div className="split">
        {pair.map((r, i) => (
          <button
            key={r.id}
            onClick={() => answer(i)}
            disabled={pick >= 0}
            className={"versus " + (pick >= 0 && win === i ? "winner" : "")}
          >
            <div className="bar">
              <span className="letter">{"AB"[i]}</span>
              <span className="micro">
                {pick === i
                  ? "Your pick"
                  : r.duration
                    ? Math.round(r.duration) + "s"
                    : ""}
              </span>
            </div>
            <div className="line">“{r.hook}”</div>
            <div className="bar">
              <span className="small">
                {pick >= 0 ? fmt(r.views) + " views" : "Choose " + "AB"[i]}
              </span>
              {pick >= 0 ? <Badge p={r} /> : <ArrowRight size={16} />}
            </div>
          </button>
        ))}
      </div>
      {pick >= 0 && (
        <div className="stack compact">
          <p className="small">
            <b>{win < 0 ? "A tie." : "AB"[win] + " had more views."}</b> A was
            measured at {pair[0].window.toLowerCase()}, B at{" "}
            {pair[1].window.toLowerCase()}. Subject, timing and delivery may
            explain the gap. Test the opening separately.
          </p>
          <div className="row wrap">
            {pair.map((p, i) => (
              <button
                className="link"
                key={p.id}
                onClick={() => go("Breakdown", p.id)}
              >
                Study {"AB"[i]}
                <ArrowUpRight size={15} />
              </button>
            ))}
            <button className="plain" onClick={() => answer(-1)}>
              Hide counts
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function Research({ ctx }: { ctx: Context }) {
  const { data, add, reload, navigate, notify } = ctx;
  const [name, selectName] = useState(""),
    [sort, setSort] = useState("Breakout"),
    [search, update] = useState(""),
    [filter, choose] = useState("All reels");
  const [page, changePage] = useState(0),
    [group, groupBy] = useState<string[] | null>(null);
  const creators = counts(data);
  const list = useMemo(
    () => data.posts.filter((p) => !name || p.creator === name),
    [data, name],
  );
  const compare = list.filter((p) => p.ratio !== null);
  const spoken = list.filter((p) => p.source === "spoken").length;
  const best = compare.length
    ? Math.max(...compare.map((p) => p.ratio!))
    : null;
  const items = list.filter(
    (r) =>
      (!group || group.includes(r.id)) &&
      (!search ||
        [r.id, r.hook, r.creator, r.form]
          .join(" ")
          .toLowerCase()
          .includes(search.toLowerCase())) &&
      (filter === "All reels" ||
        (filter === "Spoken" && r.source === "spoken") ||
        (filter === "Saved" && data.favorites.includes(r.id)) ||
        (filter === "Fixed age" && r.mode === "fixed") ||
        (filter === "Needs speech" && r.source !== "spoken")),
  );
  if (sort === "Breakout")
    items.sort(
      (a, b) =>
        (b.ratio ?? -1) - (a.ratio ?? -1) || (b.views ?? -1) - (a.views ?? -1),
    );
  if (sort === "Views") items.sort((a, b) => (b.views ?? -1) - (a.views ?? -1));
  const max = Math.max(...items.map((p) => p.views ?? 0), 1);
  const findings = data.patterns.filter((r) => !name || r.creator === name);
  const paging = Math.min(page, Math.max(0, Math.ceil(items.length / 12) - 1));
  const eligible = list
    .filter(
      (p) => p.source !== "spoken" && !p.paid && !p.pinned && p.views !== null,
    )
    .sort((a, b) => b.views! - a.views!);
  const shortList = [
    ...new Set(
      [
        ...eligible.slice(0, 3),
        eligible[Math.floor(eligible.length / 2)],
        ...eligible.slice(-2),
      ].filter(Boolean),
    ),
  ];
  function reset() {
    groupBy(null);
    changePage(0);
  }
  async function star(id: string) {
    try {
      await call("favorite", { post: id });
      await reload();
    } catch (e) {
      notify(errorMessage(e));
    }
  }
  return (
    <>
      <div className="bar heading">
        <div>
          <div className="eyebrow">
            Research &nbsp;/&nbsp; {creators.length}{" "}
            {creators.length === 1 ? "creator" : "creators"}
          </div>
          <h1>Reel library</h1>
        </div>
        <div className="row wrap">
          <select
            aria-label="Creator"
            className="auto"
            value={name}
            onChange={(e) => {
              selectName(e.target.value);
              reset();
            }}
          >
            <option value="">All creators</option>
            {creators.map((s) => (
              <option value={s} key={s}>
                @{s}
              </option>
            ))}
          </select>
          <button
            title="Review cost for a fresh run"
            onClick={() => add(name || creators.slice(0, 20).join(", "))}
          >
            <RefreshCw size={16} />
            Refresh
          </button>
          <button
            onClick={async () => {
              try {
                download(
                  "creator-profile.json",
                  JSON.stringify(await call("profile"), null, 2),
                  "application/json",
                );
              } catch (e) {
                notify(errorMessage(e));
              }
            }}
          >
            Export profile
          </button>
        </div>
      </div>
      <div className="stats big panel">
        {[
          [fmt(list.length), "Reels tracked"],
          [fmt(spoken), "Spoken hooks"],
          [fmt(compare.length), "With a baseline"],
          [ratio(best), "Highest multiple"],
        ].map(([v, t], i) => (
          <div key={t}>
            <small>{t}</small>
            <b className={i === 3 ? "green" : ""}>{v}</b>
          </div>
        ))}
      </div>
      <div className="library">
        <div className="stack">
          <div className="panel libraryList">
            <div className="row controls">
              <div className="search">
                <Search size={16} />
                <input
                  type="search"
                  aria-label="Search library"
                  placeholder="Search hooks or creators"
                  value={search}
                  onChange={(e) => {
                    update(e.target.value);
                    changePage(0);
                  }}
                />
              </div>
              <select
                className="auto"
                aria-label="Filter"
                value={filter}
                onChange={(e) => {
                  choose(e.target.value);
                  changePage(0);
                }}
              >
                {[
                  "All reels",
                  "Spoken",
                  "Fixed age",
                  "Needs speech",
                  "Saved",
                ].map((f) => (
                  <option key={f}>{f}</option>
                ))}
              </select>
              <select
                className="auto"
                aria-label="Sort by"
                value={sort}
                onChange={(e) => {
                  setSort(e.target.value);
                  changePage(0);
                }}
              >
                {["Breakout", "Views", "Newest"].map((f) => (
                  <option key={f}>{f}</option>
                ))}
              </select>
            </div>
            {group && (
              <div className="bar inset">
                <small>Pattern cohort</small>
                <button className="plain" onClick={reset}>
                  Show all reels
                </button>
              </div>
            )}
            {items.length === 0 ? (
              <div className="pad">
                <p>No reels match. Try a different creator or filter.</p>
                <button
                  className="link"
                  onClick={() => {
                    update("");
                    choose("All reels");
                    reset();
                  }}
                >
                  Clear filters
                </button>
              </div>
            ) : (
              items.slice(paging * 12, (paging + 1) * 12).map((p) => (
                <div key={p.id} className="reelRow">
                  <button
                    className={
                      "icon star " +
                      (data.favorites.includes(p.id) ? "green" : "")
                    }
                    aria-label={"Bookmark " + p.id}
                    onClick={() => star(p.id)}
                  >
                    <Bookmark
                      size={16}
                      fill={
                        data.favorites.includes(p.id) ? "currentColor" : "none"
                      }
                    />
                  </button>
                  <button
                    className="reelBtn"
                    onClick={() => navigate("Breakdown", p.id)}
                  >
                    <div className="reelText">
                      <div className="meta">
                        <span>@{p.creator}</span>
                        <span className="inline">
                          {p.source === "spoken" ? (
                            <Mic2 size={12} />
                          ) : (
                            <AlignLeft size={12} />
                          )}
                          {p.source === "caption"
                            ? "Caption only"
                            : p.source === "missing"
                              ? "No speech"
                              : "Spoken"}
                        </span>
                        <span>
                          {p.duration !== null
                            ? Math.round(p.duration) + "s"
                            : ""}
                        </span>
                      </div>
                      <strong>{p.hook || "Inspect reel " + p.id}</strong>
                      <small>{p.reason}</small>
                    </div>
                    <div className="metric">
                      <Badge p={p} />
                      <small>{compact(p.views)} views</small>
                      <div className="meter">
                        <i
                          style={{ width: ((p.views ?? 0) * 100) / max + "%" }}
                        />
                      </div>
                    </div>
                  </button>
                </div>
              ))
            )}
            <div className="bar inset">
              <small>
                {items.length} reels &nbsp; · &nbsp; Page {paging + 1} /{" "}
                {Math.max(1, Math.ceil(items.length / 12))}
              </small>
              <div className="row">
                <button
                  className="icon"
                  aria-label="Previous page"
                  disabled={!paging}
                  onClick={() => changePage(paging - 1)}
                >
                  <ArrowLeft size={16} />
                </button>
                <button
                  className="icon"
                  aria-label="Next page"
                  disabled={(paging + 1) * 12 >= items.length}
                  onClick={() => changePage(paging + 1)}
                >
                  <ArrowRight size={16} />
                </button>
              </div>
            </div>
          </div>
          <p className="small">
            View counts use the latest reading. Multiples can use earlier,
            fixed-age readings. Open any reel to check the math.{" "}
            <Ext href={repository + "/blob/main/docs/METHOD.md"}>Method</Ext>
          </p>
        </div>
        <aside className="stack">
          <FaceOff posts={list} key={name} go={navigate} />
          {shortList.length > 0 && (
            <div className="panel pad stack compact">
              <h3 className="inline">
                <Mic2 size={18} />
                Fill the transcript gaps
              </h3>
              <p className="small">
                Review a separate run for up to six missing transcripts.
                This selection includes high, middle and low view counts.
              </p>
              <button
                onClick={() =>
                  add(
                    shortList
                      .map(
                        (p) => "https://www.instagram.com/reel/" + p.id + "/",
                      )
                      .join(", "),
                  )
                }
              >
                Review {shortList.length} reel URLs
                <ArrowRight size={16} />
              </button>
            </div>
          )}
          <div className="panel pad stack compact">
            <div className="eyebrow green">Patterns to test</div>
            {!findings.length ? (
              <p className="small">
                Waiting for three comparable spoken reels with the same opening
                type and three without it from the same creator. Caption text
                stays separate.
              </p>
            ) : (
              findings.slice(0, 4).map((f) => (
                <div className="pattern" key={f.creator + f.label + f.kind}>
                  <h3>{f.kind} openings</h3>
                  <small>
                    @{f.creator} · {f.label}
                  </small>
                  <p className="small">
                    Median {ratio(f.yes)} across {f.ids.length} reels vs.{" "}
                    {ratio(f.no)} across {f.against.length} others.
                  </p>
                  <button
                    className="link"
                    onClick={() => {
                      update("");
                      choose("All reels");
                      changePage(0);
                      groupBy([...f.ids, ...f.against]);
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }}
                  >
                    See comparison <ArrowRight size={15} />
                  </button>
                </div>
              ))
            )}
          </div>
        </aside>
      </div>
    </>
  );
}
