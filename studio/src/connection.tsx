import { useState, useEffect, useRef, type FormEvent } from "react";
import {
  ArrowRight,
  Check,
  ChevronRight,
  Plus,
  LockKeyhole,
  History,
} from "lucide-react";
import { Brand, Ext, Alert, Busy, Dialog } from "./pieces";
import {
  call,
  complete,
  consoleKeys,
  consoleRuns,
  day,
  errorMessage,
  money,
  repository,
  type Session,
  type Run,
  type RemoteRun,
  type Quote,
} from "./model";

function Preview() {
  return (
    <figure className="workspace-preview">
      <div
        role="img"
        aria-label="Breakouts shows each reel as a point on a chart of relative views and audience engagement."
        className="workspace-still"
      />
      <figcaption>Content Lab · Breakouts · Fictional reels</figcaption>
    </figure>
  );
}

export function SignIn({
  state,
  open,
  notice,
}: {
  state: Session;
  open: (s: Session) => void;
  notice: string;
}) {
  const [useEnv, setEnv] = useState(state.hasEnv);
  const [error, setError] = useState(notice),
    [pending, setPending] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  async function connect(e: FormEvent) {
    e.preventDefault();
    setError("");
    setPending(true);
    try {
      const s = await call<Session>("connect", {
        token: useEnv ? "" : input.current?.value.trim(),
      });
      open(s);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      if (input.current) input.current.value = "";
      setPending(false);
    }
  }
  return (
    <div className="welcome">
      <header className="bar">
        <Brand />
        <Ext href={repository + "/blob/main/docs/START.md"}>Setup guide</Ext>
      </header>
      <main className="login">
        <div className="intro">
          <div className="eyebrow green">
            <span className="signal" /> FounderOS Content Lab
          </div>
          <h1>
            Hook Lab<span className="green">.</span>
          </h1>
          <p>
            Find the reels that beat a creator’s usual views. Study the first
            line and write one you can prove.
          </p>
          <Preview />
        </div>
        <form onSubmit={connect} className="panel sign stack">
          <div className="inline small muted">
            <span className="step active">1</span>Connect
            <span className="rule" />
            <span className="step">2</span>Choose reels
          </div>
          <div>
            <h2>Connect treg</h2>
            <p>
              Hook Lab reads Instagram reels through treg, billed to your team’s
              balance. Connecting never starts a paid run.
            </p>
          </div>
          {useEnv ? (
            <div className="bar">
              <span className="inline">
                <Check className="green" size={18} />
                treg sign-in found on this computer
              </span>
              <button
                type="button"
                className="link"
                onClick={() => setEnv(false)}
              >
                Use another
              </button>
            </div>
          ) : (
            <>
              <label>
                treg token
                <input
                  ref={input}
                  name="apikey"
                  required
                  type="password"
                  spellCheck={false}
                  autoComplete="off"
                  placeholder="Paste your token here"
                />
              </label>
              <Ext className="inline green" href={consoleKeys}>
                Or run treg login in a terminal
              </Ext>
            </>
          )}
          {error && <Alert>{error}</Alert>}
          <button className="primary large" disabled={pending}>
            {pending ? (
              <Busy>Verifying with treg</Busy>
            ) : (
              <>
                Connect treg <ArrowRight size={18} />
              </>
            )}
          </button>
          <div className="row top small muted">
            <LockKeyhole size={17} />{" "}
            <span>
              Your token stays in this local session and is sent only to treg.
              No FounderOS account is needed.
            </span>
          </div>
        </form>
      </main>
      <footer className="bar">
        <span>FOUNDEROS &nbsp; / &nbsp; HOOK LAB &nbsp; V{state.version}</span>
        <Ext href="https://treg.to">Instagram data through treg</Ext>
      </footer>
    </div>
  );
}

