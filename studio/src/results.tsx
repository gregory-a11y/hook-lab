import { useState } from "react";
import {
  Download,
  ArrowRight,
  Plus,
  Check,
  Mic,
  BookOpen,
  ArrowUpRight,
} from "lucide-react";
import {
  call,
  day,
  fmt,
  errorMessage,
  download,
  counts,
  type Context,
  type Voice as Profile,
  type Draft,
} from "./model";
import { Dialog, Alert, ReelSelect } from "./pieces";
import { saveBrief } from "./studio";

export function Voice({ ctx }: { ctx: Context }) {
  const { voice, posts } = ctx.data;
  const [lines, setLines] = useState(voice.lines?.join("\n") || ""),
    [avoid, setAvoid] = useState(voice.avoid || "");
  const [account, choose] = useState(""),
    [working, work] = useState(false),
    [error, setError] = useState("");
  async function save() {
    setError("");
    work(true);
    try {
      const saved = await call<Profile>("voice", { examples: lines, avoid });
      await ctx.reload();
      setLines(saved.lines?.join("\n") || "");
      ctx.notify("Voice profile updated");
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      work(false);
    }
  }
  const personal = posts.filter(
    (p) => p.creator === account && p.source === "spoken",
  );
  return (
    <>
      <div className="bar heading">
        <div>
          <div className="eyebrow">Personal writing preferences</div>
          <h1>Your voice</h1>
        </div>
        <button onClick={() => ctx.navigate("Write")}>
          Go to studio <ArrowRight size={16} />
        </button>
      </div>
      <div className="library">
        <div className="panel pad stack">
          <h2>Collect lines you would say</h2>
          <p>
            Use only your own words or material you can use. Keep one first line
            per row. Up to 60 lines with three or more words count.
          </p>
          <div className="row wrap">
            <select
              className="grow"
              aria-label="My creator account"
              value={account}
              onChange={(e) => choose(e.target.value)}
            >
              <option value="">Choose your own creator</option>
              {counts(ctx.data).map((c) => (
                <option key={c} value={c}>
                  @{c}
                </option>
              ))}
            </select>
            <button
              disabled={!personal.length}
              onClick={() =>
                setLines(
                  [
                    ...new Set([
                      ...lines.split("\n"),
                      ...personal.map((p) => p.hook),
                    ]),
                  ]
                    .filter(Boolean)
                    .slice(0, 60)
                    .join("\n")
                    .slice(0, 18000),
                )
              }
            >
              <Plus size={15} />
              Add my openings
            </button>
          </div>
          <label>
            Voice examples
            <textarea
              rows={9}
              maxLength={18000}
              placeholder="Paste lines from your own scripts here."
              value={lines}
              onChange={(e) => setLines(e.target.value)}
            />
          </label>
          <label>
            Words or phrases to avoid
            <input
              placeholder="agency speak, game changer, literally"
              value={avoid}
              onChange={(e) => setAvoid(e.target.value)}
              maxLength={320}
            />
            <small>
              Separate phrases with commas. They will block a line during
              review.
            </small>
          </label>
          {error && <Alert>{error}</Alert>}
          <div className="bar">
            <small>Clear both fields and save to reset.</small>
            <button className="primary" disabled={working} onClick={save}>
              <Check size={16} />
              Save voice
            </button>
          </div>
        </div>
        <aside className="stack">
          <div className="panel pad stack">
            <div className="eyebrow green">
              <Mic size={16} />
              Saved voice
            </div>
            <h2>
              {voice.leading ? voice.leading + " openings" : "No examples yet"}
            </h2>
            <div className="stats">
              <div>
                <small>Lines</small>
                <b>{voice.lines?.length || 0}</b>
              </div>
              <div>
                <small>Median words</small>
                <b>{voice.median ?? "—"}</b>
              </div>
              <div>
                <small>Questions</small>
                <b>{voice.questions ?? "—"}</b>
              </div>
            </div>
            {voice.openers?.length ? (
              <div className="stack compact">
                <small>Repeated first words</small>
                <div className="row wrap">
                  {voice.openers.map((a) => (
                    <span className="badge" key={a}>
                      {a}
                    </span>
                  ))}
                </div>
              </div>
            ) : null}
            <p className="small">
              Local drafts use your typical length and most frequent opening
              type to order the options. Claude can also read the first eight
              examples when you explicitly request it.
            </p>
          </div>
        </aside>
      </div>
    </>
  );
}

