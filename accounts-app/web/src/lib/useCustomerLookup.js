import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../api.js";

const clean = (v) => String(v ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");

// Fills a new entry's customer details from earlier visits, so a returning customer is not typed again.
//  - type a vehicle number (or just its last 4 digits): an exact match fills the form; otherwise the matches are offered to tap
//  - type a 10-digit mobile number: one customer fills the form; a customer with several vehicles gets a list to choose from
// Details the manager has already typed are never overwritten by the automatic fill (choosing from the list does fill everything).
// `fields` = the form fields to fill (the appointment form has no address).
export default function useCustomerLookup(f, setF, enabled, fields = ["name", "mobile", "vehicle_number", "vehicle_type", "model", "address"]) {
  const [choices, setChoices] = useState([]);
  const [notice, setNotice] = useState(null);
  const skip = useRef(""); // a vehicle / mobile we just filled in ourselves: do not look it up again
  const filled = useRef({}); // what the last automatic fill put in each field: it may be replaced by a later match, a typed value never is
  const fieldsRef = useRef(fields);
  fieldsRef.current = fields;

  const describe = (p) => {
    const bits = [`${p.visits} earlier visit${p.visits === 1 ? "" : "s"}`, `last on ${p.last_date.split("-").reverse().join("/")}${p.last_service ? ` (${p.last_service})` : ""}`];
    if (p.pass) bits.push(`has pass ${p.pass.pass_no}, ${p.pass.washes_left} washes left`);
    return bits.join(" · ");
  };

  const apply = useCallback((p, overwrite) => {
    skip.current = clean(p.vehicle_number) + "|" + String(p.mobile).slice(-10);
    setF((cur) => {
      const next = { ...cur };
      const put = {};
      for (const k of fieldsRef.current) {
        const v = p[k] ?? "";
        const empty = next[k] === "" || next[k] == null;
        const wasOurs = k in filled.current && filled.current[k] === next[k];
        if (v === "") { if (wasOurs && !overwrite) { next[k] = ""; } continue; } // a detail the new customer lacks must not keep the previous customer's
        if (overwrite || empty || wasOurs || (k === "vehicle_type" && !cur._typeTouched)) { next[k] = v; put[k] = v; }
      }
      filled.current = put;
      return next;
    });
    setChoices([]);
    setNotice({ name: p.name || p.vehicle_number, text: describe(p) });
  }, [setF]);

  // by vehicle number
  useEffect(() => {
    if (!enabled) return;
    const c = clean(f.vehicle_number);
    if (c.length < 4) { setChoices((x) => (x.source === "vehicle" ? [] : x)); return; }
    if (skip.current.startsWith(c + "|")) return;
    let live = true;
    const t = setTimeout(async () => {
      try {
        const d = await api(`carwash/customers/lookup?vehicle=${encodeURIComponent(c)}`);
        if (!live) return;
        const exact = d.profiles.find((p) => clean(p.vehicle_number) === c);
        if (exact) apply(exact, false);
        else { const list = d.profiles; list.source = "vehicle"; setChoices(list); setNotice(null); }
      } catch { /* the lookup is a convenience: typing still works without it */ }
    }, 350);
    return () => { live = false; clearTimeout(t); };
  }, [f.vehicle_number, enabled, apply]);

  // by mobile number
  useEffect(() => {
    if (!enabled) return;
    const m = String(f.mobile ?? "").replace(/\D/g, "").slice(-10);
    if (m.length !== 10) { setChoices((x) => (x.source === "mobile" ? [] : x)); return; }
    if (skip.current.endsWith("|" + m)) return;
    let live = true;
    const t = setTimeout(async () => {
      try {
        const d = await api(`carwash/customers/lookup?mobile=${m}`);
        if (!live) return;
        if (d.profiles.length === 1) apply(d.profiles[0], false);
        else if (d.profiles.length > 1) { const list = d.profiles; list.source = "mobile"; setChoices(list); setNotice(null); }
      } catch { /* ignore */ }
    }, 350);
    return () => { live = false; clearTimeout(t); };
  }, [f.mobile, enabled, apply]);

  return { choices, notice, describe, pick: (p) => apply(p, true), dismiss: () => { setChoices([]); setNotice(null); } };
}