export function ImportPanel({
  initial,
  initialTab,
  close,
  reload,
  notify,
  runs,
}: {
  initial: string;
  initialTab?: "new" | "existing";
  close: () => void;
  reload: () => Promise<void>;
  notify: (s: string) => void;
  runs: Run[];
}) {
  const [mode, setMode] = useState<"new" | "existing" | "tracking">(
    initialTab ?? (initial ? "new" : runs.length ? "existing" : "new"),
  );
  const [targets, setTargets] = useState(initial),
    [limit, setLimit] = useState("6"),
    [transcripts, setTranscripts] = useState(true),
    [cap, setCap] = useState("1.00");
  const [manual, setManual] = useState(""),
    [quote, setQuote] = useState<Quote | null>(null);
  const [remote, setRemote] = useState<RemoteRun[] | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState("");
  const [tracking, setTracking] = useState(""),
    [result, setResult] = useState<Run | null>(null),
    [retry, setRetry] = useState(0);
  const direct = /instagram\.com\/(?:reel|p|reels)\//i.test(targets);
  useEffect(() => {
    let alive = true;
    if (mode === "existing" && !remote)
      call<RemoteRun[]>("recent")
        .then((v) => {
          if (alive) setRemote(v);
        })
        .catch((e) => {
          if (alive) {
            setError(errorMessage(e));
            setRemote([]);
          }
        });
    return () => {
      alive = false;
    };
  }, [mode, remote]);
  useEffect(() => {
    if (!tracking) return;
    let alive = true,
      timer = 0;
    async function sync() {
      try {
        const r = await call<Run>("sync", { run: tracking });
        if (!alive) return;
        setResult(r);
        if (!complete(r.state)) timer = window.setTimeout(sync, 7000);
        else {
          await reload();
          if (r.stored)
            notify(
              `Loaded ${r.stored} ${r.stored === 1 ? "reel" : "reels"} through treg`,
            );
        }
      } catch (e) {
        if (alive) setError(errorMessage(e));
      }
    }
    sync();
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [tracking, retry]);
  function track(id: string) {
    if (!id.trim()) {
      setError("Enter a run ID.");
      return;
    }
    setTracking(id.trim());
    setResult(null);
    setMode("tracking");
    setError("");
  }
  function change(tab: "new" | "existing") {
    setMode(tab);
    setError("");
    setQuote(null);
    setTracking("");
    setRemote(null);
  }
  async function price(e: FormEvent) {
    e.preventDefault();
    setBusy("quote");
    setError("");
    try {
      setQuote(
        await call<Quote>("quote", {
          targets,
          limit,
          transcripts,
          cap,
        }),
      );
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy("");
    }
  }
  async function start() {
    if (!quote || busy) return;
    setBusy("create");
    setError("");
    try {
      const result = await call<{ id: string }>("start", {
        quote: quote.quote,
        confirmed: true,
      });
      track(result.id);
      await reload();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy("");
      setQuote(null);
    }
  }
  const existing = [...(remote || [])];
  for (const r of runs)
    if (!existing.find((x) => x.id === r.id) && !complete(r.state))
      existing.unshift({ id: r.id, at: r.created, status: r.state });
  return (
    <Dialog
      title={
        mode === "tracking"
          ? "treg run"
          : quote
            ? "Confirm this run"
            : "Bring in reels"
      }
      close={close}
    >
      {mode !== "tracking" && !quote && (
        <div className="tabs even">
          <button
            className={mode === "new" ? "on" : ""}
            disabled={!!busy}
            onClick={() => change("new")}
          >
            <Plus size={16} />
            New run
          </button>
          <button
            className={mode === "existing" ? "on" : ""}
            disabled={!!busy}
            onClick={() => change("existing")}
          >
            <History size={16} />
            Existing run
          </button>
        </div>
      )}
      {error && <Alert>{error}</Alert>}
      {mode === "new" && !quote && (
        <form className="stack" onSubmit={price}>
          <label>
            Creators or direct reel URLs
            <textarea
              rows={2}
              placeholder="@creator_one, @creator_two"
              required
              value={targets}
              onChange={(e) => setTargets(e.target.value)}
            />
            <small>
              Use public handles together or paste individual Instagram reel
              links. Up to 20 per run.
            </small>
          </label>
          <div className="split">
            <label>
              Reels per creator
              <input
                type="number"
                min="1"
                max="50"
                disabled={direct}
                value={direct ? "1" : limit}
                onChange={(e) => setLimit(e.target.value)}
                required
              />
            </label>
            <label>
              Run cap · USD
              <input
                type="number"
                min=".01"
                max="25"
                step=".01"
                value={cap}
                required
                onChange={(e) => setCap(e.target.value)}
              />
            </label>
          </div>
          <div className="stack compact">
            <label className="tick">
              <input
                type="checkbox"
                checked={transcripts}
                onChange={(e) => setTranscripts(e.target.checked)}
              />
              <span>
                Speech transcripts{" "}
                <small>
                  Recommended for spoken hooks. About $0.002 per reel.
                </small>
              </span>
            </label>
          </div>
          <button className="primary large" disabled={!!busy}>
            {busy ? (
              <Busy>Checking pricing</Busy>
            ) : (
              <>
                Review estimated cost <ChevronRight size={17} />
              </>
            )}
          </button>
          <p className="small">
            For a first comparison, try six reels from one creator. A budget cap
            may result in fewer reels.
          </p>
        </form>
      )}
      {quote && (
        <div className="stack">
          <p className="break">{quote.settings.username.join(" · ")}</p>
          <div className="stats">
            <div>
              <small>Up to</small>
              <b>
                {quote.settings.username.length * quote.settings.resultsLimit}{" "}
                {quote.settings.username.length *
                  quote.settings.resultsLimit ===
                1
                  ? "reel"
                  : "reels"}
              </b>
            </div>
            <div>
              <small>Estimate</small>
              <b>{money(quote.estimate)}</b>
            </div>
            <div>
              <small>Max charge</small>
              <b className="green">${quote.cap}</b>
            </div>
          </div>
          <dl className="costs">
            {Object.entries(quote.items).map(([label, amount]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>
                  {amount.toLocaleString("en-US", {
                    style: "currency",
                    currency: "USD",
                    minimumFractionDigits: 3,
                    maximumFractionDigits: 5,
                  })}
                </dd>
              </div>
            ))}
          </dl>
          <p className="small">
            {quote.live
              ? "Using live treg catalog prices."
              : "Using bundled reference prices. Check them in the treg catalog."}{" "}
            {quote.settings.includeTranscript
              ? "One transcript call per reel."
              : "Speech transcripts off."}{" "}
            The run stops before a call would pass your cap. Real charges
            are recorded per call.
          </p>
          {quote.estimate > Number(quote.cap) && (
            <Alert>
              The estimate exceeds your cap. This run may stop early.
            </Alert>
          )}
          <Ext href="https://treg.to">Check your treg balance</Ext>
          <div className="bar">
            <button onClick={() => setQuote(null)} disabled={!!busy}>
              Adjust
            </button>
            <button className="primary" onClick={start} disabled={!!busy}>
              {busy ? (
                <Busy>Starting</Busy>
              ) : (
                <>Start run · ${quote.cap} cap</>
              )}
            </button>
          </div>
        </div>
      )}
      {mode === "existing" && (
        <div className="stack">
          <p>
            Open a run made on this computer. This reads its saved results
            and never starts a new scrape.
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              track(manual.trim());
            }}
            className="row"
          >
            <input
              required
              aria-label="Run ID"
              autoComplete="off"
              spellCheck={false}
              placeholder="Run ID"
              value={manual}
              onChange={(e) => setManual(e.target.value)}
            />
            <button>Open</button>
          </form>
          <div className="bar">
            <small>Recent runs</small>
            
          </div>
          <div className="runs">
            {!remote && !existing.length ? (
              <Busy>Loading runs</Busy>
            ) : !existing.length ? (
              <p>No runs yet. Choose New run.</p>
            ) : (
              existing.map((r) => (
                <button
                  className="listButton"
                  key={r.id}
                  onClick={() => track(r.id)}
                >
                  <div>
                    <b>{day(r.at)}</b>
                    <small>{r.id}</small>
                  </div>
                  <div className="inline">
                    <span className="micro">{r.status}</span>
                    <ChevronRight size={15} />
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      )}
      {mode === "tracking" && (
        <div className="stack">
          {(!result || !complete(result.state)) && !error && (
            <>
              <Busy>Reading run status</Busy>
              <p>
                The run works inside Hook Lab. Keep the terminal open until it
                finishes; you can close this window and reopen it in Existing run.
              </p>
            </>
          )}
          {result &&
            complete(result.state) &&
            (result.stored ? (
              <>
                <div>
                  <h2 className="green">
                    {result.stored} {result.stored === 1 ? "reel" : "reels"}{" "}
                    ready
                  </h2>
                  <p>
                    {result.received} {result.received === 1 ? "row" : "rows"}{" "}
                    read · {money(result.cost)} charged by treg
                  </p>
                </div>
                {result.received === 1000 && (
                  <Alert tone="info">
                    Only the first 1,000 rows were loaded.
                  </Alert>
                )}
                <button className="primary" onClick={close}>
                  Explore reels <ArrowRight size={16} />
                </button>
              </>
            ) : (
              <>
                <Alert>
                  {result.state === "SUCCEEDED"
                    ? "No usable reels in this run. Check for private profiles or a low cap."
                    : "The run ended with status " + result.state + "."}
                </Alert>
                <button onClick={() => change("new")}>Review settings</button>
              </>
            ))}
          {error && (
            <div className="bar">
              <button onClick={() => change("existing")}>Other runs</button>
              <button
                onClick={() => {
                  setError("");
                  setRetry((n) => n + 1);
                }}
              >
                Retry status
              </button>
            </div>
          )}
          <Ext href={consoleRuns}>View spending in treg</Ext>
        </div>
      )}
    </Dialog>
  );
}
export function Empty({
  open,
  pending,
}: {
  open: (s?: string, tab?: "existing" | "new") => void;
  pending: boolean;
}) {
  return (
    <section className="empty panel">
      <div className="stack">
        <div className="eyebrow green">
          <Check size={15} />
          treg connected
        </div>
        <h1>
          Pick a creator
          <br />
          you learn from.
        </h1>
        <p>
          Compare six recent reels, listen for the first promise, and use the
          strongest evidence to write your own opening.
        </p>
        <div className="row wrap">
          <button
            className="primary large"
            onClick={() => open("", pending ? "existing" : "new")}
          >
            {pending ? "View runs" : "Choose reels"}
            <ArrowRight size={17} />
          </button>
          <button
            className="large"
            onClick={() => open("", pending ? "new" : "existing")}
          >
            {pending ? "New run" : "Open existing run"}
          </button>
        </div>
        <small>You’ll see the estimated price before starting a new run.</small>
      </div>
      <Preview />
    </section>
  );
}
