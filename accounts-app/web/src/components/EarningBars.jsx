import { useState } from "react";
import { fmtDate, money } from "../lib/format.js";

const niceMax = (n) => { if (n <= 4) return 4; const p = 10 ** Math.floor(Math.log10(n)); return [1, 2, 2.5, 5, 10].find((x) => x * p >= n) * p; };

export default function EarningBars({ daily, today, title = "DAILY EARNING", suffix = "this month" }) {
  const [hover, setHover] = useState(null);
  const max = niceMax(Math.max(...daily.map((d) => d.earning), 1));
  const W = 960, H = 220, padL = 52, padB = 26, padT = 14;
  const plotW = W - padL - 6, plotH = H - padB - padT, bw = plotW / daily.length;
  const total = daily.reduce((a, d) => a + d.earning, 0);
  const shown = hover != null ? daily[hover] : null;
  return (
    <div className="bg-card rounded-2xl shadow-card border border-border p-6">
      <h2 className="text-xs font-semibold tracking-widest text-muted-foreground">{title}</h2>
      <p className="font-semibold mt-1 mb-3" aria-live="polite">{shown ? `${fmtDate(shown.date)} · ${money(shown.earning)}` : `${money(total)} ${suffix}`}</p>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label="Daily earning bars" onMouseLeave={() => setHover(null)}>
        {[0, 0.5, 1].map((t) => {
          const y = padT + plotH * (1 - t);
          return <g key={t}><line x1={padL} x2={W} y1={y} y2={y} stroke="currentColor" opacity="0.1" /><text x={padL - 6} y={y + 4} textAnchor="end" fontSize="11" fill="currentColor" opacity="0.6">{money(max * t)}</text></g>;
        })}
        {daily.map((d, i) => {
          const h = (d.earning / max) * plotH;
          return (
            <g key={d.date} onMouseEnter={() => setHover(i)}>
              <rect x={padL + i * bw} y={padT} width={bw} height={plotH} fill="transparent" />
              <rect x={padL + i * bw + 2} y={padT + plotH - h} width={Math.max(bw - 4, 1)} height={h} rx="2" className={d.date > today ? "fill-muted" : "fill-primary"} opacity={hover == null || hover === i ? 1 : 0.5} />
              {(i === 0 || (i + 1) % 5 === 0) && <text x={padL + i * bw + bw / 2} y={H - 8} textAnchor="middle" fontSize="11" fill="currentColor" opacity="0.6">{+d.date.slice(8)}</text>}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
