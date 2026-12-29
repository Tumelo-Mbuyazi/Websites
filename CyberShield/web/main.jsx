import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  LayoutDashboard,
  ShieldAlert,
  ScrollText,
  Workflow,
  History,
  Menu,
  FileDown,
  Clock3,
  MapPin,
  ChevronRight,
  Play,
  Pause,
  RotateCcw,
  BookOpen,
  LogOut,
  Upload,
  ArrowUpRight,
  Network,
  ExternalLink,
  FastForward,
} from "lucide-react";
import {
  campusNames,
  date,
  clock,
  scope,
  update,
  colours,
  levels,
} from "./model.js";
import { Metrics, Charts } from "./charts.jsx";
import { Table, Select, Incident, Dialog } from "./tables.jsx";
import "./style.css";

const demo = document.documentElement.dataset.mode === "demo";
const tabs = {
  Overview: LayoutDashboard,
  Alerts: ShieldAlert,
  "Event log": ScrollText,
  "Detection rules": Workflow,
  "Audit trail": History,
};
const repo = "https://github.com/Tumelo-Mbuyazi/Websites/tree/main/CyberShield";
const key = "cybershield-lab-v1";
const demoUser = { role: "analyst", name: "Demo analyst" };
const brand = (
  <div className="brand">
    <img width="32" src="./mark.svg" alt="" />
    CyberShield
  </div>
);
function initial() {
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (saved?.audit && saved?.edits && Number.isInteger(saved.step))
      return saved;
  } catch {}
  return { step: 0, edits: {}, audit: [] };
}
function seeded(data) {
  const start = { step: 0, edits: {}, audit: [] };
  return [2, 6, 9, 12, 13, 14].reduce(
    (state, i) =>
      update(
        state,
        data.alerts[i].id,
        {
          status:
            i === 2 ? "Resolved" : i === 6 ? "False positive" : "Investigating",
          note:
            {
              2: "The systems team confirmed a scheduled archive.",
              6: "The application owner confirmed an approved exception.",
            }[i] ||
            "Review started. Awaiting confirmation from the service owner.",
        },
        "Lab analyst",
        "New",
        data.alerts[i].ts + 60,
      ),
    start,
  );
}
async function api(path, body) {
  const res = await fetch(
    "./api/" + path,
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-CyberShield": "1" },
          body: JSON.stringify(body),
        }
      : { cache: "no-store" },
  );
  let data = await res.json();
  if (!res.ok)
    throw Object.assign(Error(data.detail || "Request failed."), {
      code: res.status,
    });
  return data;
}
function Login({ load }) {
  const [error, warn] = useState(""),
    [busy, set] = useState(false);
  async function submit(e) {
    e.preventDefault();
    set(true);
    try {
      await api("login", Object.fromEntries(new FormData(e.currentTarget)));
      await load();
    } catch (err) {
      warn(err.message);
    } finally {
      set(false);
    }
  }
  return (
    <main className="center">
      <form className="panel login" onSubmit={submit}>
        {brand}
        <h1>Analyst sign-in</h1>
        <p>Use your local lab account and authenticator.</p>
        {["name", "password", "otp"].map((name, i) => (
          <label key={name}>
            {["Username", "Password", "Authenticator code"][i]}
            <input
              required
              name={name}
              type={i === 1 ? "password" : "text"}
              autoComplete={
                ["username", "current-password", "one-time-code"][i]
              }
              inputMode={i === 2 ? "numeric" : "text"}
              maxLength={[32, 128, 6][i]}
            />
          </label>
        ))}
        {error && <p role="alert">{error}</p>}
        <button className="primary" disabled={busy}>
          Sign in
        </button>
      </form>
    </main>
  );
}
function Rules({ v }) {
  const { tp, fp, fn, tn } = v.raw.benchmark;
  const rate = (n, d) => ((n * 100) / d).toFixed(1) + "%";
  return (
    <>
      <section className="panel rules">
        <h2>Detection library</h2>
        {Object.entries(v.raw.rules).map(
          ([code, [name, level, logic, next]]) => (
            <details key={code}>
              <summary>
                <span className="mono">{code}</span>
                <strong>{name}</strong>
                <b style={{ color: colours[levels.indexOf(level)] }}>{level}</b>
                <ChevronRight size={16} />
              </summary>
              <p>{logic}</p>
              <p>{next}</p>
              <small>
                {v.alerts.filter((a) => a.rule === code).length} alerts in view
              </small>
            </details>
          ),
        )}
      </section>
      <section className="panel rules">
        <h2>Sign-in rule evaluation</h2>
        <p>
          ID-01 was tested on {tp + fp + tn + fn} labelled, fictional sign-in
          sequences. These results only describe this exercise.
        </p>
        <div className="bench">
          {[
            ["Precision", rate(tp, tp + fp)],
            ["Recall", rate(tp, tp + fn)],
            ["False alarms", fp],
            ["Missed cases", fn],
          ].map(([label, n]) => (
            <div key={label}>
              <small>{label}</small>
              <strong>{n}</strong>
            </div>
          ))}
        </div>
        <p>
          {tp} incidents were flagged correctly and {tn} legitimate sequences
          passed. Repeated typing errors can trigger this rule. Fewer than five
          failures can go undetected.
        </p>
      </section>
    </>
  );
}

