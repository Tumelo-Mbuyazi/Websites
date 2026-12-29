import React, { useState } from "react";
import {
  Activity,
  ShieldAlert,
  ScanEye,
  RadioTower,
  ArrowUpRight,
} from "lucide-react";
import {
  levels,
  colours,
  campusNames,
  campusColors,
  clock,
  fmt,
  series,
} from "./model.js";

function path(values, w, h, max) {
  const dx = w / (values.length - 1);
  return values
    .map((v, i) => {
      const y = h - (v / max) * h,
        x = dx * i;
      if (!i) return "M0," + y;
      const py = h - (values[i - 1] / max) * h;
      return "C" + [x - dx * 0.58, py, x - dx * 0.42, y, x, y].join(",");
    })
    .join(" ");
}
function Spark({ data, color }) {
  const points = path(data, 94, 31, Math.max(...data, 1));
  return (
    <svg
      className="spark"
      aria-hidden="true"
      viewBox="-2 -3 98 39"
      preserveAspectRatio="none"
    >
      <path d={points + " L94 35 H0 Z"} fill={color} opacity=".075" />
      <path
        d={points}
        fill="none"
        stroke={color}
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function Metrics({ v, jump }) {
  const stats = [
    ["Events logged", v.events, Activity, "#45e3bd", "Event log", ""],
    ["Open alerts", v.active, ShieldAlert, "#ffb45d", "Alerts", "Open"],
    [
      "Critical alerts",
      v.active.filter((x) => x.level === "Critical"),
      RadioTower,
      "#ff657d",
      "Alerts",
      "Critical",
    ],
    [
      "Investigating",
      v.alerts.filter((x) => x.status === "Investigating"),
      ScanEye,
      "#ab96ff",
      "Alerts",
      "Investigating",
    ],
  ];
  return (
    <section className="metrics">
      {stats.map(([label, rows, Icon, color, page, filter]) => (
        <button
          className="panel metric"
          key={label}
          onClick={() => jump(page, filter)}
        >
          <span>
            <Icon size={17} color={color} />
            {label}
          </span>
          <div>
            <strong>{fmt(rows.length)}</strong>
            <Spark color={color} data={series(rows, v.end, v.hours, 16)} />
          </div>
        </button>
      ))}
    </section>
  );
}
export function Charts({ v, jump }) {
  const [hover, set] = useState(null);
  const data = campusNames.map((name) => ({
    name,
    data: series(
      v.events.filter((x) => x.campus === name),
      v.end,
      v.hours,
    ),
  }));
  const max = Math.max(...data.flatMap((d) => d.data));
  const step = Math.max(
    1,
    Math.ceil(max / 4 / (max > 36 ? 10 : 1)) * (max > 36 ? 10 : 1),
  );
  const label = (i) => clock(v.end - (24 - i) * v.hours * 150);
  const total = v.active.length;
  let angle = 0;
  return (
    <div className="charts">
      <section className="panel trend">
        <div className="row">
          <h2>Event activity</h2>
          <div className="legend">
            {data.map(({ name }, i) => (
              <span key={name}>
                <i style={{ background: campusColors[i] }} />
                {name}
              </span>
            ))}
          </div>
        </div>
        <div
          className="plot"
          onPointerMove={(e) => {
            let r = e.currentTarget.getBoundingClientRect();
            set(
              Math.max(
                0,
                Math.min(23, Math.round(((e.clientX - r.left) / r.width) * 23)),
              ),
            );
          }}
          onPointerLeave={() => set(null)}
        >
          {[0, 1, 2, 3, 4].map((x) => (
            <div className="gridline" key={x} style={{ bottom: x * 25 + "%" }}>
              <small>{x * step}</small>
            </div>
          ))}
          <svg
            viewBox="0 0 600 170"
            preserveAspectRatio="none"
            role="img"
            aria-label={
              "Events per " + v.hours * 2.5 + " minute interval by campus"
            }
          >
            {data.map(({ name, data }, i) => {
              const line = path(data, 600, 170, 4 * step),
                color = campusColors[i];
              return (
                <g key={name}>
                  <defs>
                    <linearGradient id={"area" + i} x1="0" x2="0" y1="0" y2="1">
                      <stop stopColor={color} stopOpacity=".26" />
                      <stop offset="1" stopColor={color} stopOpacity=".01" />
                    </linearGradient>
                  </defs>
                  <path
                    d={line + " L600 170 H0 Z"}
                    fill={"url(#area" + i + ")"}
                  />
                  <path
                    d={line}
                    stroke={color}
                    fill="none"
                    strokeWidth="2.3"
                    vectorEffect="non-scaling-stroke"
                  />
                </g>
              );
            })}
          </svg>
          <div className="ticks">
            {[0, 4, 8, 12, 16, 20, 24].map((x) => (
              <small key={x}>{label(x)}</small>
            ))}
          </div>
          {hover !== null && (
            <div className="cursor" style={{ left: (hover / 23) * 100 + "%" }}>
              <div className={"tooltip " + (hover > 12 ? "left" : "")}>
                <strong>
                  {label(hover)} – {label(hover + 1)} SAST
                </strong>
                {data.map(({ name, data }, i) => (
                  <div key={name} style={{ color: campusColors[i] }}>
                    {name} · {data[hover]}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>
      <section className="panel severity">
        <div className="row">
          <h2>Open alerts by severity</h2>
          <button
            className="plain"
            aria-label="See open alerts"
            onClick={() => jump("Alerts", "Open")}
          >
            <ArrowUpRight size={18} />
          </button>
        </div>
        <div className="ringarea">
          <div className="ring">
            <svg viewBox="0 0 120 120" aria-hidden="true">
              <circle
                cx="60"
                cy="60"
                r="51"
                stroke="#263140"
                strokeWidth="12"
                fill="none"
              />
              {v.stats.map((n, i) => {
                const arc = total ? (100 * n) / total : 0,
                  start = angle;
                angle += arc;
                return (
                  n > 0 && (
                    <circle
                      key={i}
                      cx="60"
                      cy="60"
                      r="51"
                      fill="none"
                      stroke={colours[i]}
                      strokeWidth="12"
                      pathLength="100"
                      strokeDasharray={Math.max(arc * 0.5, arc - 1.1) + " 100"}
                      strokeDashoffset={-start}
                      transform="rotate(-90 60 60)"
                    />
                  )
                );
              })}
            </svg>
            <div>
              <b>{total}</b>Open
            </div>
          </div>
          <div className="levels">
            {levels.map((l, i) => (
              <button key={l} onClick={() => jump("Alerts", l)}>
                <i style={{ background: colours[i] }} />
                {l}
                <b>{v.stats[i]}</b>
              </button>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
