import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  PenLine,
  Download,
  Clapperboard,
  Mic2,
  Pause,
  Play,
  FileVideo,
} from "lucide-react";
import {
  call,
  loadVideo,
  ratio,
  errorMessage,
  compact,
  fmt,
  day,
  time,
  reelUrl,
  runUrl,
  download,
  type Context,
  type Breakdown,
} from "./model";
import { Contrast } from "./compare";
import { inspect } from "./video";
import { Badge, Busy, Alert, Ext, ReelSelect } from "./pieces";

const labels: Record<string, string> = {
  visual: "First visual",
  promise: "Promise",
  turn: "Curiosity or turn",
  proof: "Payoff on screen",
  action: "Next action",
};
const hints: Record<string, string> = {
  visual: "What is visible before anyone speaks?",
  promise: "What does the viewer expect to get?",
  turn: "What do they still need to find out?",
  proof: "Which shot resolves the promise?",
  action: "What does the ending ask the viewer to do?",
};

function Player({ p, ctx }: { p: Breakdown; ctx: Context }) {
  const ref = useRef<HTMLVideoElement>(null),
    wrap = useRef<HTMLDivElement>(null);
  const [file, setFile] = useState(""),
    [progress, setProgress] = useState(0),
    [analysis, setAnalysis] = useState<Awaited<
      ReturnType<typeof inspect>
    > | null>(null);
  const [now, tick] = useState(0),
    [playing, play] = useState(false),
    [error, setError] = useState("");
  const [loaded, setLoaded] = useState(0);
  const [fetching, setFetching] = useState(false),
    [source, setSource] = useState<"" | "treg" | "file">("");
  const length =
    loaded || p.duration || Math.max(5, p.transcript.split(/\s+/).length / 3);
  const active = Math.max(
    0,
    p.beats.findIndex((b) => b.end > now / length),
  );
  const beat = p.beats[active];
  const edges = analysis?.frames.filter((f) => f.edge);
  const timeline = analysis?.frames.filter((f) => f.src);
  useEffect(() => {
    if (!file) return;
    const abort = new AbortController();
    inspect(file, abort.signal, setProgress)
      .then((result) => {
        if (!abort.signal.aborted) setAnalysis(result);
      })
      .catch((e) => {
        if (!abort.signal.aborted) setError(errorMessage(e));
      });
    return () => {
      abort.abort();
      URL.revokeObjectURL(file);
    };
  }, [file]);
  useEffect(() => {
    if (file || !playing) return;
    const start = performance.now() / 1000 - now;
    const timer = window.setInterval(() => {
      const t = performance.now() / 1000 - start;
      if (t >= length) {
        play(false);
        tick(0);
      } else tick(t);
    }, 80);
    return () => clearInterval(timer);
  }, [file, playing, length]);
  useEffect(() => {
    if (!playing || !wrap.current) return;
    const line = wrap.current.querySelector<HTMLElement>(".active");
    if (line)
      wrap.current.scrollTo({
        top: line.offsetTop - wrap.current.clientHeight * 0.25,
        behavior: "smooth",
      });
  }, [active, playing]);
  function seek(t: number) {
    if (ref.current) ref.current.currentTime = t;
    if (!file) play(false);
    tick(t);
  }
  function toggle() {
    if (!file) return play(!playing);
    const v = ref.current;
    if (!v) return;
    if (v.paused)
      v.play().catch(() =>
        setError("Unable to play this format. Try an H.264 MP4."),
      );
    else v.pause();
  }
  function attach(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    play(false);
    tick(0);
    setAnalysis(null);
    setProgress(0);
    setError("");
    setLoaded(0);
    setSource("file");
    setFile(URL.createObjectURL(f));
    e.target.value = "";
  }
  async function fetchVideo() {
    if (fetching) return;
    setFetching(true);
    setError("");
    try {
      const { url } = await loadVideo(p.id);
      play(false);
      tick(0);
      setAnalysis(null);
      setProgress(0);
      setLoaded(0);
      setSource("treg");
      setFile(url);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setFetching(false);
    }
  }
  return (
    <>
      <div className="screenGrid">
        <div className="stageArea">
          <div className="stage">
            {file ? (
              <video
                className="localVideo"
                playsInline
                controls
                preload="auto"
                ref={ref}
                src={file}
                onLoadedMetadata={(e) => setLoaded(e.currentTarget.duration)}
                onTimeUpdate={(e) => tick(e.currentTarget.currentTime)}
                onPlay={() => play(true)}
                onPause={() => play(false)}
                onEnded={() => tick(0)}
              />
            ) : (
              <div className="wordsStage">
                <div className="bar">
                  <span className="micro">@{p.creator}</span>
                  <span className="micro">{time(now)}</span>
                </div>
                <div>
                  <div className="eyebrow green">
                    {beat?.tag ||
                      (p.source === "caption"
                        ? "Caption only"
                        : "No transcript")}
                  </div>
                  <div className="bigline">
                    {beat?.text ||
                      p.hook ||
                      "Open the source reel or request its transcript."}
                  </div>
                </div>
                <div className="bar">
                  <span className="micro">
                    {beat ? "Transcript timing · Est." : "Source text"}
                  </span>
                  <Clapperboard size={18} />
                </div>
              </div>
            )}
          </div>
          {(file || beat) && (
            <div className="row transport">
              <button
                className="icon"
                aria-label={playing ? "Pause" : "Play"}
                onClick={toggle}
              >
                {playing ? <Pause size={16} /> : <Play size={16} />}
              </button>
              <input
                aria-label="Seek"
                type="range"
                min={0}
                step=".05"
                value={now}
                max={length}
                onChange={(e) => seek(+e.target.value)}
              />
              <span className="micro">{time(length)}</span>
            </div>
          )}
          {!file && (
            <button
              className="fileBtn"
              onClick={fetchVideo}
              disabled={fetching}
            >
              {fetching ? (
                <Busy>Loading video</Busy>
              ) : (
                <>
                  <Download size={16} />
                  Load video · about $0.002
                </>
              )}
            </button>
          )}
          {!file && error && <Alert>{error}</Alert>}
          <label className="fileBtn">
            <FileVideo size={16} />
            {file ? "Replace footage" : "Match my video"}
            <input type="file" accept="video/*" onChange={attach} />
          </label>
          <p className="small">
            {file
              ? source === "treg"
                ? "Loaded through treg. The video stays in this tab and is not saved."
                : "File stays in this tab. Reattach after leaving."
              : "Load the reel through treg, or select your own copy, for frame analysis."}
          </p>
        </div>
        <div className="stack">
          <div className="bar">
            <h3>Story beats</h3>
            <span className="micro">
              {p.pace ? `~${p.pace} WPM` : "Untimed"}
            </span>
          </div>
          {p.beats.length ? (
            <>
              <div className="beatBar">
                {p.beats.map((b, i) => (
                  <button
                    key={i}
                    style={{ flex: b.end - b.start }}
                    className={i === active ? "on" : ""}
                    title={b.tag}
                    onClick={() => seek(b.start * length)}
                    aria-label={"Jump to beat " + (i + 1)}
                  />
                ))}
              </div>
              <div className="beats" ref={wrap}>
                {p.beats.map((b, i) => (
                  <button
                    key={i}
                    className={"beat " + (i === active ? "active" : "")}
                    onClick={() => seek(b.start * length + 0.005)}
                  >
                    <div className="bar">
                      <small>{b.tag}</small>
                      <span className="micro">~{time(b.start * length)}</span>
                    </div>
                    <span>{b.text}</span>
                  </button>
                ))}
              </div>
              <p className="small">
                The transcript is plain text. The timestamps follow word count, and
                the labels come from wording cues. Check both against the
                original.
              </p>
            </>
          ) : (
            <>
              <p>
                There’s no spoken transcript in this run. A caption can differ
                from what someone says in the opening.
              </p>
              <button onClick={() => ctx.add(reelUrl(p.id))}>
                <Mic2 size={16} />
                Review transcript cost
              </button>
            </>
          )}
          {p.caption && (
            <details>
              <summary>Post caption</summary>
              <p>{p.caption}</p>
            </details>
          )}
        </div>
      </div>
      {file && (
        <div className="stack compact insetTop">
          <div className="bar">
            <h3>Visual changes</h3>
            <span className="micro">
              {analysis
                ? `${edges?.length} candidates`
                : error
                  ? "Stopped"
                  : progress + "%"}
            </span>
          </div>
          {error ? (
            <Alert>{error}</Alert>
          ) : analysis ? (
            <>
              <div className="scanline">
                {analysis.frames.map((f, i) => (
                  <button
                    key={i}
                    style={{
                      height: Math.max(6, Math.min(100, f.change * 260)) + "%",
                    }}
                    className={f.edge ? "edge" : ""}
                    title={f.at.toFixed(2) + "s"}
                    aria-label={`Seek to ${f.at.toFixed(1)} seconds`}
                    onClick={() => seek(f.at)}
                  />
                ))}
              </div>
              <div className="filmstrip">
                {timeline?.map((f) => (
                  <button key={f.at} onClick={() => seek(f.at)}>
                    <img src={f.src} alt={"Frame at " + time(f.at)} />
                    <small>{f.at.toFixed(1)}s</small>
                  </button>
                ))}
              </div>
              <p className="small">
                {edges?.length
                  ? `First large change at ${edges[0].at.toFixed(2)}s. `
                  : "No large change found. "}
                Sampled every {analysis.stride.toFixed(2)}s. Motion and flashes
                can look like cuts.
              </p>
              {p.duration && Math.abs(analysis.duration - p.duration) > 2 && (
                <Alert>
                  Length differs from the reel record by over two seconds.
                  Check that this is the right cut.
                </Alert>
              )}
            </>
          ) : (
            <Busy>Reading frames on your device</Busy>
          )}
        </div>
      )}
    </>
  );
}