function Log({
  draft,
  ctx,
  close,
}: {
  draft: Draft;
  ctx: Context;
  close: () => void;
}) {
  const [post, choose] = useState(""),
    [cut, label] = useState(""),
    [owned, confirm] = useState(false),
    [error, setError] = useState(""),
    [working, work] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    work(true);
    try {
      await call("outcome", {
        ...Object.fromEntries(new FormData(e.currentTarget)),
        cut,
        post,
        owner: owned,
        draft: draft.id,
      });
      await ctx.reload();
      ctx.notify("Reading saved");
      close();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      work(false);
    }
  }
  return (
    <Dialog title="Record a published cut" close={close}>
      <form className="stack" onSubmit={submit}>
        <p>“{draft.line}”</p>
        <label>
          Published reel
          <ReelSelect
            placeholder="Choose your reel"
            posts={ctx.data.posts}
            value={post}
            onChange={choose}
          />
        </label>
        <label>
          Cut name
          <input
            value={cut}
            onChange={(e) => label(e.target.value)}
            maxLength={64}
            placeholder="A · Result first"
            required
          />
        </label>
        <div className="split">
          <label>
            3s retention %
            <input
              name="retention"
              type="number"
              step=".01"
              min="0"
              max="100"
            />
          </label>
          <label>
            Qualified leads
            <input name="leads" type="number" min="0" />
          </label>
        </div>
        <label>
          Saves
          <input name="saves" type="number" min="0" />
        </label>
        <p className="small">
          These three optional fields are first-party measurements. Use your own
          insights from the same day as the Hook Lab reading. Leave unknowns empty.
        </p>
        <label>
          Test notes
          <textarea
            name="notes"
            maxLength={500}
            placeholder="What stayed the same between cuts?"
          />
        </label>
        <label className="tick">
          <input
            required
            type="checkbox"
            checked={owned}
            onChange={(e) => confirm(e.target.checked)}
          />
          I own this reel or can report on its behalf.
        </label>
        {error && <Alert>{error}</Alert>}
        <button
          className="primary"
          disabled={!cut.trim() || !post || !owned || working}
        >
          Record reading
        </button>
      </form>
    </Dialog>
  );
}

