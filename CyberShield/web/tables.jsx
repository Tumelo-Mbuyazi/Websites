import React, { useState, useEffect, useRef } from "react";
import {
  ChevronRight,
  ArrowRight,
  ChevronLeft,
  X,
  Search,
  FileDown,
  Check,
  ListFilter,
} from "lucide-react";
import {
  levels,
  colours,
  clock,
  date,
  fmt,
  at,
  open,
  match,
  detail,
  statuses,
} from "./model.js";

export function Select({ label, value, options, onChange, icon }) {
  return (
    <label className="select">
      {icon}
      <select
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        {options.map((x) => (
          <option key={x}>{x}</option>
        ))}
      </select>
      <ChevronRight size={14} />
    </label>
  );
}
function Status({ value }) {
  return (
    <span className={"status s" + statuses.indexOf(value)}>
      <i />
      {value}
    </span>
  );
}
function Badge({ level }) {
  return (
    <span
      className="badge"
      style={{ "--shade": colours[levels.indexOf(level)] }}
    >
      <i />
      {level}
    </span>
  );
}
function Time({ ts }) {
  return (
    <time title={at(ts)}>
      {clock(ts, true)}
      <small>{date(ts).slice(0, 6)}</small>
    </time>
  );
}
const perPage = 12;
export function Table({
  v,
  kind,
  peek,
  jump,
  inspect,
  query,
  setQuery,
  filter,
  setFilter,
}) {
  const [idx, set] = useState(0);
  const event = kind === "Event log";
  const audit = kind === "Audit trail";
  const data = audit ? v.history : event ? v.events : v.alerts;
  const rows = peek
    ? data.slice(0, 5)
    : data.filter((a) => {
        if (audit)
          return [a.ref, a.note, a.action, a.actor]
            .join(" ")
            .toLowerCase()
            .includes(query.trim().toLowerCase());
        if (!match(a, query)) return false;
        if (!filter || filter.startsWith("All")) return true;
        if (event) return filter === a.kind;
        if (filter === "Open") return open(a);
        if (levels.includes(filter)) return a.level === filter && open(a);
        return a.status === filter;
      });
  const last = Math.max(0, Math.ceil(rows.length / perPage) - 1),
    page = Math.min(idx, last);
  useEffect(() => set(0), [query, filter, v.campus, v.hours]);
  const headers = event
    ? ["Time", "Event", "Campus", "Source IP", "Destination", "Details"]
    : audit
      ? ["Time", "Actor", "Action", "Reference", "Note"]
      : ["Severity", "Detection", "Campus", "Source IP", "Status", "Time", ""];
  const options = event
    ? ["All events", ...new Set(v.raw.events.map((e) => e.kind))]
    : ["All alerts", "Open", ...levels, ...statuses];
  return (
    <section className="panel data">
      <div className="row tablehead">
        <h2>
          {peek
            ? "Recent alerts"
            : kind === "Alerts"
              ? "Alert queue"
              : event
                ? "Recorded events"
                : "Analyst activity"}
          {!peek && <small className="count">{fmt(rows.length)}</small>}
        </h2>
        {peek ? (
          <button className="plain accent" onClick={() => jump("Alerts")}>
            View all alerts <ArrowRight size={15} />
          </button>
        ) : (
          <div className="tools">
            <label className="search">
              <Search size={16} />
              <input
                aria-label="Search records"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={
                  audit ? "Search history" : "Search IP, host, user…"
                }
              />
            </label>
            {!audit && (
              <Select
                label="Filter records"
                value={filter || options[0]}
                options={options}
                onChange={setFilter}
                icon={<ListFilter size={15} />}
              />
            )}
          </div>
        )}
      </div>
      {!peek && levels.includes(filter) && (
        <p className="subline">
          Showing open {filter.toLowerCase()} alerts only.
        </p>
      )}
      <div className="scroll">
        <table className={audit ? "audit" : event ? "event" : "alerts"}>
          <thead>
            <tr>
              {headers.map((h) => (
                <th key={h}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.slice(page * perPage, (page + 1) * perPage).map((a, i) =>
              audit ? (
                <tr key={i}>
                  <td>{at(a.ts)}</td>
                  <td>{a.actor}</td>
                  <td>{a.action}</td>
                  <td>
                    {v.all.some((x) => x.id === a.ref) ? (
                      <button
                        className="plain accent"
                        onClick={() => inspect(a.ref)}
                      >
                        {a.ref}
                      </button>
                    ) : (
                      a.ref || "—"
                    )}
                  </td>
                  <td>{a.note || "—"}</td>
                </tr>
              ) : event ? (
                <tr key={a.id}>
                  <td>
                    <Time ts={a.ts} />
                  </td>
                  <td>
                    <strong>{a.kind}</strong>
                    <small>#{a.id}</small>
                  </td>
                  <td>{a.campus}</td>
                  <td className="mono">{a.src}</td>
                  <td>{a.host}</td>
                  <td>{detail(a)}</td>
                </tr>
              ) : (
                <tr key={a.id} onClick={() => inspect(a.id)}>
                  <td>
                    <Badge level={a.level} />
                  </td>
                  <td>
                    <button
                      className="plain title"
                      onClick={(e) => {
                        e.stopPropagation();
                        inspect(a.id);
                      }}
                    >
                      {a.title}
                    </button>
                    <small>
                      {a.id} · {a.host}
                    </small>
                  </td>
                  <td>{a.campus}</td>
                  <td className="mono">{a.src}</td>
                  <td>
                    <Status value={a.status} />
                  </td>
                  <td>
                    <Time ts={a.ts} />
                  </td>
                  <td>
                    <ChevronRight size={16} />
                  </td>
                </tr>
              ),
            )}
          </tbody>
        </table>
      </div>
      {!rows.length && (
        <p className="empty">
          No matching records.
          {(query || filter) && (
            <button
              className="plain accent"
              onClick={() => {
                setQuery("");
                setFilter("");
              }}
            >
              Clear search and filter
            </button>
          )}
        </p>
      )}
      {!peek && rows.length > 0 && (
        <div className="page">
          <span>
            {page * perPage + 1}–{Math.min(rows.length, (page + 1) * perPage)}{" "}
            of {fmt(rows.length)}
          </span>
          <button
            disabled={page === 0}
            onClick={() => set(page - 1)}
            aria-label="Previous page"
          >
            <ChevronLeft size={15} />
          </button>
          <button
            disabled={page === last}
            onClick={() => set(page + 1)}
            aria-label="Next page"
          >
            <ChevronRight size={15} />
          </button>
        </div>
      )}
    </section>
  );
}
export function Dialog({ title, close, children, drawer = false }) {
  const ref = useRef(null);
  useEffect(() => {
    let d = ref.current;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      aria-label={title}
      ref={ref}
      className={drawer ? "drawer" : ""}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="modal">
        <div className="row dialoghead">
          <h2>{title}</h2>
          <button aria-label="Close" className="plain" onClick={close}>
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
export function Incident({ v, alert: a, close, save, report, viewer }) {
  const [status, set] = useState(a.status),
    [note, write] = useState(""),
    [error, warn] = useState(""),
    [busy, working] = useState(false);
  const evidence = v.raw.events.filter((e) => a.evidence.includes(e.id));
  const history = v.history.filter((h) => h.ref === a.id);
  async function action(e) {
    e.preventDefault();
    working(true);
    try {
      await save(a, { status, note, version: a.version });
      close();
    } catch (err) {
      warn(err.message);
    } finally {
      working(false);
    }
  }
  return (
    <Dialog title={"Investigation · " + a.id} close={close} drawer>
      <div className="row">
        <Badge level={a.level} />
        <Status value={a.status} />
      </div>
      <h1>{a.title}</h1>
      <p>{a.reason}</p>
      <dl>
        {[
          ["Campus", a.campus],
          ["Account", a.user],
          ["Source IP", a.src],
          ["Destination", a.host],
          ["Rule", a.rule],
          ["Owner", a.owner],
        ].map(([k, t]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{t}</dd>
          </div>
        ))}
      </dl>
      <h3>Evidence · {date(a.ts)}</h3>
      <div className="evidence">
        {evidence.map((e) => (
          <div key={e.id}>
            <span className="mono">{clock(e.ts, true)}</span>
            <strong>{e.kind}</strong>
            <small>#{e.id}</small>
          </div>
        ))}
      </div>
      <div className="hint">
        <b>Suggested review</b>
        <p>{a.next}</p>
      </div>
      {history.length > 0 && (
        <>
          <h3>Case history</h3>
          {history.map((h, i) => (
            <div className="entry" key={i}>
              <small>
                {at(h.ts)} · {h.actor}
              </small>
              <b>{h.action}</b>
              <p>{h.note}</p>
            </div>
          ))}
        </>
      )}
      {!viewer && (
        <form onSubmit={action}>
          <h3>Analyst decision</h3>
          <Select
            label="Case status"
            value={status}
            options={statuses}
            onChange={set}
          />
          <textarea
            aria-label="Investigation note"
            value={note}
            onChange={(e) => write(e.target.value)}
            placeholder="Record what you checked and what should happen next. Use fictional details only."
            maxLength={1200}
          />
          {error && <p role="alert">{error}</p>}
          <button className="primary" disabled={busy}>
            <Check size={16} />
            Save decision
          </button>
        </form>
      )}
      <button className="wide" onClick={() => report(a)}>
        <FileDown size={16} />
        Download incident PDF
      </button>
    </Dialog>
  );
}
