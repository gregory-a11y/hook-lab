import { useState, useEffect, useRef } from "react";
import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronRight,
  Download,
  History,
  PenLine,
  RotateCcw,
  Sparkles,
  TriangleAlert,
  FileCheck2,
  Lock,
} from "lucide-react";
import {
  call,
  download,
  errorMessage,
  ratio,
  reelUrl,
  repository,
  type Context,
  type Draft,
  type Candidate,
  type Brief,
  type Report,
} from "./model";
import { Alert, Badge, Busy, Dialog, Ext, ReelSelect } from "./pieces";

export function saveBrief(d: Draft) {
  const b = d.brief;
  const sections = [
    "# Shoot brief",
    d.line,
    "## First frame",
    b.frame,
    "## Viewer",
    b.viewer,
    "## Outcome",
    b.payoff,
    "## Proof to show",
    b.proof,
    "## Closing action",
    b.cta || "End on the result.",
    "## Editorial decision",
    d.why || "Custom opening.",
    d.report.test
      ? "Untested opening. Compare it with another cut."
      : "Based on a comparable opening. Performance is uncertain.",
    "## Accuracy review",
    "Reviewed by the creator. Mechanical checks do not certify facts.",
    ...d.report.checks.map(
      (c) =>
        "- " +
        c.label +
        " · " +
        (c.state === "review" ? "reviewed by creator" : c.state),
    ),
    "## Reference",
    ...(d.evidence
      ? [
          reelUrl(d.report.reference),
          "@" + d.evidence.creator + " · " + d.evidence.source,
          d.evidence.hook,
          ratio(d.evidence.ratio) + " · " + d.evidence.reason,
          "Checked " + d.evidence.captured,
        ]
      : ["No specific source selected."]),
    "## Earlier versions",
    ...d.history.map((l) => "- " + l),
    "Brief ID " + d.id,
  ];
  download("hook-" + d.id.slice(0, 8) + ".md", sections.join("\n\n"));
}

