// Shows what the customer lookup found: a "returning customer" note, or a list of matching customers/vehicles to tap.
export default function CustomerHint({ lookup }) {
  const { choices, notice, describe, pick, dismiss } = lookup;
  if (!notice && !choices.length) return null;
  return (
    <div className="space-y-2">
      {notice && (
        <div role="status" className="flex items-start justify-between gap-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 p-3 text-sm">
          <div><b>Returning customer: {notice.name}.</b> Details filled in from earlier visits ({notice.text}). Check them and change anything that is different.</div>
          <button type="button" onClick={dismiss} aria-label="Hide" className="font-bold text-xs tracking-wider">✕</button>
        </div>
      )}
      {choices.length > 0 && (
        <div className="rounded-lg border border-primary/50 bg-white overflow-hidden">
          <div className="px-3 py-2 text-[11px] font-semibold tracking-widest text-muted-foreground bg-muted flex justify-between">
            <span>{choices.source === "mobile" ? "THIS NUMBER HAS SEVERAL VEHICLES: TAP ONE" : "MATCHING VEHICLES: TAP ONE"}</span>
            <button type="button" onClick={dismiss} className="font-bold">NONE OF THESE</button>
          </div>
          <ul className="divide-y divide-border max-h-56 overflow-y-auto">
            {choices.map((p) => (
              <li key={p.vehicle_number + p.mobile}>
                <button type="button" onClick={() => pick(p)} className="w-full text-left px-3 py-2.5 hover:bg-muted">
                  <div className="font-semibold">{p.vehicle_number || "No vehicle number"} <span className="font-normal text-muted-foreground">· {p.name || "no name"}{p.mobile ? ` · ${p.mobile}` : ""}</span></div>
                  <div className="text-xs text-muted-foreground">{[p.vehicle_type, p.model].filter(Boolean).join(" · ")}{(p.vehicle_type || p.model) ? " · " : ""}{describe(p)}</div>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
