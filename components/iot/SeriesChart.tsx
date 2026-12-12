"use client";

import { useEffect, useMemo, useRef, useState } from "react";

export type Point = { t: number; v: number; lo: number; hi: number };
type RangeKey = "24h" | "7d" | "30d" | "1y";

const LINE = "#2A7BEF"; // brand blue — validated ≥3:1 on white
const BUCKET_MS: Record<RangeKey, number> = { "24h": 300_000, "7d": 3_600_000, "30d": 10_800_000, "1y": 86_400_000 };
const TZ = "Africa/Nairobi";

function fmtTime(t: number, range: RangeKey, long = false) {
  const d = new Date(t);
  const o: Intl.DateTimeFormatOptions =
    range === "24h"
      ? { hour: "2-digit", minute: "2-digit", hour12: false, ...(long ? { weekday: "short", day: "numeric", month: "short" } : {}) }
      : range === "7d"
        ? long
          ? { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false }
          : { weekday: "short", day: "numeric" }
        : range === "30d"
          ? long
            ? { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false }
            : { day: "numeric", month: "short" }
          : long
            ? { day: "numeric", month: "short", year: "numeric" }
            : { month: "short" };
  return d.toLocaleString("en-KE", { timeZone: TZ, ...o });
}

function niceTicks(lo: number, hi: number, count = 4): number[] {
  const span = hi - lo || Math.abs(hi) || 1;
  const raw = span / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => span / s <= count) ?? 10 * mag;
  const out: number[] = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) out.push(+v.toFixed(10));
  return out;
}