const blank: Brief = {
  reference: "",
  idea: "",
  viewer: "",
  payoff: "",
  proof: "",
  frame: "",
  cta: "",
};
const fields: [keyof Brief, string, string, number][] = [
  ["idea", "Topic", "e.g. Finding why sales calls stall", 240],
  [
    "payoff",
    "Outcome · write one spoken sentence",
    "e.g. I found the sentence that stopped the sale.",
    240,
  ],
  ["viewer", "Who is watching?", "e.g. Freelance designers", 100],
  [
    "proof",
    "Evidence you can show",
    "A recording, dashboard reading or verified source. Include exact figures and units.",
    600,
  ],
  [
    "frame",
    "First frame",
    "What will be visible before the second sentence?",
    270,
  ],
  ["cta", "Closing action · optional", "What should they do next?", 220],
];
export function Writer({
  ctx,
  request,
}: {
  ctx: Context;
  request: { id: string; key: number };
}) {
  const { data, reload, session, notify, navigate } = ctx;
  const [b, setBrief] = useState<Brief>({ ...blank, reference: request.id });
  const [options, setOptions] = useState<Candidate[]>([]),
    [selected, select] = useState(-1);
  const [line, change] = useState(""),
    [accepted, accept] = useState<number[]>([]),
    [report, review] = useState<Report | null>(null);
  const [earlier, log] = useState<string[]>([]),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(""),
    [confirm, ask] = useState(false),
    [saved, setSaved] = useState<Draft | null>(null);
  const [manual, showManual] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const voiceKey = JSON.stringify(data.voice);
  const match = data.posts.find((p) => p.id === b.reference);
  const active = options[selected];
  const required = report?.checks.filter((c) => c.state === "review") || [];
  const pending = required.filter((c) => !accepted.includes(c.id));
  const canSave = !!(
    report &&
    !report.blocked &&
    pending.length === 0 &&
    b.viewer.trim() &&
    b.proof.trim() &&
    b.frame.trim() &&
    !busy
  );
  function invalidate() {
    accept([]);
    setSaved(null);
    review(null);
    setError("");
  }
  function update(key: keyof Brief, value: string) {
    invalidate();
    setBrief((old) => ({ ...old, [key]: value }));
  }
  useEffect(() => {
    if (request.id) update("reference", request.id);
  }, [request.key]);
  useEffect(() => {
    let valid = true;
    if (!line.trim() || !b.idea.trim() || !b.payoff.trim()) {
      review(null);
      return;
    }
    const id = window.setTimeout(() => {
      call<Report>("review", { brief: b, line })
        .then((r) => {
          if (valid) review(r);
        })
        .catch((e) => {
          if (valid) setError(errorMessage(e));
        });
    }, 300);
    return () => {
      clearTimeout(id);
      valid = false;
    };
  }, [line, b, voiceKey, data.posts.length]);
  useEffect(() => {
    accept([]);
    setSaved(null);
  }, [voiceKey, request.key]);
  function choose(d: Candidate, i: number) {
    invalidate();
    log(d.history);
    change(d.line);
    select(i);
    showManual(true);
    if (d.frame) setBrief((v) => ({ ...v, frame: d.frame! }));
  }
  async function generate(ai = false) {
    ask(false);
    setError("");
    setBusy(ai ? "ai" : "local");
    try {
      const next = await call<Candidate[]>(ai ? "ai" : "generate", {
        brief: b,
        confirmed: ai,
      });
      setOptions(next);
      choose(next[0], 0);
      if (innerWidth < 820)
        setTimeout(() => panel.current?.scrollIntoView({ block: "start" }), 80);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy("");
    }
  }
  async function save() {
    if (!canSave) return;
    setBusy("save");
    try {
      const draft = await call<Draft>("save", {
        brief: b,
        line,
        history: [
          ...earlier,
          ...(active && line !== active.line ? [active.line] : []),
        ],
        why: active?.why,
        accepted,
      });
      setSaved(draft);
      await reload();
      notify("Brief saved to Results");
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy("");
    }
  }
  const ref = data.posts.find((p) => p.id === report?.reference);
  const closest = data.posts.find((p) => p.id === report?.closest);
  return (
    <>
      <div className="bar heading">
        <div>
          <div className="eyebrow">Writing studio</div>
          <h1>Shape the opening</h1>
        </div>
        <button onClick={() => navigate("Results")}>
          Saved briefs <ArrowRight size={15} />
        </button>
      </div>
      <div className="writer">
        <div className="panel pad stack">
          <div className="bar">
            <h3>01 &nbsp; Brief</h3>
            <button className="plain" onClick={() => navigate("Voice")}>
              {data.voice.lines?.length
                ? data.voice.lines.length + " voice examples"
                : "Set your voice"}{" "}
              <ChevronRight size={15} />
            </button>
          </div>
          <label>
            Reference reel
            <ReelSelect
              posts={data.posts}
              onChange={(s) => update("reference", s)}
              value={b.reference}
              placeholder="Find a relevant opening"
              label="Reference reel"
            />
          </label>
          {match && (
            <div className="reference">
              <div className="bar">
                <small>
                  @{match.creator} · {match.source}
                </small>
                <Badge p={match} />
              </div>
              <p>{match.hook || "No opening text for this reel."}</p>
              <button
                className="link"
                onClick={() => navigate("Breakdown", match.id)}
              >
                Read the breakdown <ArrowRight size={14} />
              </button>
            </div>
          )}
          {fields.map(([k, label, placeholder, maxLength]) => (
            <label key={k}>
              {label}
              {["payoff", "proof", "frame"].includes(k) ? (
                <textarea
                  maxLength={maxLength}
                  rows={2}
                  placeholder={placeholder}
                  value={b[k]}
                  onChange={(e) => update(k, e.target.value)}
                />
              ) : (
                <input
                  maxLength={maxLength}
                  placeholder={placeholder}
                  value={b[k]}
                  onChange={(e) => update(k, e.target.value)}
                />
              )}
            </label>
          ))}
          <div className="stack compact">
            <button
              className="primary large"
              disabled={!!busy || !b.idea.trim() || !b.payoff.trim()}
              onClick={() => generate()}
            >
              {busy === "local" ? (
                <Busy />
              ) : (
                <>
                  Draft three openings <ArrowRight size={17} />
                </>
              )}
            </button>
            <button
              onClick={() => {
                showManual(true);
                panel.current?.scrollIntoView({ behavior: "smooth" });
              }}
              disabled={!!busy}
            >
              <PenLine size={16} />
              Write my own
            </button>
            <small>
              Local drafts use your exact outcome and three writing patterns.
              Review and edit each one.
            </small>
            {session.hasClaude ? (
              <button
                onClick={() => ask(true)}
                disabled={!!busy || !b.idea.trim() || !b.payoff.trim()}
              >
                {busy === "ai" ? (
                  <Busy>Writing with Claude</Busy>
                ) : (
                  <>
                    <Sparkles size={16} />
                    Draft with Claude
                  </>
                )}
              </button>
            ) : (
              <Ext href={repository + "/blob/main/docs/CLAUDE.md"}>
                Optional Claude skill and API setup
              </Ext>
            )}
          </div>
          {error && <Alert>{error}</Alert>}
        </div>
        <div className="stack" ref={panel}>
          {options.length > 0 && (
            <div className="panel pad stack compact">
              <div className="bar">
                <h3>02 &nbsp; Choose an angle</h3>
                <small>{options.length} drafts</small>
              </div>
              {options.map((o, i) => (
                <button
                  key={i}
                  className={"choice " + (selected === i ? "selected" : "")}
                  onClick={() => choose(o, i)}
                >
                  <div className="bar">
                    <span className="eyebrow">{o.angle}</span>
                    {selected === i && <Check size={17} />}
                  </div>
                  <strong>{o.line}</strong>
                  <small>{o.why}</small>
                </button>
              ))}
            </div>
          )}
          {!manual ? (
            <div className="panel pad stack">
              <div className="eyebrow green">The 14-question review</div>
              <h2>Could you prove the first line on camera?</h2>
              <p>
                Start with a specific payoff. Hook Lab looks for unsupported
                figures, recycled wording, filler and unnecessary length. You
                decide whether it sounds like you.
              </p>
              {data.posts.find((p) => p.source === "spoken") && (
                <div className="reference">
                  <small>From your research</small>
                  <div className="quote">
                    “{data.posts.find((p) => p.source === "spoken")!.hook}”
                  </div>
                </div>
              )}
              <p className="small">
                Ask what the audience gets in the first few seconds. Borrow the
                structure and change the substance.
              </p>
            </div>
          ) : (
            <div className="panel pad stack">
              <div className="bar">
                <h3>Review the line</h3>
                <button
                  className="plain"
                  disabled={!line.trim()}
                  onClick={() => {
                    log((prev) => [...prev, line].slice(-12));
                    notify("Revision kept");
                  }}
                >
                  <History size={15} />
                  Keep revision
                </button>
              </div>
              <textarea
                value={line}
                className="draftLine"
                rows={3}
                aria-label="Opening line"
                placeholder="Type the words you will actually say"
                maxLength={320}
                onChange={(e) => {
                  invalidate();
                  change(e.target.value);
                }}
              />
              {earlier.length > 0 && (
                <details>
                  <summary>Earlier versions · {earlier.length}</summary>
                  {earlier.map((l, i) => (
                    <button
                      className="listButton"
                      key={i}
                      onClick={() => {
                        change(l);
                        invalidate();
                      }}
                    >
                      {l}
                      <RotateCcw size={16} />
                    </button>
                  ))}
                </details>
              )}
              {!b.idea.trim() || !b.payoff.trim() ? (
                <Alert tone="info">
                  Add the topic and outcome to begin the review.
                </Alert>
              ) : !report && line.trim() && !error ? (
                <Busy>Checking the line</Busy>
              ) : null}
              {report && (
                <>
                  <div className="bar wrap">
                    <span className="micro">
                      {report.words} words &nbsp; / &nbsp; ~{report.seconds}s
                      &nbsp; / &nbsp; {report.form}
                    </span>
                    <span
                      className={
                        "badge " +
                        (report.blocked
                          ? "amber"
                          : report.test
                            ? "neutral"
                            : "green")
                      }
                    >
                      {report.blocked
                        ? "Needs revision"
                        : report.test
                          ? "Test this angle"
                          : "Matched reference"}
                    </span>
                  </div>
                  {ref && (
                    <div className="reference">
                      <div className="bar">
                        <small>
                          Reference · @{ref.creator} · {ref.source}
                        </small>
                        <Badge p={ref} />
                      </div>
                      <p>{ref.hook || "No opening text available"}</p>
                      <div className="bar">
                        <small>{ref.reason}</small>
                        <Ext href={reelUrl(ref.id)}>Reel</Ext>
                      </div>
                    </div>
                  )}
                  {report.similarity >= 0.6 && closest && (
                    <Alert>
                      Similar language in{" "}
                      <Ext href={reelUrl(closest.id)}>another opening</Ext> “
                      {closest.hook}”
                    </Alert>
                  )}
                  <div className="bar">
                    <h3>Editorial review</h3>
                    <small>{pending.length} to review</small>
                  </div>
                  <div className="checks">
                    {report.checks.map((c) => (
                      <label key={c.id} className={"check " + c.state}>
                        {c.state === "review" ? (
                          <input
                            type="checkbox"
                            checked={accepted.includes(c.id)}
                            onChange={(e) =>
                              accept((old) =>
                                e.target.checked
                                  ? [...old, c.id]
                                  : old.filter((i) => i !== c.id),
                              )
                            }
                          />
                        ) : c.state === "pass" ? (
                          <Check className="green" size={17} />
                        ) : c.state === "test" ? (
                          <BookOpen size={16} />
                        ) : (
                          <TriangleAlert className="amber" size={17} />
                        )}
                        <span>
                          {c.id}. {c.label} <small>{c.note}</small>
                        </span>
                      </label>
                    ))}
                  </div>
                  {(!b.proof.trim() || !b.frame.trim() || !b.viewer.trim()) && (
                    <Alert tone="info">
                      Add the viewer, first frame and proof before saving.
                    </Alert>
                  )}
                  {error && <Alert>{error}</Alert>}
                  {saved ? (
                    <button
                      className="primary large"
                      onClick={() => saveBrief(saved)}
                    >
                      <Download size={17} />
                      Download shoot brief
                    </button>
                  ) : (
                    <button
                      disabled={!canSave}
                      className="primary large"
                      onClick={save}
                    >
                      {canSave ? <FileCheck2 size={17} /> : <Lock size={15} />}{" "}
                      Save shoot brief
                    </button>
                  )}
                  <small>
                    Check an item only after you review it. Saving records your
                    editorial decisions alongside the source.
                  </small>
                </>
              )}
            </div>
          )}
        </div>
      </div>
      {confirm && (
        <Dialog title="Draft with Claude?" close={() => ask(false)}>
          <p>
            Send this brief, the reference notes and structure, aggregate
            retention by opening type, up to five source openings and eight
            voice examples to Claude through Claude Code on this computer, on
            your Claude plan (or through the API if a key is set). Hook Lab may
            make up to three model calls, including two revision passes. This
            is separate from treg.
          </p>
          <div className="bar">
            <button onClick={() => ask(false)}>Cancel</button>
            <button className="primary" onClick={() => generate(true)}>
              Send and draft
            </button>
          </div>
        </Dialog>
      )}
    </>
  );
}
