"use client";

import { useId, useLayoutEffect, useEffect, useRef, useState } from "react";

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * The dawn sky. The sun climbs an arc with one stop per class session, so a glance tells how far
 * the course has come. Drawn at the real pixel size of its box (never stretched).
 *
 * @param stops    [{ title, sub }]
 * @param progress 0..1 position of the sun on the arc
 * @param arc      (w, h, narrow) => { x0, x1, rise, ground, sun, glow } optional overrides
 */
export default function Horizon({ stops = [], progress = 0, arc, className = "", style, children, showLabels = true, initialWidth = 1100, initialHeight = 292 }) {
  const box = useRef(null);
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const [size, setSize] = useState([initialWidth, initialHeight]);

  useIsoLayoutEffect(() => {
    const el = box.current;
    if (!el) return undefined;
    const measure = () => setSize((old) => (old[0] === el.clientWidth && old[1] === el.clientHeight ? old : [el.clientWidth, el.clientHeight]));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const [w, h] = size;
  const narrow = w < 640;
  const o = {
    x0: narrow ? 52 : w * 0.44,
    x1: narrow ? w - 52 : w - 70,
    rise: narrow ? 66 : h * 0.48,
    ground: narrow ? 46 : 66,
    sun: narrow ? 12 : 17,
    glow: narrow ? 36 : 50,
    ...(arc ? arc(w, h, narrow) : {}),
  };
  const p = Math.max(0, Math.min(1, progress));
  const yb = h - o.ground;
  // Rounded so the server and the browser print identical attributes.
  const at = (t) => [o.x0 + (o.x1 - o.x0) * t, yb - 3 - Math.sin(Math.PI * t * 0.5) * o.rise].map((v) => Math.round(v * 10) / 10);
  const line = (to) => {
    let d = "";
    for (let i = 0; i <= 40; i += 1) {
      const [x, y] = at((i / 40) * to);
      d += `${i ? "L" : "M"}${x} ${y}`;
    }
    return d;
  };
  const [sx, sy] = at(p);
  const n = stops.length;
  const tOf = (i) => (n > 1 ? i / (n - 1) : 0);
  const near = (t) => Math.abs(t - p) < 0.02;
  const r1 = (v) => Math.round(v * 10) / 10;

  return (
    <div ref={box} className={`k-sky ${className}`} style={style}>
      <svg className="k-arc" width={w} height={h} viewBox={`0 0 ${w} ${h}`} fill="none" aria-hidden>
        <defs>
          <radialGradient id={id}>
            <stop offset="0" stopColor="#FFE6A8" stopOpacity=".75" />
            <stop offset="1" stopColor="#FFD27A" stopOpacity="0" />
          </radialGradient>
        </defs>
        <path d={line(1)} stroke="#fff" strokeOpacity=".35" strokeWidth="2" strokeDasharray="3 7" strokeLinecap="round" />
        {p > 0 && <path d={line(p)} stroke="#FFE1A0" strokeWidth="3" strokeLinecap="round" />}
        <circle cx={sx} cy={sy} r={o.glow} fill={`url(#${id})`} />
        <circle cx={sx} cy={sy} r={o.sun} fill="#FFE3A0" />
        {stops.map((s, i) => {
          const t = tOf(i);
          if (near(t)) return null;
          const [x, y] = at(t);
          return t < p ? <circle key={i} cx={x} cy={y} r="7" fill="#FFE1A0" /> : <circle key={i} cx={x} cy={y} r="7" fill="#24397F" stroke="#fff" strokeWidth="2" />;
        })}
        <path
          d={`M0 ${r1(yb + 12)} C ${r1(w * 0.2)} ${r1(yb - 10)}, ${r1(w * 0.42)} ${r1(yb + 26)}, ${r1(w * 0.62)} ${r1(yb + 8)} S ${r1(w * 0.9)} ${r1(yb - 4)}, ${w} ${r1(yb + 10)} L ${w} ${h} L 0 ${h} Z`}
          fill="#101E4B"
        />
      </svg>
      {showLabels &&
        stops.map((s, i) => {
          const [x, y] = at(tOf(i));
          // On phones only the current and next stops keep their second line, so labels never collide.
          return (
            <div key={i} className="k-stop" style={{ left: x, top: y + (near(tOf(i)) ? Math.max(narrow ? 20 : 28, o.sun + 11) : narrow ? 14 : 20), ...(narrow ? { width: 84, marginLeft: -42 } : {}) }}>
              <b>{narrow && s.short ? s.short : s.title}</b>
              {s.sub && <span style={{ opacity: 0.92, whiteSpace: "nowrap" }}>{narrow && s.shortSub !== undefined ? s.shortSub : s.sub}</span>}
            </div>
          );
        })}
      {children}
    </div>
  );
}
