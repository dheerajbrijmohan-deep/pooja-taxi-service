import { useEffect, useRef, useState } from "react";
import { api } from "../api.js";
import { useAuth } from "../auth.jsx";
import ConfirmSave from "./ConfirmSave.jsx";
import OtherExpenses, { itemsFromRows, rowsFromTrip, totalOf } from "./OtherExpenses.jsx";
import TimeInput from "./TimeInput.jsx";
import { fmtDate, money, todayIST } from "../lib/format.js";
import DateInput from "./DateInput.jsx";

const field =
  "w-full rounded-md border border-input bg-white px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary";
const NUM = ["start_km", "end_km", "cng1_kg", "cng1_amount", "cng2_kg", "cng2_amount", "petrol_ltr", "petrol_amount", "total_earning", "payout", "online_transfer", "parking", "toll_cash", "toll_online", "advance"];

const blank = (drivers, vehicles, last) => ({
  trip_date: todayIST(), driver_id: String(last?.driver_id ?? drivers[0]?.id ?? ""), vehicle_id: String(last?.vehicle_id ?? vehicles[0]?.id ?? ""),
  shift: "Day", in_time: "", out_time: "", start_km: last?.end_km != null ? String(last.end_km) : "", end_km: "", cng1_kg: "", cng1_amount: "", cng2_kg: "", cng2_amount: "", petrol_ltr: "", petrol_amount: "",
  total_earning: "", payout: "", online_transfer: "", parking: "", toll_cash: "", toll_online: "", advance: "", on_leave: false, leave_reason: "Leave", notes: "",
});
const LEAVE_REASONS = ["Leave", "Driver not available", "Vehicle damage", "Vehicle under servicing"];

