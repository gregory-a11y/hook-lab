export type Session = {
  connected: boolean;
  hasEnv: boolean;
  hasClaude: boolean;
  account: string;
  version: string;
  session: string;
};
export type Observation = {
  views: number | null;
  likes: number | null;
  shares: number | null;
  comments: number | null;
  captured: string;
  window: string;
  hours: number | null;
  run: string;
};
export type Reel = {
  id: string;
  creator: string;
  hook: string;
  form: string;
  source: "spoken" | "caption" | "missing";
  posted: string | null;
  captured: string;
  views: number | null;
  likes: number | null;
  comments: number | null;
  shares: number | null;
  duration: number | null;
  format: string;
  window: string;
  mode: "fixed" | "context" | "unrated";
  reason: string;
  median: number | null;
  ratio: number | null;
  peersCount: number;
  observed?: Observation;
  paid: boolean;
  pinned: boolean;
};
export type Beat = { tag: string; text: string; start: number; end: number };
export type Structure = {
  openingWords: number | null;
  turnPct: number | null;
  payoffPct: number | null;
  actionPct: number | null;
  shape: string[];
  lead: string | null;
};
export type Breakdown = Reel & {
  structure: Structure;
  caption: string;
  transcript: string;
  beats: Beat[];
  pace: number | null;
  notes: Record<string, string>;
  series: Observation[];
  peers: { id: string; views: number; at: string }[];
};
export type Run = {
  id: string;
  state: string;
  cost: number | null;
  stored: number | null;
  received: number | null;
  finished?: string;
  created: string;
};
export type RemoteRun = { id: string; at: string; status: string };
export type Quote = {
  quote: string;
  estimate: number;
  live: boolean;
  cap: string;
  rates: Record<string, number>;
  items: Record<string, number>;
  settings: {
    includeTranscript: boolean;
    includeSharesCount: boolean;
    username: string[];
    resultsLimit: number;
  };
};
export type Voice = {
  lines?: string[];
  avoid?: string;
  median?: number;
  first?: number;
  questions?: number;
  leading?: string;
  openers?: string[];
};
export type Brief = {
  idea: string;
  payoff: string;
  viewer: string;
  proof: string;
  frame: string;
  cta: string;
  reference: string;
};
export type Candidate = {
  angle: string;
  line: string;
  why: string;
  history: string[];
  frame?: string;
};
export type Check = {
  id: number;
  label: string;
  note: string;
  state: "pass" | "fix" | "test" | "review";
};
export type Report = {
  line: string;
  form: string;
  words: number;
  seconds: number;
  checks: Check[];
  closest: string | null;
  similarity: number;
  blocked: boolean;
  test: boolean;
  reference: string;
};
export type Draft = {
  id: string;
  line: string;
  brief: Brief;
  history: string[];
  accepted: number[];
  why: string;
  report: Report;
  created: string;
  evidence: null | Pick<
    Reel,
    | "creator"
    | "source"
    | "ratio"
    | "captured"
    | "reason"
    | "observed"
    | "median"
    | "hook"
    | "mode"
  >;
};
export type Outcome = {
  id: string;
  draft: string;
  post: string;
  cut: string;
  created: string;
  saves: number | null;
  retention: number | null;
  leads: number | null;
  notes: string;
  views: number | null;
  window: string;
  ratio: number | null;
  captured: string;
};
export type Pattern = {
  creator: string;
  kind: string;
  label: string;
  yes: number;
  no: number;
  ids: string[];
  against: string[];
};
export type Data = {
  learning: { form: string; n: number; retention: number; posts: string[] }[];
  posts: Reel[];
  runs: Run[];
  voice: Voice;
  drafts: Draft[];
  outcomes: Outcome[];
  owners: string[];
  favorites: string[];
  patterns: Pattern[];
};
export type View =
  | "Research"
  | "Breakdown"
  | "Write"
  | "Voice"
  | "Results"
  | "Today"
  | "Radar"
  | "Breakouts"
  | "Playbook"
  | "Creatorverse";
export type Context = {
  session: Session;
  data: Data;
  current: Reel;
  navigate: (view: View, post?: string) => void;
  reload: () => Promise<void>;
  notify: (s: string) => void;
  add: (targets?: string, initialTab?: "new" | "existing") => void;
};
export const repository = "https://github.com/gregory-a11y/hook-lab";
export const consoleRuns = "https://treg.to";
export const consoleKeys = "https://treg.to";
export const reelUrl = (id: string) =>
  "https://www.instagram.com/reel/" + encodeURIComponent(id) + "/";
export const runUrl = (_id: string) => "https://treg.to";
export const fmt = (n?: number | null) =>
  n == null ? "—" : n.toLocaleString("en-US", { maximumFractionDigits: 1 });
export const compact = (n: number | null) =>
  n == null
    ? "—"
    : Intl.NumberFormat("en", {
        notation: "compact",
        maximumFractionDigits: 1,
      }).format(n);
export const ratio = (n: number | null) =>
  n == null ? "—" : n.toFixed(2) + "×";
export const money = (n: number | null) =>
  n == null ? "—" : "$" + n.toFixed(3);
export const day = (s: string | null) =>
  s
    ? new Date(s).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        timeZone: "UTC",
      })
    : "Unknown date";
export const time = (n: number) =>
  String(Math.floor(n / 60)).padStart(2, "0") +
  ":" +
  String(Math.floor(n % 60)).padStart(2, "0");
export const complete = (s: string) =>
  ["SUCCEEDED", "TIMED-OUT", "ABORTED", "FAILED"].includes(s);
export const counts = (data: Data) =>
  Array.from(new Set(data.posts.map((p) => p.creator))).sort();
export const errorMessage = (e: unknown) =>
  e instanceof Error ? e.message : "Something went wrong. Try again.";
let nonce = "";
export async function call<T>(route: string, params: object = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch("/api/" + route, {
      method: "POST",
      headers: {
        "X-Hook-Lab": "1",
        "X-Workspace": nonce,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(params),
      cache: "no-store",
    });
  } catch {
    throw Error(
      "Hook Lab could not reach the local server. Keep its terminal window open and use the address it printed.",
    );
  }
  const result = await response.json();
  if (!response.ok) {
    if (response.status === 401 && route !== "connect") {
      nonce = "";
      window.dispatchEvent(new Event("signedout"));
    }
    throw Error(result.error || "Unable to complete that request.");
  }
  if (["connect", "status", "disconnect"].includes(route))
    nonce = result.session;
  return result as T;
}
/** One reel's MP4 through treg, as a blob URL that stays in this tab. */
export async function loadVideo(
  post: string,
): Promise<{ url: string; cost: number }> {
  let response: Response;
  try {
    response = await fetch("/api/video", {
      method: "POST",
      headers: {
        "X-Hook-Lab": "1",
        "X-Workspace": nonce,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ post }),
      cache: "no-store",
    });
  } catch {
    throw Error(
      "Hook Lab could not reach the local server. Keep its terminal window open and use the address it printed.",
    );
  }
  if (!response.ok) {
    const result = await response.json().catch(() => ({}));
    if (response.status === 401) {
      nonce = "";
      window.dispatchEvent(new Event("signedout"));
    }
    throw Error(result.error || "Unable to load this video.");
  }
  const blob = await response.blob();
  return {
    url: URL.createObjectURL(blob),
    cost: Number(response.headers.get("X-Treg-Cost") || 0),
  };
}
export const download = (
  name: string,
  body: string,
  mime = "text/markdown",
) => {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([body], { type: mime + ";charset=utf-8" }),
  );
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
};