export function Results({ ctx }: { ctx: Context }) {
  const [record, setRecord] = useState<Draft | null>(null);
  const { drafts, outcomes } = ctx.data;
  const latest = outcomes.filter(
    (r, i) =>
      outcomes.findIndex(
        (q) => q.post === r.post && q.draft === r.draft && q.cut === r.cut,
      ) === i,
  );
  const ranked = latest
    .filter((v) => v.retention !== null)
    .sort((a, b) => b.retention! - a.retention!);
  return (
    <>
      <div className="bar heading">
        <div>
          <div className="eyebrow">From draft to published reel</div>
          <h1>Results</h1>
        </div>
        <div className="row wrap">
          {!!drafts.length && (
            <button
              onClick={() =>
                download(
                  "hook-lab-results.json",
                  JSON.stringify({ drafts, outcomes }, null, 2),
                  "application/json",
                )
              }
            >
              <Download size={16} />
              Export data
            </button>
          )}
          <button className="primary" onClick={() => ctx.navigate("Write")}>
            Write a hook <ArrowRight size={15} />
          </button>
        </div>
      </div>
      <div className="library">
        <div className="stack">
          {!drafts.length && (
            <div className="panel pad stack">
              <BookOpen size={28} className="green" />
              <h2>Bring the first line back after you publish.</h2>
              <p>
                Review an opening in Write. Save the shoot brief, then connect a
                published reel from a run. Keep cut names consistent when
                adding later readings.
              </p>
            </div>
          )}
          {drafts.map((d) => (
            <div key={d.id} className="panel pad stack">
              <div className="bar">
                <span className="eyebrow green">
                  {d.report.form} &nbsp; / &nbsp;{" "}
                  {d.report.test ? "Test" : "Reference matched"}
                </span>
                <small>{day(d.created)}</small>
              </div>
              <h2>“{d.line}”</h2>
              <div className="stack compact">
                <small>First frame</small>
                <p>{d.brief.frame}</p>
                <small>Proof</small>
                <p>{d.brief.proof}</p>
              </div>
              <div className="row wrap">
                <button onClick={() => saveBrief(d)}>
                  <Download size={16} />
                  Shoot brief
                </button>
                <button onClick={() => setRecord(d)}>
                  <Plus size={16} />
                  Record a cut
                </button>
              </div>
              {outcomes
                .filter((o) => o.draft === d.id)
                .map((o) => (
                  <div className="outcome" key={o.id}>
                    <div className="bar">
                      <h3>{o.cut}</h3>
                      <button
                        className="link"
                        onClick={() => ctx.navigate("Breakdown", o.post)}
                      >
                        Reel <ArrowUpRight size={15} />
                      </button>
                    </div>
                    <small>
                      Read {day(o.captured)} · {o.window} · {fmt(o.views)}{" "}
                      views
                    </small>
                    <p>
                      First-party ·{" "}
                      {o.retention === null ? "—" : o.retention + "%"} at 3s ·{" "}
                      {fmt(o.leads)} leads · {fmt(o.saves)} saves
                    </p>
                    {o.notes && <p className="small">{o.notes}</p>}
                  </div>
                ))}
            </div>
          ))}
        </div>
        <aside className="stack">
          <div className="panel pad stack">
            <h3>Published outcomes</h3>
            <div className="stats">
              <div>
                <small>Briefs</small>
                <b>{drafts.length}</b>
              </div>
              <div>
                <small>Cuts</small>
                <b>{latest.length}</b>
              </div>
              <div>
                <small>Readings</small>
                <b>{outcomes.length}</b>
              </div>
            </div>
            <p className="small">
              Compare cuts with similar topics and audiences at similar post
              ages. View totals alone cannot measure attention.
            </p>
            {ranked.length > 0 && (
              <div className="stack compact">
                <small>Latest 3s retention by cut</small>
                {ranked.map((r) => (
                  <div key={r.id}>
                    <div className="bar">
                      <span>{r.cut}</span>
                      <b>{r.retention}%</b>
                    </div>
                    <div className="meter">
                      <i style={{ width: r.retention + "%" }} />
                    </div>
                    <small>
                      {r.window} · {r.post}
                    </small>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="panel pad stack compact">
            <h3>Your playbook</h3>
            {ctx.data.learning.length > 0 ? (
              ctx.data.learning.map((g) => (
                <div key={g.form}>
                  <b>{g.form} openings</b>
                  <p>
                    {g.retention}% median 3s retention · {g.n} distinct reels
                  </p>
                  <div className="row wrap">
                    {g.posts.slice(0, 6).map((id, i) => (
                      <button
                        className="link"
                        key={id}
                        onClick={() => ctx.navigate("Breakdown", id)}
                      >
                        Reel {i + 1}
                      </button>
                    ))}
                  </div>
                </div>
              ))
            ) : (
              <p className="small">
                After three distinct posts with the same opening type have
                recorded retention, compare their median here. Only the latest
                known retention per post counts.
              </p>
            )}
          </div>
          <div className="panel pad stack compact">
            <h3>Missing a published reel?</h3>
            <p className="small">
              Add its direct link in a new run. Refresh the same link later to
              keep a second reading without overwriting the first.
            </p>
            <button onClick={() => ctx.add()}>Bring in reels</button>
          </div>
        </aside>
      </div>
      {record && <Log ctx={ctx} draft={record} close={() => setRecord(null)} />}
    </>
  );
}