// Manager's daily entry for a driver. Share, cash to collect and gain are shown live but worked out by the server.
export default function TaxiTripForm({ trip, drivers, vehicles, last, preset, onSaved, onClose }) {
  const [f, setF] = useState(() => {
    if (!trip) {
      const b = blank(drivers, vehicles, last);
      if (!preset) return b;
      const car = vehicles.find((v) => String(v.id) === String(preset.vehicle_id));
      return { ...b, ...(preset.trip_date ? { trip_date: preset.trip_date } : {}), vehicle_id: String(preset.vehicle_id ?? b.vehicle_id), driver_id: String(preset.driver_id ?? car?.driver_id ?? b.driver_id), start_km: preset.start_km != null ? String(preset.start_km) : b.start_km };
    }
    const o = { ...trip, driver_id: String(trip.driver_id), vehicle_id: trip.vehicle_id == null ? "" : String(trip.vehicle_id), leave_reason: trip.leave_reason || "Leave" };
    NUM.forEach((k) => { o[k] = trip[k] == null || trip[k] === 0 ? "" : String(trip[k]); });
    return o;
  });
  const initialAdvance = trip?.advance ? String(trip.advance) : "";
  const { user } = useAuth();
  const isAdmin = user.role === "admin";
  const [confirming, setConfirming] = useState(false); // the "are you sure?" step
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [others, setOthers] = useState(() => rowsFromTrip(trip)); // the day's other expenses (parking, puncture…)
  const [unfinished, setUnfinished] = useState({ out: false, in: false }); // a time typed only in part (e.g. no AM/PM yet)
  const first = useRef(null);
  useEffect(() => first.current?.focus(), []);
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }));
  // choosing a car on a new entry picks the driver assigned to that car
  const setCar = (e) => { const id = e.target.value; const car = vehicles.find((v) => String(v.id) === id); setF((p) => ({ ...p, vehicle_id: id, ...(!trip && car?.driver_id ? { driver_id: String(car.driver_id) } : {}) })); };
  const n = (k) => Number(f[k]) || 0;
  const driver = drivers.find((d) => String(d.id) === f.driver_id);
  const pct = trip && String(trip.driver_id) === f.driver_id ? trip.share_pct : driver?.share_pct ?? 30;
  const share = (n("total_earning") * pct) / 100;
  const cng = n("cng1_amount") + n("cng2_amount"); // the day's CNG: first fill (owner, UPI) + second fill (driver)
  const cash = Math.max(0, n("payout") - (n("online_transfer") + n("parking") + n("cng2_amount"))) + n("toll_cash"); // cash to collect = payout - online - parking - CNG the driver paid + toll received in cash
  const car = vehicles.find((v) => String(v.id) === f.vehicle_id);
  const gain = n("payout") - cng - n("petrol_amount") - share - totalOf(others); // only what has been entered: nothing is taken off automatically here
  const km = f.start_km !== "" && f.end_km !== "" ? n("end_km") - n("start_km") : null;

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (!f.on_leave && (unfinished.out || unfinished.in)) { setError("Finish the time (hour, minutes and AM/PM), or clear it, before saving."); return; }
    setConfirming(true);
  };

  const save = async () => {
    setBusy(true);
    try {
      const body = { ...f, other_items: itemsFromRows(others) };
      NUM.forEach((k) => { body[k] = f[k] === "" ? (k === "start_km" || k === "end_km" ? null : 0) : Number(f[k]); });
      body.cng_kg = Math.round((n("cng1_kg") + n("cng2_kg")) * 100) / 100; // the day's CNG total = first fill + second fill
      body.cng_amount = Math.round(cng * 100) / 100;
      if (f.advance === initialAdvance) delete body.advance; // untouched: leave the ledger as it is
      const d = trip ? await api(`taxi/trips/${trip.id}`, { method: "PUT", body }) : await api("taxi/trips", { method: "POST", body });
      onSaved(d.trip);
    } catch (err) {
      setConfirming(false);
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const summary = f.on_leave
    ? [["Date", fmtDate(f.trip_date)], ["Driver", driver?.name ?? ""], ["Car", car ? car.code.slice(-4) : ""], ["Day", f.leave_reason || "Leave / did not run"], ...(n("advance") ? [["Advance paid", money(n("advance"))]] : [])]
    : [["Date", fmtDate(f.trip_date)], ["Driver", driver?.name ?? ""], ["Car", car ? car.code.slice(-4) : ""], ["Total earning", money(n("total_earning"))], ["Payout", money(n("payout"))],
       ["CNG fill 1 (owner UPI)", money(n("cng1_amount"))], ...(n("cng2_amount") ? [["CNG fill 2 (driver paid)", money(n("cng2_amount"))]] : []),
       ["Online transfer", money(n("online_transfer"))], ["Parking", money(n("parking"))], ...(n("toll_cash") || n("toll_online") ? [["Toll from customer", `${money(n("toll_cash"))} cash · ${money(n("toll_online"))} online`]] : []), ["Cash to collect", money(cash)], ...(n("advance") ? [["Advance paid", money(n("advance"))]] : [])];

  const L = ({ id, children }) => <label htmlFor={id} className="text-sm font-semibold mb-1 block">{children}</label>;
  // a plain function (not a component): a component created inside this form would be rebuilt on every keystroke and the cursor would be lost after each digit
  const num = (k, label, { step = "0.01", hint } = {}) => (
    <div key={k}><L id={`tt-${k}`}>{label}</L><input id={`tt-${k}`} type="number" min="0" step={step} inputMode="decimal" className={field} value={f[k]} onChange={set(k)} />{hint && <p className="text-xs text-muted-foreground mt-1">{hint}</p>}</div>
  );

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-start md:[&>*]:my-auto justify-center p-4 overflow-y-auto" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form onSubmit={submit} className="w-full max-w-3xl bg-card rounded-2xl p-6 md:p-8 shadow-card border border-border space-y-4">
        <h2 className="font-display text-2xl font-bold italic">{trip ? "Edit daily entry" : "New daily entry"}</h2>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          <div><L id="tt-date">Date</L><DateInput id="tt-date" className={field} value={f.trip_date} max={todayIST()} fromYear={2024} onChange={(v) => setF((p) => ({ ...p, trip_date: v }))} required /></div>
          <div>
            <L id="tt-driver">Driver</L>
            <select id="tt-driver" className={field} value={f.driver_id} onChange={set("driver_id")} required>
              {drivers.filter((d) => d.active || String(d.id) === f.driver_id).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </div>
          <div>
            <L id="tt-vehicle">Vehicle</L>
            <select id="tt-vehicle" className={field} value={f.vehicle_id} onChange={setCar}>
              <option value="">—</option>
              {vehicles.filter((v) => v.active || String(v.id) === f.vehicle_id).map((v) => <option key={v.id} value={v.id}>{v.code.slice(-4)}{v.model ? ` · ${v.model}` : ""}</option>)}
            </select>
          </div>
          <div>
            <L id="tt-shift">Shift</L>
            <select id="tt-shift" className={field} value={f.shift} onChange={set("shift")}>{["Day", "Night", "Mid Night"].map((s) => <option key={s}>{s}</option>)}</select>
          </div>
        </div>

        <label className="flex items-center gap-2 text-sm font-semibold">
          <input type="checkbox" checked={f.on_leave} onChange={(e) => setF((p) => ({ ...p, on_leave: e.target.checked }))} className="w-4 h-4" /> Car did not run today (no earning for the day)
        </label>

        {f.on_leave && (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            <div><L id="tt-reason">Why did it not run?</L><select id="tt-reason" className={field} value={f.leave_reason} onChange={set("leave_reason")}>{LEAVE_REASONS.map((r) => <option key={r}>{r}</option>)}</select><p className="text-xs text-muted-foreground mt-1">no earning, no cut, nothing added to the owner's account</p></div>
            {num("advance", "Advance paid ₹", { hint: "given to the driver today; taken off the salary slip" })}
          </div>
        )}

        {!f.on_leave && (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div><L id="tt-out">Out-Time</L><TimeInput id="tt-out" className={field} value={f.out_time} onChange={(v) => setF((p) => ({ ...p, out_time: v }))} onPartial={(x) => setUnfinished((u) => (u.out === x ? u : { ...u, out: x }))} /><p className="text-xs text-muted-foreground mt-1">car leaves</p></div>
              <div><L id="tt-in">In-Time</L><TimeInput id="tt-in" className={field} value={f.in_time} onChange={(v) => setF((p) => ({ ...p, in_time: v }))} onPartial={(x) => setUnfinished((u) => (u.in === x ? u : { ...u, in: x }))} /><p className="text-xs text-muted-foreground mt-1">car comes back</p></div>
              {num("start_km", "Start reading", { step: "0.1" })}
              {num("end_km", "End reading", { step: "0.1", hint: km != null ? (km < 0 ? "Less than start" : `${km} km run`) : "" })}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {num("petrol_ltr", "Petrol (litres)")}{num("petrol_amount", "Petrol ₹")}
            </div>
            <div className="rounded-xl border border-border p-4">
              <div className="text-sm font-semibold mb-3">CNG fills</div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                {num("cng1_kg", "Fill 1 (kg)", { hint: "paid by owner, UPI" })}{num("cng1_amount", "Fill 1 ₹", { hint: "paid by owner, UPI" })}
                {num("cng2_kg", "Fill 2 (kg)", { hint: "paid by driver" })}{num("cng2_amount", "Fill 2 ₹", { hint: "paid by driver: taken off his cash" })}
              </div>
              <p className="text-xs text-muted-foreground mt-2">Enter each fill on the day it is filled. Total CNG {money(cng)}. Fill 2 is optional.</p>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              {num("total_earning", "Total earning ₹")}
              {num("payout", "Payout ₹", { hint: "what we receive (online + cash)" })}
              {num("online_transfer", "Online transfer ₹", { hint: "PhonePe by the driver" })}
              {num("parking", "Parking ₹", { hint: "paid by the driver from the cash" })}
              {num("advance", "Advance paid ₹", { hint: "given to the driver today; taken off the salary slip" })}
            </div>
            <div className="rounded-xl border border-border p-4">
              <div className="text-sm font-semibold mb-3">Toll taken back from the customer</div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                {num("toll_cash", "Toll in cash ₹", { hint: "handed over with the cash" })}{num("toll_online", "Toll online ₹", { hint: "came with the online transfer" })}
              </div>
              <p className="text-xs text-muted-foreground mt-2">Keep toll out of Total earning and Payout. It is not income: it is counted against the FASTag recharge. The online transfer above is the fare only.</p>
            </div>
            <OtherExpenses rows={others} setRows={setOthers} />
            <div className="rounded-xl bg-muted/70 border border-border p-4 grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
              <div><div className="text-[11px] font-semibold tracking-widest text-muted-foreground">DRIVER {pct}%</div><div className="font-bold">{money(share)}</div></div>
              <div><div className="text-[11px] font-semibold tracking-widest text-muted-foreground">CASH TO COLLECT</div><div className="font-bold">{money(cash)}</div></div>
              <div><div className="text-[11px] font-semibold tracking-widest text-muted-foreground">PROFIT</div><div className={`font-bold ${gain < 0 ? "text-destructive" : ""}`}>{money(gain)}</div></div>
              <div><div className="text-[11px] font-semibold tracking-widest text-muted-foreground">CASH RECEIVED</div><div className="font-bold">{money(cash)}</div></div>
            </div>
          </>
        )}
        <div><L id="tt-notes">Notes</L><input id="tt-notes" className={field} value={f.notes} onChange={set("notes")} maxLength={500} placeholder="e.g. tyre puncture, airport parking" /></div>
        {isAdmin
          ? <p className="text-xs text-muted-foreground">You can save at any point and come back to add the rest (open the day on the sheet). An advance entered here reaches the driver’s balance and is taken off the salary slip. Damages are entered separately with “+ ADVANCE / DAMAGE”.</p>
          : <p className="text-xs text-muted-foreground">Check everything before you save. After you confirm, the entry is locked and only the admin can change it. An advance entered here is taken off the driver’s salary slip.</p>}
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <div className="flex justify-end gap-3 pt-2">
          <button type="button" onClick={onClose} className="px-5 py-2.5 rounded-full border border-border font-bold text-sm tracking-wider hover:bg-muted">CANCEL</button>
          <button type="submit" disabled={busy} className="px-6 py-2.5 rounded-full bg-primary text-primary-foreground font-bold text-sm tracking-wider hover:opacity-90 disabled:opacity-60">{busy ? "SAVING…" : "SAVE"}</button>
        </div>
      </form>
      {confirming && <ConfirmSave rows={summary} locks={!isAdmin && !trip} busy={busy} onConfirm={save} onCancel={() => setConfirming(false)} />}
    </div>
  );
}
