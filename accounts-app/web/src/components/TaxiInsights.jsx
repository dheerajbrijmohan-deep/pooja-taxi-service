import { useMemo, useState } from "react";
import EarningBars from "./EarningBars.jsx";
import SharePie from "./SharePie.jsx";
import { money } from "../lib/format.js";

const last4 = (code) => code.slice(-4);
const round = (n) => Math.round(n * 100) / 100;
const sum = (a, f) => a.reduce((t, x) => t + f(x), 0);
const pct = (a, b) => (b > 0 ? Math.round((a / b) * 100) : 0);
const num = (n) => Math.round(n).toLocaleString("en-IN");
const DAYS_COLORS = { "Ran": "#2F7F79", "Leave": "#D9A441", "Driver not available": "#C87412", "Vehicle damage": "#8A5A44", "Vehicle under servicing": "#2F2F2F", "No entry": "#C9CED0" };
const MONEY_COLORS = { "Driver earning": "#C87412", "CNG": "#2F7F79", "Petrol": "#8A5A44", "Other expenses": "#9AA5A8", "Profit": "#2F2F2F" };
const FUEL_COLORS = { "CNG · owner paid": "#2F7F79", "CNG · driver paid": "#7FB8B3", "Petrol · owner paid": "#8A5A44", "Petrol · driver paid": "#C9A28F" };

const cardCls = "bg-card rounded-2xl shadow-card border border-border p-6";
const th = "text-left text-[11px] font-semibold tracking-widest text-muted-foreground px-2.5 py-3 whitespace-nowrap";
const td = "px-2.5 py-2.5 whitespace-nowrap";

function Mini({ label, value, sub, tone = "" }) {
  return (
    <div className="rounded-xl bg-muted/70 border border-border px-4 py-3">
      <div className="text-[11px] font-semibold tracking-widest text-muted-foreground">{label}</div>
      <div className={`font-display text-2xl font-bold ${tone}`}>{value}</div>
      {sub && <div className="text-xs text-muted-foreground">{sub}</div>}
    </div>
  );
}

