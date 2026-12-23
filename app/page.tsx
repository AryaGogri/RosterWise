"use client";
import { Dialog } from "../components/ui/dialog";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  Bell,
  BookOpen,
  BriefcaseBusiness,
  CalendarDays,
  CalendarRange,
  CheckCheck,
  ChevronDown,
  ChevronRight,
  ChevronsUpDown,
  CircleHelp,
  Columns3,
  Download,
  GitCompareArrows,
  History,
  Layers3,
  LayoutDashboard,
  Menu,
  Moon,
  Network,
  PanelLeftClose,
  Plus,
  Settings,
  SlidersHorizontal,
  Sun,
  TriangleAlert,
  Users,
  Workflow,
} from "lucide-react";
import { createClient } from "@supabase/supabase-js";
import { Dashboard } from "../components/Dashboard";
import { Masters, sections } from "../components/Masters";
import { Operations } from "../components/Operations";
import { Roster } from "../components/Roster";
import { Button } from "../components/ui/button";
import {
  Actor,
  Command,
  State,
  boundary,
  initial,
  scenarios,
  strategies,
  transition,
} from "../lib/workspace";
import { validate } from "../lib/validate";
import type { Strategy } from "../lib/model";
const groups = [
  {
    name: "WORKSPACE",
    links: [
      ["Dashboard", LayoutDashboard],
      ["Monthly Roster", CalendarDays],
      ["Coverage Matrix", Columns3],
      ["Conflict Center", TriangleAlert],
    ],
  },
  {
    name: "WORKFORCE",
    links: [
      ["Employees", Users],
      ["Brands", BriefcaseBusiness],
      ["Processes", Workflow],
      ["Pods", Network],
      ["Resource Assignments", Layers3],
      ["Leaves and Availability", CalendarRange],
    ],
  },
  {
    name: "OPERATIONS",
    links: [
      ["Holiday Calendar", CalendarDays],
      ["Calendar Overrides", CalendarRange],
      ["Scheduling Rules", SlidersHorizontal],
      ["Roster Comparison", GitCompareArrows],
      ["Approvals", CheckCheck],
      ["Notifications", Bell],
      ["Reports and Exports", Download],
      ["Audit History", History],
    ],
  },
  {
    name: "PREFERENCES",
    links: [
      ["Settings", Settings],
      ["Help", CircleHelp],
    ],
  },
] as const;
const supabase =
  process.env.NEXT_PUBLIC_SUPABASE_URL &&
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    ? createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
      )
    : null;