export default function SeriesChart({
  points,
  range,
  label,
  unit,
  decimals,
  alertMin,
  alertMax,
}: {
  points: Point[];
  range: RangeKey;
  label: string;
  unit: string;
  decimals: number;
  alertMin: number | null;
  alertMax: number | null;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(640);
  const [hover, setHover] = useState<number | null>(null);
  const H = 230;
  const pad = { l: 46, r: 16, t: 14, b: 28 };

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(260, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const fmt = (v: number) =>
    `${v.toLocaleString("en-KE", { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}${unit ? ` ${unit}` : ""}`;

  const geo = useMemo(() => {
    if (points.length === 0) return null;
    const t0 = points[0].t;
    const t1 = Math.max(points[points.length - 1].t, t0 + BUCKET_MS[range]);
    let lo = Math.min(...points.map((p) => p.lo));
    let hi = Math.max(...points.map((p) => p.hi));
    for (const lim of [alertMin, alertMax]) if (lim !== null) { lo = Math.min(lo, lim); hi = Math.max(hi, lim); }
    const padY = (hi - lo || Math.abs(hi) || 1) * 0.1;
    lo -= padY;
    hi += padY;
    const ticks = niceTicks(lo, hi);
    lo = Math.min(lo, ticks[0]);
    hi = Math.max(hi, ticks[ticks.length - 1]);
    const iw = w - pad.l - pad.r;
    const ih = H - pad.t - pad.b;
    const x = (t: number) => pad.l + ((t - t0) / (t1 - t0 || 1)) * iw;
    const y = (v: number) => pad.t + (1 - (v - lo) / (hi - lo || 1)) * ih;

    // Break the line where data is missing (device offline) instead of bridging it.
    const gap = BUCKET_MS[range] * 3;
    const runs: Point[][] = [];
    for (const p of points) {
      const run = runs[runs.length - 1];
      if (run && p.t - run[run.length - 1].t <= gap) run.push(p);
      else runs.push([p]);
    }
    const line = runs
      .map((r) => r.map((p, i) => `${i ? "L" : "M"}${x(p.t).toFixed(1)},${y(p.v).toFixed(1)}`).join(""))
      .join("");
    const band = runs
      .filter((r) => r.length > 1)
      .map(
        (r) =>
          r.map((p, i) => `${i ? "L" : "M"}${x(p.t).toFixed(1)},${y(p.hi).toFixed(1)}`).join("") +
          [...r].reverse().map((p) => `L${x(p.t).toFixed(1)},${y(p.lo).toFixed(1)}`).join("") +
          "Z",
      )
      .join("");
    // Time ticks on round Nairobi hours / days (EAT is UTC+3, no DST).
    const maxTicks = Math.max(2, Math.min(6, Math.floor(iw / 110)));
    const H1 = 3_600_000;
    const steps = [H1, 2 * H1, 3 * H1, 6 * H1, 12 * H1, 24 * H1, 48 * H1, 7 * 24 * H1, 14 * 24 * H1, 30 * 24 * H1, 61 * 24 * H1];
    const step = steps.find((st) => (t1 - t0) / st <= maxTicks) ?? steps[steps.length - 1];
    const off = 3 * H1;
    const xTicks: number[] = [];
    for (let t = Math.ceil((t0 + off) / step) * step - off; t <= t1; t += step) xTicks.push(t);
    return { x, y, ticks, xTicks, xStep: step, line, band, iw, singles: runs.filter((r) => r.length === 1).map((r) => r[0]) };
  }, [points, range, w, alertMin, alertMax, pad.l, pad.r, pad.t, pad.b]);

  if (!geo) {
    return <div className="iot-chart iot-chart--empty">No readings in this period yet.</div>;
  }

  const hp = hover !== null ? points[hover] : null;
  const onMove = (e: React.PointerEvent<SVGRectElement>) => {
    const r = (e.currentTarget as SVGRectElement).getBoundingClientRect();
    const px = e.clientX - r.left + pad.l;
    let best = 0;
    let bd = Infinity;
    points.forEach((p, i) => {
      const d = Math.abs(geo.x(p.t) - px);
      if (d < bd) { bd = d; best = i; }
    });
    setHover(best);
  };

  const refs = [
    alertMax !== null ? { v: alertMax, name: "Max" } : null,
    alertMin !== null ? { v: alertMin, name: "Min" } : null,
  ].filter((r): r is { v: number; name: string } => r !== null);

  return (
    <div className="iot-chart" ref={wrap}>
      <svg width={w} height={H} role="img" aria-label={`${label} over the last ${range}`}>
        {/* recessive grid + y axis */}
        {geo.ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={w - pad.r} y1={geo.y(t)} y2={geo.y(t)} stroke="#eef2f7" />
            <text x={pad.l - 8} y={geo.y(t) + 4} textAnchor="end" className="iot-chart__axis">
              {t.toLocaleString("en-KE", { maximumFractionDigits: 2 })}
            </text>
          </g>
        ))}
        {geo.xTicks.map((t) => (
          <text
            key={t}
            x={geo.x(t)}
            y={H - 8}
            textAnchor={geo.x(t) < pad.l + 30 ? "start" : geo.x(t) > w - pad.r - 30 ? "end" : "middle"}
            className="iot-chart__axis"
          >
            {geo.xStep < 86_400_000 ? fmtTime(t, "24h") : fmtTime(t, range === "24h" ? "7d" : range)}
          </text>
        ))}
        {/* alert limits: dashed reference lines, named at the end */}
        {refs.map((r) => (
          <g key={r.name}>
            <line
              x1={pad.l}
              x2={w - pad.r}
              y1={geo.y(r.v)}
              y2={geo.y(r.v)}
              stroke="#64748b"
              strokeWidth={1.5}
              strokeDasharray="6 4"
            />
            <text x={w - pad.r} y={geo.y(r.v) - 5} textAnchor="end" className="iot-chart__ref">
              {r.name} {fmt(r.v)}
            </text>
          </g>
        ))}
        {/* min–max band, then the average line */}
        <path d={geo.band} fill={LINE} opacity={0.12} />
        <path d={geo.line} fill="none" stroke={LINE} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        {geo.singles.map((p) => (
          <circle key={p.t} cx={geo.x(p.t)} cy={geo.y(p.v)} r={3} fill={LINE} />
        ))}
        {hp && (
          <g pointerEvents="none">
            <line x1={geo.x(hp.t)} x2={geo.x(hp.t)} y1={pad.t} y2={H - pad.b} stroke="#94a3b8" strokeWidth={1} />
            <circle cx={geo.x(hp.t)} cy={geo.y(hp.v)} r={5} fill={LINE} stroke="#fff" strokeWidth={2} />
          </g>
        )}
        <rect
          x={pad.l}
          y={pad.t}
          width={geo.iw}
          height={H - pad.t - pad.b}
          fill="transparent"
          onPointerMove={onMove}
          onPointerDown={onMove}
          onPointerLeave={() => setHover(null)}
        />
      </svg>
      {hp && (
        <div
          className="iot-tip"
          style={{ left: Math.min(Math.max(geo.x(hp.t), 70), w - 70), top: Math.max(geo.y(hp.v) - 12, 0) }}
        >
          <strong>{fmt(hp.v)}</strong>
          {hp.hi !== hp.lo && (
            <span>
              range {fmt(hp.lo)} – {fmt(hp.hi)}
            </span>
          )}
          <span>{fmtTime(hp.t, range, true)}</span>
        </div>
      )}
      <details className="iot-chart__table">
        <summary>Show as table</summary>
        <div className="iot-chart__scroll">
          <table className="data">
            <thead>
              <tr>
                <th>Time (Nairobi)</th>
                <th>Average</th>
                <th>Low</th>
                <th>High</th>
              </tr>
            </thead>
            <tbody>
              {[...points].reverse().slice(0, 200).map((p) => (
                <tr key={p.t}>
                  <td>{fmtTime(p.t, range, true)}</td>
                  <td>{fmt(p.v)}</td>
                  <td>{fmt(p.lo)}</td>
                  <td>{fmt(p.hi)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