export function Study({ ctx }: { ctx: Context }) {
  const { current, data, navigate, notify } = ctx;
  const [p, set] = useState<Breakdown | null>(null),
    [err, setErr] = useState(""),
    [notes, setNotes] = useState<Record<string, string>>({}),
    [dirty, edit] = useState(false);
  useEffect(() => {
    let alive = true;
    call<Breakdown>("study", { post: current.id })
      .then((d) => {
        if (alive) {
          set(d);
          setNotes(d.notes);
          edit(false);
        }
      })
      .catch((e) => {
        if (alive) setErr(errorMessage(e));
      });
    return () => {
      alive = false;
    };
  }, [current.id, current.captured]);
  useEffect(() => {
    if (!dirty || !p) return;
    let active = true;
    const id = window.setTimeout(() => {
      call("notes", { post: p.id, ...notes })
        .then(() => {
          if (active) edit(false);
        })
        .catch((e) => notify(errorMessage(e)));
    }, 400);
    return () => {
      active = false;
      clearTimeout(id);
    };
  }, [notes, dirty, p?.id]);
  const latest = useRef({ dirty, notes });
  latest.current = { dirty, notes };
  useEffect(
    () => () => {
      if (latest.current.dirty)
        call("notes", { post: current.id, ...latest.current.notes }).catch(
          (e) => notify(errorMessage(e)),
        );
    },
    [current.id],
  );
  if (err) return <Alert>{err}</Alert>;
  if (!p) return <Busy>Reading this reel</Busy>;
  function exportStudy(p: Breakdown) {
    download(
      `reel-${p.id}.md`,
      [
        `# Reel study · @${p.creator}`,
        reelUrl(p.id),
        p.source + " · " + p.hook,
        `${fmt(p.views)} latest views · ${ratio(p.ratio)} · ${p.reason}`,
        "## Structure to try",
        ...Object.keys(labels).map(
          (k) => `**${labels[k]}**\n\n${notes[k] || "Review footage"}`,
        ),
        "## Transcript cues (estimated)",
        ...p.beats.map(
          (b) =>
            `${p.duration ? "~" + time(b.start * p.duration) : ""} · ${b.tag}\n\n${b.text}`,
        ),
        "## Reference cohort",
        ...p.peers.map(
          (q) => `- ${q.views} views · ${q.at} · ${reelUrl(q.id)}`,
        ),
      ].join("\n\n"),
    );
  }
  return (
    <>
      <div className="bar heading">
        <div>
          <button className="plain" onClick={() => navigate("Research")}>
            <ArrowLeft size={15} />
            Library
          </button>
          <h1>Reel breakdown</h1>
        </div>
        <div className="row wrap">
          <button onClick={() => exportStudy(p)}>
            <Download size={16} />
            Study
          </button>
          <button className="primary" onClick={() => navigate("Write", p.id)}>
            <PenLine size={16} />
            Write from this
          </button>
        </div>
      </div>
      <div className="library">
        <div className="stack">
          <div className="panel pad stack">
            <div className="bar">
              <div className="inline">
                <b>@{p.creator}</b>{" "}
                <span className="small">{day(p.posted)}</span>
              </div>
              <Ext href={reelUrl(p.id)}>Source reel</Ext>
            </div>
            <ReelSelect
              posts={data.posts}
              value={p.id}
              onChange={(id) => navigate("Breakdown", id)}
            />
            <Player p={p} ctx={ctx} />
          </div>
          <Contrast ctx={ctx} p={p} />
        </div>
        <aside className="stack">
          <div className="panel pad stack compact">
            <div className="bar">
              <h3>Why this multiple?</h3>
              <Badge p={p} />
            </div>
            <div className="stats mini">
              {(
                [
                  ["Views", p.views],
                  ["Likes", p.likes],
                  ["Comments", p.comments],
                  ["Shares", p.shares],
                ] as const
              ).map(([k, v]) => (
                <div key={k}>
                  <small>{k}</small>
                  <b>{compact(v)}</b>
                </div>
              ))}
            </div>
            <small>
              Latest counts · {day(p.captured)} · — means unavailable
            </small>
            {p.observed ? (
              <>
                <h3>
                  {fmt(p.observed.views)} ÷ {fmt(p.median)} = {ratio(p.ratio)}
                </h3>
                <p className="small">
                  {p.reason} · Median of {p.peers.length} earlier reels by @
                  {p.creator}.{" "}
                  {p.mode === "fixed"
                    ? "Measured in the same age window and duration group."
                    : "For context only. Age or runtime can affect the result."}
                </p>
                <details>
                  <summary>Inspect the {p.peers.length} comparisons</summary>
                  {p.peers.map((q) => (
                    <button
                      key={q.id}
                      className="listButton"
                      onClick={() => navigate("Breakdown", q.id)}
                    >
                      <span>{q.id}</span>
                      <span>{fmt(q.views)} views</span>
                    </button>
                  ))}
                </details>
              </>
            ) : (
              <p className="small">
                {p.reason}. At least three earlier eligible posts are needed in
                a matching time window.
              </p>
            )}
            <details>
              <summary>
                {p.series.length}{" "}
                {p.series.length === 1 ? "reading" : "readings"}
              </summary>
              {p.series.map((r) => (
                <div key={r.run} className="bar inset">
                  <Ext href={runUrl(r.run)}>{day(r.captured)}</Ext>
                  <small>{fmt(r.views)} views</small>
                </div>
              ))}
            </details>
          </div>
          <div className="panel pad stack compact">
            <div className="bar">
              <h3>Structure to borrow</h3>
              <small>{dirty ? "Saving…" : "Local notes"}</small>
            </div>
            {Object.keys(labels).map((k) => (
              <label key={k}>
                {labels[k]}
                <textarea
                  value={notes[k] || ""}
                  placeholder={hints[k]}
                  maxLength={600}
                  rows={2}
                  onChange={(e) => {
                    setNotes({ ...notes, [k]: e.target.value });
                    edit(true);
                  }}
                />
              </label>
            ))}
          </div>
        </aside>
      </div>
    </>
  );
}