async function db() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const r = indexedDB.open("rosterwise-demo", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("state");
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}
async function persist(state?: State) {
  const conn = await db();
  return new Promise<State | undefined>((resolve, reject) => {
    const tx = conn.transaction("state", state ? "readwrite" : "readonly"),
      store = tx.objectStore("state"),
      r = store.get("workspace");
    r.onsuccess = () => {
      if (state) {
        if ((r.result?.revision ?? 1) !== state.revision - 1) {
          tx.abort();
          return;
        }
        store.put(state, "workspace");
      }
    };
    tx.onabort = () => {
      conn.close();
      reject(Error("Revision changed. Reload and retry."));
    };
    tx.oncomplete = () => {
      conn.close();
      resolve(state ?? r.result);
    };
    tx.onerror = () => reject(tx.error);
  });
}
export default function Home() {
  const [s, Set] = useState<State | null>(null),
    [requestedPage, P] = useState("Dashboard"),
    [collapse, C] = useState(false),
    [mobile, B] = useState(false),
    [dark, T] = useState(false),
    [toast, N] = useState(""),
    [modal, M] = useState(""),
    [actionError, setActionError] = useState(""),
    [strategy, G] = useState<Strategy>("Coverage first"),
    [scenario, H] = useState(0),
    [actor, A] = useState<Actor>({
      role: "Operations Manager",
      employee: "e0",
    }),
    [token, K] = useState(""),
    [busy, W] = useState(false);
  const lock = useRef(false);
  useEffect(() => {
    let alive = true;
    const onHash = () => {
      const name = decodeURIComponent(location.hash.slice(1));
      if (groups.some((g) => g.links.some(([p]) => p === name))) P(name);
    };
    onHash();
    window.addEventListener("hashchange", onHash);
    T(localStorage.getItem("rw-theme") === "dark");
    async function load() {
      try {
        const session = (await supabase?.auth.getSession())?.data.session;
        if (session) {
          const r = await fetch("/api/workspace", {
              headers: { Authorization: "Bearer " + session.access_token },
            }),
            obj = await r.json();
          if (!r.ok) throw Error(obj.error);
          if (alive) {
            Set(obj.state);
            A(obj.actor);
            K(session.access_token);
          }
        } else {
          const data = (await persist()) ?? initial();
          if (alive) Set(data);
        }
      } catch (e) {
        if (alive) N(String(e));
      }
    }
    void load();
    return () => {
      alive = false;
      window.removeEventListener("hashchange", onHash);
    };
  }, []);
  const restricted = !!token && actor.role !== "Operations Manager";
  const allowed = (name: string) =>
    !restricted ||
    [
      "Monthly Roster",
      "Settings",
      "Help",
      "Reports and Exports",
      ...(actor.role === "Pod Lead" ? ["Approvals"] : []),
    ].includes(name);
  const page = allowed(requestedPage) ? requestedPage : "Monthly Roster";
  const v = useMemo(
    () => (s ? validate(s.data, s.month, s.jobs, boundary(s)) : null),
    [s],
  );
  function go(p: string) {
    P(p);
    location.hash = encodeURIComponent(p);
    B(false);
    M("");
    window.scrollTo(0, 0);
  }
  async function run(c: Command) {
    if (!s || lock.current) return false;
    lock.current = true;
    setActionError("");
    W(true);
    try {
      let next: State;
      if (token) {
        const session = (await supabase!.auth.getSession()).data.session;
        if (!session) throw Error("Sign in again");
        const r = await fetch("/api/workspace", {
            method: "POST",
            headers: {
              Authorization: "Bearer " + session.access_token,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({ revision: s.revision, command: c }),
          }),
          obj = await r.json();
        if (!r.ok) throw Error(obj.error);
        next = obj.state;
      } else {
        next = transition(s, c, actor);
        await persist(next);
      }
      Set(next);
      N("Saved · Version " + next.revision);
      M("");
      return true;
    } catch (e) {
      const message = e instanceof Error ? e.message : "Action failed";
      setActionError(message);
      N(message);
      return false;
    } finally {
      W(false);
      lock.current = false;
    }
  }
  const theme = () => {
    T(!dark);
    localStorage.setItem("rw-theme", dark ? "light" : "dark");
  };
  if (!s || !v)
    return (
      <main className="loading">
        <Layers3 /> {toast || "Loading scheduling workspace…"}
        {toast && (
          <button
            onClick={async () => {
              await supabase?.auth.signOut();
              location.reload();
            }}
          >
            Return to demo
          </button>
        )}
      </main>
    );
  const monthLabel = new Intl.DateTimeFormat("en-IN", {
      month: "long",
      year: "numeric",
      timeZone: "Asia/Kolkata",
    }).format(new Date(s.month + "-01T12:00:00Z")),
    critical = v.conflicts.filter((c) => c.severity === "Critical").length;
  return (
    <div
      className={
        "shell " +
        (dark ? "dark " : "") +
        (collapse ? "compact " : "") +
        (mobile ? "mobile-open" : "")
      }
    >
      <aside>
        <div className="brand">
          <a
            className="brand-link"
            href="#Dashboard"
            aria-label="RosterWise home"
            onClick={(event) => {
              if (
                event.metaKey ||
                event.ctrlKey ||
                event.shiftKey ||
                event.altKey
              )
                return;
              event.preventDefault();
              go("Dashboard");
            }}
          >
            <span className="mark">
              <Layers3 size={24} />
            </span>
            <strong>RosterWise</strong>
          </a>
          <button
            className="bare onmobile"
            aria-label="Close navigation"
            onClick={() => B(false)}
          >
            ×
          </button>
        </div>
        <button className="workspace" onClick={() => go("Settings")}>
          <span className="workspaceicon">
            <Network size={18} />
          </span>
          <span>
            <b>Operations HQ</b>
            <small>{token ? "Connected workspace" : "Demo workspace"}</small>
          </span>
          <ChevronsUpDown size={14} />
        </button>
        <nav>
          {groups.map((g) => (
            <div key={g.name}>
              {g.links.some(([name]) => allowed(name)) && <h3>{g.name}</h3>}
              {g.links
                .filter(([name]) => allowed(name))
                .map(([name, Icon]) => (
                  <button
                    title={name}
                    key={name}
                    className={page === name ? "active" : ""}
                    onClick={() => go(name)}
                  >
                    <Icon size={17} />
                    <span>{name}</span>
                    {name === "Conflict Center" && critical > 0 && (
                      <em>{critical}</em>
                    )}
                  </button>
                ))}
            </div>
          ))}
        </nav>
        <button className="profile" onClick={() => go("Settings")}>
          <span className="avatar">AG</span>
          <span>
            <b>{token ? actor.role : "Arya Gogri"}</b>
            <small>{token ? "Signed in" : actor.role}</small>
          </span>
          <ChevronDown size={13} />
        </button>
      </aside>
      <main>
        <header>
          <div className="crumb">
            <button
              className="bare"
              aria-label="Toggle navigation"
              onClick={() => (innerWidth < 800 ? B(!mobile) : C(!collapse))}
            >
              {collapse ? <Menu size={18} /> : <PanelLeftClose size={18} />}
            </button>
            <span>Workspace</span>
            <ChevronRight size={14} />
            <b>{page}</b>
          </div>
          <div className="actions">
            <span className="demo">
              <i />
              {token ? "Connected" : "Demo mode"}
            </span>
            <button className="bare" onClick={theme} aria-label="Toggle theme">
              {dark ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <button
              className="bare"
              aria-label="Notifications"
              onClick={() => go("Notifications")}
            >
              <Bell size={18} />
            </button>
          </div>
        </header>
        <div className="content">
          <div className="eyebrow">
            <i /> OPERATIONS WORKSPACE
          </div>
          <div className="pagetitle">
            <div>
              <h1>{page === "Dashboard" ? "Workforce overview" : page}</h1>
              <p>
                {page === "Dashboard"
                  ? "Your monthly snapshot of staffing, coverage, and team workload."
                  : page === "Monthly Roster"
                    ? "Review assignments and adjust individual duties."
                    : page === "Conflict Center"
                      ? "Investigate coverage gaps and repair affected dates."
                      : monthLabel + " · Operations HQ"}
              </p>
            </div>
            <div className="actions">
              <label className="month">
                <CalendarDays size={15} />
                {monthLabel}
                <ChevronDown size={13} />
                <input
                  aria-label="Roster month"
                  disabled={restricted}
                  type="month"
                  value={s.month}
                  onChange={(e) =>
                    e.target.value &&
                    run({ type: "month", month: e.target.value })
                  }
                />
              </label>
              {!restricted && (
                <Button
                  variant="default"
                  onClick={() => {
                    setActionError("");
                    M("generate");
                  }}
                >
                  <Plus size={16} />
                  Generate roster
                </Button>
              )}
            </div>
          </div>
          {page === "Dashboard" ? (
            <Dashboard s={s} v={v} go={go} />
          ) : page === "Monthly Roster" ? (
            <Roster readOnly={restricted} s={s} v={v} run={run} />
          ) : sections[page] ? (
            <Masters
              key={page}
              d={s.data}
              month={s.month}
              kind={sections[page]}
              run={run}
            />
          ) : page === "Settings" ? (
            <section className="card">
              <h2>Workspace settings</h2>
              <div className="item">
                Appearance
                <button onClick={theme}>{dark ? "Light" : "Dark"} mode</button>
              </div>
              <p>Scheduling timezone · Asia/Kolkata</p>
              {!token && (
                <>
                  <label>
                    Demo role
                    <select
                      value={actor.role}
                      onChange={(e) =>
                        A({ ...actor, role: e.target.value as Actor["role"] })
                      }
                    >
                      {["Operations Manager", "Pod Lead", "Employee"].map(
                        (x) => (
                          <option key={x}>{x}</option>
                        ),
                      )}
                    </select>
                  </label>
                  {actor.role === "Pod Lead" && (
                    <label>
                      Lead identity
                      <select
                        value={actor.employee}
                        onChange={(e) =>
                          A({ ...actor, employee: e.target.value })
                        }
                      >
                        {s.data.pods.map((p) => (
                          <option key={p.id} value={p.lead}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  <button onClick={() => M("scenario")}>
                    Load demo scenario
                  </button>
                </>
              )}
              {supabase &&
                (token ? (
                  <button
                    onClick={async () => {
                      await supabase.auth.signOut();
                      location.reload();
                    }}
                  >
                    Sign out
                  </button>
                ) : (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const f = new FormData(e.currentTarget),
                        r = await supabase.auth.signInWithPassword({
                          email: String(f.get("email")),
                          password: String(f.get("password")),
                        });
                      if (r.error) N(r.error.message);
                      else location.reload();
                    }}
                  >
                    <h2>Team sign-in</h2>
                    <label>
                      Email
                      <input required type="email" name="email" />
                    </label>
                    <label>
                      Password
                      <input required type="password" name="password" />
                    </label>
                    <button>Sign in</button>
                  </form>
                ))}
            </section>
          ) : page === "Help" ? (
            <section className="card">
              <BookOpen />
              <h2>Plan a month</h2>
              <p>
                Choose a month and generate a roster. Inspect uncovered
                positions in Coverage Matrix. Select an employee cell in Monthly
                Roster to preview a change before saving.
              </p>
              <h2>Handle a disruption</h2>
              <p>
                Load a scenario, open Conflict Center, inspect eligible backups
                and repair the date. Each change creates a draft. Review prior
                versions in Audit History.
              </p>
              <button onClick={() => M("scenario")}>
                Explore demo scenarios <ArrowRight size={14} />
              </button>
            </section>
          ) : (
            <Operations
              key={page}
              page={page}
              s={s}
              v={v}
              run={run}
              actor={actor}
              token={token}
            />
          )}
          <footer>
            <span>
              <Layers3 size={13} /> RosterWise
            </span>
            Asia/Kolkata · Version {s.revision}
          </footer>
        </div>
      </main>
      {modal && (
        <Dialog label="Roster actions" onClose={() => M("")}>
          <h2>
            {modal === "generate"
              ? "Generate monthly roster"
              : "Demo scenarios"}
          </h2>
          {modal === "generate" ? (
            <label>
              Allocation strategy
              <select
                value={strategy}
                onChange={(e) => G(e.target.value as Strategy)}
              >
                {strategies.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
          ) : (
            <label>
              Replace current draft with scenario
              <select value={scenario} onChange={(e) => H(+e.target.value)}>
                {scenarios.map((x, i) => (
                  <option key={x} value={i}>
                    {x}
                  </option>
                ))}
              </select>
            </label>
          )}
          {actionError && <p role="alert">{actionError}</p>}
          <div className="actions">
            <button onClick={() => M("")}>Cancel</button>
            <Button
              variant="default"
              disabled={busy}
              onClick={async () => {
                const generated = modal === "generate";
                const saved = await run(
                  generated
                    ? { type: "generate", strategy }
                    : { type: "scenario", index: scenario },
                );
                if (saved && generated) go("Monthly Roster");
              }}
            >
              {busy
                ? "Saving…"
                : modal === "generate"
                  ? "Generate"
                  : "Load scenario"}
            </Button>
          </div>
        </Dialog>
      )}
      {toast && (
        <div role="status" className="toast">
          {toast}
          <button onClick={() => N("")} aria-label="Dismiss notification">
            ×
          </button>
        </div>
      )}
    </div>
  );
}