// "Month at a glance" for managers and the owner: the whole fleet by default, or one car / one driver. Everything is worked out from the month's daily entries.
export default function TaxiInsights({ trips, vehicles, drivers, month, today }) {
  const [view, setView] = useState("all"); // all | car:ID | driver:ID
  const [kind, id] = view === "all" ? ["all", 0] : [view.split(":")[0], Number(view.split(":")[1])];

  const dim = new Date(Date.UTC(+month.slice(0, 4), +month.slice(5), 0)).getUTCDate();
  const elapsed = today.slice(0, 7) === month ? Number(today.slice(8)) : today.slice(0, 7) > month ? dim : 0;
  const dayList = useMemo(() => Array.from({ length: dim }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`), [month, dim]);

  const cars = vehicles.filter((v) => v.active || trips.some((t) => t.vehicle_id === v.id));
  const people = drivers.filter((d) => d.active || trips.some((t) => t.driver_id === d.id));
  const carName = (vid) => { const v = vehicles.find((x) => x.id === vid); return v ? last4(v.code) + (v.model ? ` · ${v.model}` : "") : "No car"; };
  const driverName = (did) => drivers.find((x) => x.id === did)?.name ?? "—";

  const mine = useMemo(() => trips.filter((t) => (kind === "car" ? t.vehicle_id === id : kind === "driver" ? t.driver_id === id : true)), [trips, kind, id]);
  const ran = mine.filter((t) => !t.on_leave);

  const t = useMemo(() => {
    const payout = sum(ran, (x) => x.payout), earning = sum(ran, (x) => x.total_earning), cng = sum(ran, (x) => x.cng_amount), petrol = sum(ran, (x) => x.petrol_amount);
    const share = sum(ran, (x) => x.driver_share), other = sum(ran, (x) => x.supplies), km = sum(ran, (x) => x.km);
    return { payout, earning, cng, petrol, share, other, km, profit: round(payout - cng - petrol - share - other), kg: sum(ran, (x) => x.cng_kg), ltr: sum(ran, (x) => x.petrol_ltr) };
  }, [ran]);

  // earning per calendar day for the selection (running days only)
  const daily = useMemo(() => {
    const m = {};
    ran.forEach((x) => { m[x.trip_date] = (m[x.trip_date] || 0) + x.total_earning; });
    return dayList.map((d) => ({ date: d, earning: m[d] || 0 }));
  }, [ran, dayList]);
  const earnDays = daily.filter((d) => d.earning > 0);
  const avg = earnDays.length ? sum(earnDays, (d) => d.earning) / earnDays.length : 0;
  const sd = earnDays.length > 1 ? Math.sqrt(sum(earnDays, (d) => (d.earning - avg) ** 2) / earnDays.length) : 0;
  const cv = avg > 0 ? sd / avg : 0;
  const best = earnDays.length ? earnDays.reduce((a, d) => (d.earning > a.earning ? d : a)) : null;
  const low = earnDays.length ? earnDays.reduce((a, d) => (d.earning < a.earning ? d : a)) : null;
  const steady = earnDays.length < 3 ? ["Too few days", ""] : cv < 0.25 ? ["Steady", "text-[#2F7F79]"] : cv < 0.45 ? ["Moderate", ""] : ["Uneven", "text-destructive"];

  // pie rows
  const moneyRows = [["Driver earning", t.share], ["CNG", t.cng], ["Petrol", t.petrol], ["Other expenses", t.other], ["Profit", Math.max(0, t.profit)]].map(([label, amount]) => ({ label, amount }));
  const fuelRows = [["CNG · owner paid", sum(ran, (x) => x.cng_amount - x.cng2_amount)], ["CNG · driver paid", sum(ran, (x) => x.cng2_amount)], ["Petrol · owner paid", sum(ran, (x) => x.petrol_amount - x.petrol_driver_amount)], ["Petrol · driver paid", sum(ran, (x) => x.petrol_driver_amount)]].map(([label, amount]) => ({ label, amount: round(amount) }));
  const splitBy = kind === "car" ? "driver" : "car";
  const splitRows = useMemo(() => ran.map((x) => ({ label: splitBy === "driver" ? driverName(x.driver_id) : carName(x.vehicle_id), amount: x.total_earning })), [ran, splitBy, drivers, vehicles]); // eslint-disable-line react-hooks/exhaustive-deps

  // the month's days for the selection: ran / leave (by reason) / no entry
  const dayRows = useMemo(() => {
    const count = {};
    const bump = (k, n = 1) => { count[k] = (count[k] || 0) + n; };
    const subjects = kind === "car" ? [["car", id]] : kind === "driver" ? [["driver", id]] : cars.filter((c) => c.active).map((c) => ["car", c.id]);
    subjects.forEach(([k, sid]) => {
      const rows = trips.filter((x) => (k === "car" ? x.vehicle_id === sid : x.driver_id === sid));
      const seen = new Set();
      rows.forEach((x) => { if (seen.has(x.trip_date) && !x.on_leave) return; seen.add(x.trip_date); if (x.on_leave) bump(x.leave_reason || "Leave"); else bump("Ran"); });
      bump("No entry", Math.max(0, elapsed - seen.size));
    });
    return Object.entries(count).filter(([, n]) => n > 0).map(([label, amount]) => ({ label, amount }));
  }, [trips, kind, id, cars, elapsed]);
  const dayTotal = sum(dayRows, (r) => r.amount);
  const ranDays = dayRows.find((r) => r.label === "Ran")?.amount ?? 0;

  // tables: every car and every driver for the month
  const carTable = cars.map((c) => {
    const rows = trips.filter((x) => x.vehicle_id === c.id), run = rows.filter((x) => !x.on_leave);
    const days = new Set(run.map((x) => x.trip_date)).size, leave = new Set(rows.filter((x) => x.on_leave).map((x) => x.trip_date)).size;
    const reasons = {}; rows.filter((x) => x.on_leave).forEach((x) => { reasons[x.leave_reason || "Leave"] = (reasons[x.leave_reason || "Leave"] || 0) + 1; });
    const earning = sum(run, (x) => x.total_earning), km = sum(run, (x) => x.km);
    return { c, days, leave, reasons, idle: Math.max(0, elapsed - days - leave), earning, km, avg: days ? earning / days : 0, perKm: km > 0 ? earning / km : 0 };
  });
  const driverTable = people.map((d) => {
    const rows = trips.filter((x) => x.driver_id === d.id), run = rows.filter((x) => !x.on_leave);
    const days = new Set(run.map((x) => x.trip_date)).size, leave = new Set(rows.filter((x) => x.on_leave).map((x) => x.trip_date)).size;
    const earning = sum(run, (x) => x.total_earning);
    const cs = [...new Set(run.map((x) => x.vehicle_id))].filter((x) => x != null);
    return { d, days, leave, off: Math.max(0, elapsed - days - leave), earning, share: sum(run, (x) => x.driver_share), avg: days ? earning / days : 0, cars: cs };
  });

  const noData = trips.length === 0;
  const title = kind === "car" ? `Car ${carName(id)}` : kind === "driver" ? driverName(id) : "All cars and drivers";
  const sel = "rounded-md border border-input bg-white px-3 py-1.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-primary/40";

  return (
    <section className="mb-10" aria-label="Month at a glance">
      <div className="flex flex-wrap items-end justify-between gap-3 mb-4">
        <div>
          <h2 className="text-xs font-semibold tracking-widest text-muted-foreground">MONTH AT A GLANCE</h2>
          <p className="font-display text-2xl font-bold italic">{title}</p>
        </div>
        <label className="text-sm font-semibold flex items-center gap-2">Show
          <select value={view} onChange={(e) => setView(e.target.value)} className={sel} aria-label="Show the month for">
            <option value="all">All cars and drivers</option>
            <optgroup label="One car">{cars.map((c) => <option key={c.id} value={`car:${c.id}`}>{carName(c.id)}</option>)}</optgroup>
            <optgroup label="One driver">{people.map((d) => <option key={d.id} value={`driver:${d.id}`}>{d.name}</option>)}</optgroup>
          </select>
        </label>
      </div>

      {noData ? <p className="text-sm text-muted-foreground">No entries in this month yet.</p> : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
            <Mini label="DAYS RUN" value={`${ranDays} of ${dayTotal}`} sub={`${pct(ranDays, dayTotal)}% of the ${kind === "all" ? "car-days" : "days"} so far`} />
            <Mini label="AVERAGE A DAY" value={money(avg)} sub={earnDays.length ? `on ${earnDays.length} earning day${earnDays.length === 1 ? "" : "s"}` : "no earning yet"} />
            <Mini label="CONSISTENCY" value={steady[0]} tone={steady[1]} sub={best ? `best ${money(best.earning)} · lowest ${money(low.earning)}` : ""} />
            <Mini label="KM RUN" value={`${num(t.km)} km`} sub={t.km > 0 ? `₹${(t.earning / t.km).toFixed(1)} earned per km` : ""} />
          </div>

          <div className="grid lg:grid-cols-2 gap-5 mb-5">
            <SharePie rows={moneyRows} today={today} title="WHERE THE PAYOUT GOES" subtitle={`Driver earning, fuel, other expenses and what is left${t.profit < 0 ? " (a loss of " + money(-t.profit) + " this month)" : ""}`} dateOf={() => ""} keyOf={(r) => r.label} amountOf={(r) => r.amount} periods={false} colors={MONEY_COLORS} centerLabel="PAYOUT" emptyText="No running days in this month." />
            <SharePie rows={fuelRows} today={today} title="FUEL USED" subtitle={`${t.kg ? t.kg.toFixed(1) + " kg CNG" : "No CNG"}${t.ltr ? ` · ${t.ltr.toFixed(1)} litres petrol` : ""} · who paid for it`} dateOf={() => ""} keyOf={(r) => r.label} amountOf={(r) => r.amount} periods={false} colors={FUEL_COLORS} centerLabel="FUEL" emptyText="No fuel entered in this month." />
            <SharePie rows={splitRows} today={today} title={splitBy === "driver" ? "EARNING BY DRIVER" : "EARNING BY CAR"} subtitle={kind === "driver" ? "Which car brought his earning" : kind === "car" ? "Who drove it" : "Which car brought the earning"} dateOf={() => ""} keyOf={(r) => r.label} amountOf={(r) => r.amount} periods={false} centerLabel="EARNING" emptyText="No earning in this month." />
            <SharePie rows={dayRows} today={today} title={kind === "driver" ? "HIS DAYS" : kind === "car" ? "ITS DAYS" : "FLEET DAYS"} subtitle={kind === "all" ? "Car-days: ran, on leave (with the reason) or no entry" : "Ran, on leave (with the reason) or no entry"} dateOf={() => ""} keyOf={(r) => r.label} amountOf={(r) => r.amount} periods={false} colors={DAYS_COLORS} format={(n) => `${n} day${n === 1 ? "" : "s"}`} centerLabel="DAYS" order={Object.keys(DAYS_COLORS)} emptyText="Nothing to show." />
          </div>

          <div className="mb-8"><EarningBars daily={daily} today={today} title={`DAILY EARNING · ${title.toUpperCase()}`} suffix={`this month · average ${money(avg)} a running day`} /></div>
        </>
      )}

      <div className={`${cardCls} mb-5 overflow-x-auto`}>
        <h2 className="text-xs font-semibold tracking-widest text-muted-foreground mb-3">CARS · HOW MUCH EACH WAS USED</h2>
        <table className="w-full text-sm">
          <thead><tr>{["CAR", "DRIVER", "RAN", "LEAVE", "NO ENTRY", "USED", "KM", "EARNING", "A DAY", "₹ / KM"].map((h, i) => <th key={h} className={`${th} ${i >= 2 ? "text-right" : ""}`}>{h}</th>)}</tr></thead>
          <tbody className="divide-y divide-border">
            {carTable.map(({ c, days, leave, reasons, idle, earning, km, avg: a, perKm }) => (
              <tr key={c.id} className={kind === "car" && id === c.id ? "bg-primary/5" : ""}>
                <td className={`${td} font-semibold`}>{last4(c.code)}<span className="text-xs font-normal text-muted-foreground"> {c.model}</span></td>
                <td className={td}>{c.driver_id ? driverName(c.driver_id) : <span className="text-muted-foreground">not assigned</span>}</td>
                <td className={`${td} text-right`}>{days}</td>
                <td className={`${td} text-right`} title={Object.entries(reasons).map(([r, n]) => `${r}: ${n}`).join("\n")}>{leave}</td>
                <td className={`${td} text-right ${idle > 3 ? "text-destructive" : ""}`}>{idle}</td>
                <td className={`${td} text-right font-semibold`}>{pct(days, elapsed)}%</td>
                <td className={`${td} text-right`}>{num(km)}</td>
                <td className={`${td} text-right font-bold`}>{money(earning)}</td>
                <td className={`${td} text-right`}>{days ? money(a) : "—"}</td>
                <td className={`${td} text-right`}>{perKm ? perKm.toFixed(1) : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="text-xs text-muted-foreground mt-3">“Used” is the days the car ran out of the {elapsed} day{elapsed === 1 ? "" : "s"} of the month so far. Hover the leave number to see the reasons (leave, driver not available, damage, servicing). “No entry” is a day with nothing entered for that car.</p>
      </div>

      <div className={`${cardCls} overflow-x-auto`}>
        <h2 className="text-xs font-semibold tracking-widest text-muted-foreground mb-3">DRIVERS · ATTENDANCE AND EARNING</h2>
        <table className="w-full text-sm">
          <thead><tr>{["DRIVER", "CAR", "WORKED", "LEAVE", "NO ENTRY", "EARNING", "A DAY", "HIS SHARE"].map((h, i) => <th key={h} className={`${th} ${i >= 2 ? "text-right" : ""}`}>{h}</th>)}</tr></thead>
          <tbody className="divide-y divide-border">
            {driverTable.map(({ d, days, leave, off, earning, share, avg: a, cars: cs }) => (
              <tr key={d.id} className={kind === "driver" && id === d.id ? "bg-primary/5" : ""}>
                <td className={`${td} font-semibold`}>{d.name}</td>
                <td className={td}>{cs.length ? cs.map((x) => last4(vehicles.find((v) => v.id === x)?.code ?? "—")).join(", ") : <span className="text-muted-foreground">—</span>}</td>
                <td className={`${td} text-right`}>{days}</td>
                <td className={`${td} text-right`}>{leave}</td>
                <td className={`${td} text-right`}>{off}</td>
                <td className={`${td} text-right font-bold`}>{money(earning)}</td>
                <td className={`${td} text-right`}>{days ? money(a) : "—"}</td>
                <td className={`${td} text-right`}>{money(share)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