function Dashboard({ data, load }) {
  const [local, setLocal] = useState(() => {
    if (!demo) return null;
    const s = initial();
    return s.audit.length || s.step ? s : seeded(data);
  });
  const [page, go] = useState("Overview"),
    [campus, focus] = useState("All campuses"),
    [period, range] = useState("Last 24 hours");
  const [query, search] = useState(""),
    [filter, choose] = useState(""),
    [current, inspect] = useState(null),
    [modal, show] = useState(null);
  const [playing, play] = useState(false),
    [menu, toggle] = useState(false),
    [message, tell] = useState(""),
    [err, warn] = useState("");
  const user = demo ? demoUser : data.user,
    step = local?.step ?? 0;
  const v = scope(data, step, campus, parseInt(period.split(" ")[1]), local);
  const overview = page === "Overview",
    controls = !["Audit trail"].includes(page);
  const unread = v.active.length;
  const done = step >= 24;
  function jump(tab, f = "") {
    go(tab);
    search("");
    choose(f);
    toggle(false);
    window.scrollTo(0, 0);
  }
  function next() {
    setLocal((s) => ({ ...s, step: Math.min(24, s.step + 1) }));
  }
  function close() {
    show(null);
    warn("");
  }
  useEffect(() => {
    if (!demo) return;
    try {
      localStorage.setItem(key, JSON.stringify(local));
    } catch {
      tell("Browser storage unavailable. Progress will last until reload.");
    }
  }, [local]);
  useEffect(() => {
    if (!playing || done || modal || current) return;
    const id = setInterval(next, 7000);
    return () => clearInterval(id);
  }, [playing, done, modal, current]);
  useEffect(() => {
    if (done) play(false);
  }, [done]);
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => tell(""), 3800);
    return () => clearTimeout(timer);
  }, [message]);
  useEffect(() => {
    const hide = (e) => {
      if (e.key === "Escape") toggle(false);
    };
    document.addEventListener("keydown", hide);
    return () => document.removeEventListener("keydown", hide);
  }, []);
  async function save(a, edit) {
    if (demo) setLocal(update(local, a.id, edit, user.name, a.status, v.end));
    else {
      await api("cases/" + encodeURIComponent(a.id), edit);
      await load();
    }
    tell(a.id + " saved to the audit trail.");
  }
  async function report(a) {
    try {
      await (await import("./report.js")).download(v, a, demo);
      tell("PDF report prepared.");
    } catch {
      tell("Unable to generate the report. Reload and try again.");
    }
  }
  async function importData(e) {
    const file = e.target.files[0];
    if (!file) return;
    try {
      if (file.size > 524288) throw Error("Choose a JSON file under 512 KB.");
      const result = await api("events", JSON.parse(await file.text()));
      await load();
      close();
      tell(result.count + " new alerts detected.");
    } catch (ex) {
      warn(ex.message);
    }
  }
  const props = {
    v,
    jump,
    inspect: (id) => inspect(v.all.find((a) => a.id === id)),
    query,
    setQuery: search,
    filter,
    setFilter: choose,
  };
  const guides = () => {
    toggle(false);
    show("Guide");
  };
  return (
    <div className="layout">
      {menu && (
        <button
          className="overlay"
          aria-label="Dismiss menu"
          onClick={() => toggle(false)}
        />
      )}
      <aside className={menu ? "shown" : ""}>
        {brand}
        <small className="navtitle">Workspace</small>
        <nav>
          {Object.entries(tabs).map(([name, Icon]) => (
            <button
              key={name}
              onClick={() => jump(name)}
              aria-current={page === name ? "page" : undefined}
            >
              <Icon size={18} />
              {name}
              {name === "Alerts" && <em>{unread}</em>}
            </button>
          ))}
        </nav>
        <div className="spacer" />
        <div className="bottom">
          <button onClick={guides}>
            <BookOpen size={17} />
            Lab guide
          </button>
          <a href={repo} target="_blank" rel="noreferrer">
            <ExternalLink size={17} />
            View source
          </a>
          {demo ? (
            <a href="https://tumelo-mbuyazi.github.io/Websites/">
              <ArrowUpRight size={17} />
              Portfolio
            </a>
          ) : (
            <button
              onClick={async () => {
                try {
                  await api("logout", {});
                  await load();
                } catch (e) {
                  tell(e.message);
                }
              }}
            >
              <LogOut size={17} />
              Sign out
            </button>
          )}
        </div>
        <div className="identity">
          <span>{demo ? "DA" : user.name.slice(0, 2).toUpperCase()}</span>
          <div>
            <strong>{user.name}</strong>
            <small>{demo ? "Browser sandbox" : user.role}</small>
          </div>
        </div>
      </aside>
      <div className="workspace">
        <header>
          <button
            className="plain menu"
            aria-label="Open navigation"
            onClick={() => toggle(true)}
          >
            <Menu size={22} />
          </button>
          <div className="crumb">
            <Network size={17} />
            Campus SOC <ChevronRight size={14} />
            <b>{page}</b>
          </div>
          <div className="mobilebrand">{brand}</div>
          <div className="spacer" />
          {demo ? (
            <div className="replay">
              <button className="plain sim" onClick={guides}>
                <i className={playing ? "live" : ""} />
                Simulation
              </button>
              {!done && (
                <button
                  className="plain"
                  title={
                    playing ? "Pause replay" : "Play one batch every 7 seconds"
                  }
                  aria-label={playing ? "Pause replay" : "Play replay"}
                  onClick={() => play(!playing)}
                >
                  {playing ? <Pause size={16} /> : <Play size={16} />}
                </button>
              )}
              {!done && (
                <button
                  className="plain skip"
                  title="Next batch"
                  aria-label="Next batch"
                  onClick={next}
                >
                  <FastForward size={16} />
                </button>
              )}
              <button
                className="plain"
                title="Reset exercise"
                aria-label="Reset exercise"
                onClick={() => show("Reset exercise")}
              >
                <RotateCcw size={16} />
                {done ? "Reset" : ""}
              </button>
            </div>
          ) : (
            <span className="sim">
              <i className="live" />
              Local lab
            </span>
          )}
          <span className="time">{clock(v.end)} SAST</span>
        </header>
        <main>
          <div className="heading">
            <div>
              <h1>{overview ? "Security overview" : page}</h1>
              <p>
                {date(v.end)} <span>·</span>{" "}
                {demo ? "Simulated campus data" : "Local event store"}
                {demo && step > 0 ? " · Batch " + step + "/24" : ""}
              </p>
            </div>
            <div className="tools">
              {controls && (
                <>
                  <Select
                    label="Campus"
                    value={campus}
                    onChange={focus}
                    options={["All campuses", ...campusNames]}
                    icon={<MapPin size={15} />}
                  />
                  <Select
                    label="Time range"
                    value={period}
                    onChange={range}
                    options={["Last 24 hours", "Last 6 hours", "Last 1 hour"]}
                    icon={<Clock3 size={15} />}
                  />
                </>
              )}
              {["Overview", "Alerts"].includes(page) && (
                <button
                  className="primary"
                  onClick={() => report()}
                  title="Export a summary for this time range and campus"
                >
                  <FileDown size={16} />
                  Export PDF
                </button>
              )}
              {page === "Event log" && user.role === "admin" && (
                <button
                  className="primary"
                  onClick={() => show("Import events")}
                >
                  <Upload size={16} />
                  Import JSON
                </button>
              )}
            </div>
          </div>
          {overview ? (
            <>
              <Metrics v={v} jump={jump} />
              <Charts v={v} jump={jump} />
              <Table {...props} peek kind="Alerts" />
            </>
          ) : page === "Detection rules" ? (
            <Rules v={v} />
          ) : (
            <Table key={page} {...props} kind={page} />
          )}
          <footer>
            CyberShield &nbsp; / &nbsp;{" "}
            {demo
              ? "Fictional data · Progress saved in this browser"
              : "Local training environment"}
            <a href={repo}>
              Tumelo Mbuyazi <ArrowUpRight size={13} />
            </a>
          </footer>
        </main>
      </div>
      {current && (
        <Incident
          key={current.id}
          v={v}
          alert={current}
          close={() => inspect(null)}
          save={save}
          report={report}
          viewer={user.role === "viewer"}
        />
      )}
      {modal && (
        <Dialog
          title={modal === "Guide" ? "Investigate your first alert" : modal}
          close={close}
        >
          {modal === "Guide" ? (
            <>
              <p>
                Monitor Mbombela and Siyabuswa in a two-campus training lab. The
                campus model comes from{" "}
                <a href="https://tumelo-mbuyazi.github.io/Websites/LabWorks/">
                  LabWorks
                </a>
                .
              </p>
              <ol>
                <li>
                  Open a critical sign-in alert. Compare the source, account and
                  timestamps in its evidence.
                </li>
                <li>
                  Decide what needs checking. Add a note, save your decision and
                  review the audit trail.
                </li>
                <li>Reopen the case and download its PDF for handover.</li>
              </ol>
              {demo ? (
                <p>
                  Play advances three simulated minutes every seven seconds for
                  24 batches. Changes stay in this browser. Reset restores the
                  original exercise. Use fictional details only.
                </p>
              ) : (
                <p>
                  The dashboard refreshes every five seconds. Viewers have
                  read-only access. Admins can import batches in the event log.
                </p>
              )}
              <button
                className="primary"
                onClick={() => {
                  close();
                  jump("Alerts", "Critical");
                }}
              >
                Review critical alerts <ChevronRight size={16} />
              </button>
            </>
          ) : modal === "Reset exercise" ? (
            <>
              <p>
                This clears your demo decisions and notes in this browser and
                returns to the original 24-hour dataset.
              </p>
              <button
                className="primary"
                onClick={() => {
                  play(false);
                  setLocal(seeded(data));
                  range("Last 24 hours");
                  focus("All campuses");
                  jump("Overview");
                  close();
                }}
              >
                Reset demo
              </button>
            </>
          ) : (
            <>
              <p>
                Select a JSON batch of up to 500 fictional events from the last
                24 hours. See the{" "}
                <a href={repo + "#importing-events"}>import format</a>.
              </p>
              <input
                aria-label="Event file"
                type="file"
                accept=".json"
                onChange={importData}
              />
              {err && <p role="alert">{err}</p>}
            </>
          )}
        </Dialog>
      )}
      {message && (
        <div role="status" className="toast">
          {message}
        </div>
      )}
    </div>
  );
}
function App() {
  const [data, set] = useState(null),
    [login, ask] = useState(false),
    [error, warn] = useState("");
  const last = useRef(0);
  async function load() {
    const n = ++last.current;
    try {
      const snapshot = demo
        ? await (await fetch("./demo.json")).json()
        : await api("state");
      if (last.current === n) {
        set(snapshot);
        ask(false);
        warn("");
      }
    } catch (e) {
      if (n !== last.current) return;
      if (e.code === 401) {
        set(null);
        ask(true);
        warn("");
      } else warn("Could not refresh campus records. Check your connection.");
    }
  }
  useEffect(() => {
    load();
    if (!demo) {
      const timer = setInterval(() => {
        if (!login) load();
      }, 5000);
      return () => clearInterval(timer);
    }
  }, [login]);
  if (login) return <Login load={load} />;
  return (
    <>
      {error && (
        <div role="alert" className="toast">
          {error} <button onClick={load}>Retry</button>
        </div>
      )}
      {data ? (
        <Dashboard data={data} load={load} />
      ) : (
        <p className="loading">Loading CyberShield…</p>
      )}
    </>
  );
}
createRoot(document.querySelector("#root")).render(<App />);
