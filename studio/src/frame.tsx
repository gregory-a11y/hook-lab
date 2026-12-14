import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  ChevronDown,
  CirclePlus,
  Clapperboard,
  Compass,
  FolderOpen,
  History,
  Layers,
  ListChecks,
  Menu,
  Mic2,
  PenLine,
  Play,
  Plus,
  Search,
  Settings2,
  SquareStack,
  Users,
} from "lucide-react";
import {
  type View,
  type Context,
  complete,
  repository,
  day,
  ratio,
} from "./model";
import { Brand, Dialog, Ext } from "./pieces";
import { labStats, topics } from "./metrics";
import { Breakouts } from "./field";
import { Today, Playbook, Radar, Creators, Owners } from "./overview";

const tabs: [View, string][] = [
  ["Today", "Today"],
  ["Radar", "Radar"],
  ["Breakouts", "Breakouts"],
  ["Playbook", "Playbook"],
  ["Write", "Studio"],
  ["Results", "Ledger"],
  ["Creatorverse", "Creatorverse"],
];
const side = [
  {
    label: "Workspace",
    items: [
      ["Breakouts", "Content Lab", Layers],
      ["Research", "Reel library", SquareStack],
      ["Breakdown", "Breakdown", Clapperboard],
    ],
  },
  {
    label: "Create",
    items: [
      ["Write", "Write", PenLine],
      ["Voice", "Voice", Mic2],
      ["Results", "Results", ListChecks],
    ],
  },
  {
    label: "Sources",
    items: [
      ["Creatorverse", "Creatorverse", Users],
      ["Radar", "Radar", Compass],
    ],
  },
] as const;
function Find({ ctx, close }: { ctx: Context; close: () => void }) {
  const [q, set] = useState("");
  const matches = ctx.data.posts
    .filter((p) =>
      [p.creator, p.id, p.hook, p.form]
        .join(" ")
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
    )
    .slice(0, 20);
  return (
    <Dialog title="Find a reel" close={close}>
      <input
        type="search"
        autoFocus
        value={q}
        onChange={(e) => set(e.target.value)}
        placeholder="Creators, opening lines or formats"
        aria-label="Search every reel"
      />
      <div className="lc-found">
        {matches.map((p) => (
          <button
            key={p.id}
            className="insight-row"
            onClick={() => {
              close();
              ctx.navigate("Breakdown", p.id);
            }}
          >
            <span>
              {p.hook || p.id}
              <small>
                @{p.creator} · {p.source} · {ratio(p.ratio)}
              </small>
            </span>
            <ArrowUpRight size={14} />
          </button>
        ))}
        {!matches.length && <p>No matching reels in this workspace.</p>}
      </div>
    </Dialog>
  );
}
export function Frame({
  ctx,
  view,
  account,
  children,
}: {
  ctx: Context;
  view: View;
  account: () => void;
  children: ReactNode;
}) {
  const stats = useMemo(() => labStats(ctx.data), [ctx.data]);
  const series = useMemo(
    () => topics(ctx.data.posts, stats.snap),
    [ctx.data, stats.snap],
  );
  const { data, add, navigate, session } = ctx;
  const [modal, show] = useState<
    "search" | "owner" | "more" | "menu" | "log" | "refresh" | null
  >(null);
  const close = () => show(null);
  const owners = () => show("owner");
  const has = !!data.posts.length;
  const tabsRef = useRef<HTMLDivElement>(null);
  const active = data.runs.filter((r) => !complete(r.state));
  const inLab = tabs.some(([key]) => key === view);
  const focus = ["Today", "Playbook", "Breakouts"].includes(view)
    ? "Breakouts"
    : view;
  const numbers: Partial<Record<View, number>> = {
    Radar: series.length,
    Write: data.drafts.length,
    Results: data.outcomes.length,
  };
  const readyTime = stats.snap ? new Date(stats.snap).toISOString() : "";
  function go(key: View) {
    close();
    navigate(key);
  }
  useEffect(() => {
    const scroll = tabsRef.current;
    const tab = scroll?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!scroll || !tab || scroll.scrollWidth <= scroll.clientWidth) return;
    const left =
      tab.getBoundingClientRect().left -
      scroll.getBoundingClientRect().left +
      scroll.scrollLeft;
    // Keep Today visible when the first few tabs already fit.
    scroll.scrollLeft =
      left + tab.offsetWidth < scroll.clientWidth - 26
        ? 0
        : Math.max(0, left - (scroll.clientWidth - tab.offsetWidth) / 2);
  }, [view, has]);
  const links = (
    <>
      {has &&
        side.map((group) => (
          <div className="rail-group" key={group.label}>
            <small>{group.label}</small>
            {group.items.map(([k, label, Icon]) => (
              <button
                key={k}
                className={focus === k ? "rail-link current" : "rail-link"}
                onClick={() => go(k)}
              >
                <Icon size={16} />
                {label}
              </button>
            ))}
          </div>
        ))}
      <div className="rail-group tools">
        <small>System</small>
        <button
          className="rail-link"
          onClick={() => {
            close();
            add("", "existing");
          }}
        >
          <History size={16} />
          Run history
        </button>
        <button
          className="rail-link"
          onClick={() => {
            close();
            account();
          }}
        >
          <Settings2 size={16} />
          Settings
        </button>
        <a
          className="rail-link"
          href={repository + "/blob/main/docs/START.md"}
          rel="noreferrer"
          target="_blank"
        >
          <BookOpen size={16} />
          Setup guide <ArrowUpRight size={13} />
        </a>
      </div>
    </>
  );
  return (
    <div className="os">
      <aside className="rail">
        <div className="rail-logo">
          <Brand />
        </div>
        {links}
        <button className="profile-link" onClick={account}>
          <span className="avatar-name">
            {session.account[0]?.toUpperCase()}
          </span>
          <span className="trunc">
            {session.account}
            <small>treg connected</small>
          </span>
          <ChevronDown size={14} />
        </button>
      </aside>
      <div className="os-body">
        <header className="os-bar">
          <div>
            <button
              className="os-hamb"
              aria-label="Open navigation"
              onClick={() => show("menu")}
            >
              <Menu size={18} />
            </button>
            <span className="os-origin">founderos</span>
            <span className="slash">/</span>
            <strong>hook lab</strong>
          </div>
          <div className="os-state">
            {has && (
              <button
                className="os-search"
                onClick={() => show("search")}
                aria-label="Find a reel"
              >
                <Search size={15} />
                <span>Find a reel</span>
              </button>
            )}
            <button
              className="os-user"
              aria-label="treg account"
              onClick={account}
            >
              <i className="spark" />
              treg <ChevronDown size={14} />
            </button>
          </div>
        </header>
        <main className="shell desk">
          {has && inLab && (
            <>
              <div className="os-head">
                <button onClick={() => go("Breakouts")}>Content Lab</button>
                <span>
                  <span className="source-type">Instagram Reels · </span>Last
                  read {day(readyTime)}
                </span>
              </div>
              <div
                className="lab-nav"
                ref={tabsRef}
                role="navigation"
                aria-label="Content Lab"
              >
                {tabs.map(([id, title]) => (
                  <button
                    key={id}
                    onClick={() => go(id)}
                    aria-current={view === id ? "page" : undefined}
                  >
                    {title}
                    {!!numbers[id] && <span>{numbers[id]}</span>}
                  </button>
                ))}
              </div>
              <div className="lc-quick">
                <button className="pill" onClick={() => add("", "new")}>
                  <CirclePlus />
                  Add source
                </button>
                <button className="pill" onClick={() => go("Write")}>
                  <CirclePlus />
                  New idea
                </button>
                <button
                  className="pill"
                  onClick={() =>
                    data.drafts.length ? go("Results") : show("log")
                  }
                >
                  <CirclePlus />
                  Log a test
                </button>
                <button
                  className="pill"
                  onClick={() =>
                    active.length ? add("", "existing") : show("refresh")
                  }
                >
                  <Play />
                  {active.length ? "Check run" : "Run now"}
                </button>
                <button
                  className="pill status-pill"
                  onClick={() => add("", "existing")}
                >
                  <i className="spark" />{" "}
                  {active.length
                    ? active.length + " pending"
                    : "treg · Run history"}
                </button>
                <button
                  className="pill-plus"
                  aria-label="More actions"
                  onClick={() => show("more")}
                >
                  <Plus size={19} />
                </button>
              </div>
            </>
          )}
          {has && !inLab && (
            <div className="back-lab">
              <button onClick={() => go("Breakouts")}>
                <ArrowLeft size={15} />
                Content Lab
              </button>
              <button className="pill" onClick={() => add("", "new")}>
                <CirclePlus size={15} />
                Add source
              </button>
            </div>
          )}
          {active.length > 0 && !inLab && (
            <button className="activity" onClick={() => add("", "existing")}>
              {active.length} runs to check <ArrowUpRight size={15} />
            </button>
          )}
          {has && (
            <section hidden={view !== "Breakouts"}>
              <Breakouts ctx={ctx} stats={stats} owners={owners} />
            </section>
          )}
          {has && view === "Today" && (
            <Today ctx={ctx} stats={stats} owners={owners} />
          )}
          {has && view === "Radar" && (
            <Radar ctx={ctx} stats={stats} series={series} />
          )}
          {has && view === "Playbook" && <Playbook ctx={ctx} />}
          {has && view === "Creatorverse" && (
            <Creators ctx={ctx} stats={stats} owners={owners} />
          )}
          {children}
        </main>
        <footer className="shell bar">
          <span>
            FounderOS &nbsp; / &nbsp; Hook Lab &nbsp; v{session.version}
          </span>
          <div className="row">
            <Ext href={repository + "/blob/main/docs/START.md"}>Guide</Ext>
            <Ext href="https://founderos.sh">FounderOS</Ext>
          </div>
        </footer>
      </div>
      {modal === "menu" && (
        <Dialog title="Hook Lab" close={close}>
          <div className="nav-drawer">{links}</div>
        </Dialog>
      )}
      {modal === "owner" && <Owners ctx={ctx} stats={stats} close={close} />}
      {modal === "search" && <Find ctx={ctx} close={close} />}
      {modal === "refresh" && (
        <Dialog title="Run now" close={close}>
          <p>
            Review your sources and spending cap before starting a new
            run. Opening an existing run only reads the results.
          </p>
          <button
            className="primary"
            onClick={() => {
              close();
              if (stats.sources.length > 20) go("Creatorverse");
              else add(stats.sources.map((c) => c.name).join(", "), "new");
            }}
          >
            <Play size={15} />
            {stats.sources.length > 20
              ? "Choose creators"
              : "Review all sources"}
          </button>
          <button onClick={() => go("Creatorverse")}>
            <Users size={15} />
            Pick specific creators
          </button>
          <button
            onClick={() => {
              close();
              add("", "existing");
            }}
          >
            <FolderOpen size={15} />
            Existing run
          </button>
        </Dialog>
      )}
      {modal === "log" && (
        <Dialog title="Log a test" close={close}>
          <p>
            First save a reviewed shoot brief in Studio. Then choose the
            published reel in Ledger to record retention, leads and saves.
          </p>
          <button className="primary" onClick={() => go("Write")}>
            Start a brief <ArrowUpRight size={16} />
          </button>
        </Dialog>
      )}
      {modal === "more" && (
        <Dialog title="Content Lab" close={close}>
          <button
            onClick={() => {
              close();
              add("", "existing");
            }}
          >
            <History size={16} />
            Open a past run
          </button>
          <button onClick={owners}>
            <Users size={16} />
            Your profiles
          </button>
          <button onClick={() => go("Research")}>
            <SquareStack size={16} />
            Compare openings
          </button>
          <button onClick={() => go("Voice")}>
            <Mic2 size={16} />
            Edit voice profile
          </button>
        </Dialog>
      )}
    </div>
  );
}
