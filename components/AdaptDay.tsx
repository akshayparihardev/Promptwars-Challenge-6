"use client";

import { useEffect, useRef, useState } from "react";
import { routineConstraints, type RoutineConstraints } from "../lib/routine";
import { Sheet } from "./Controls";

export function AdaptDay({initial, apply, close}:{
  initial: RoutineConstraints;
  apply: (constraints:RoutineConstraints) => void;
  close: () => void;
}) {
  const [note,setNote] = useState("");
  const [draft,setDraft] = useState(initial);
  const [status,setStatus] = useState("");
  const [loading,setLoading] = useState(false);
  const pending = useRef<AbortController>(null);
  useEffect(() => () => pending.current?.abort(), []);

  async function extract() {
    const controller = new AbortController();
    pending.current = controller;
    setLoading(true);
    setStatus("Gemini is reading your routine…");
    try {
      const response = await fetch("/api/adapt",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({note}),signal:controller.signal});
      if (!response.ok) throw new Error("Unavailable");
      const result = routineConstraints.parse((await response.json()).constraints);
      setDraft(current => ({
        fixedHour:result.fixedHour ?? current.fixedHour,
        earliestOutdoorHour:result.earliestOutdoorHour ?? current.earliestOutdoorHour,
        outdoorMinutes:result.outdoorMinutes ?? current.outdoorMinutes,
        sensitive:result.sensitive ?? current.sensitive,
      }));
      setStatus(Object.values(result).every(value => value === null)
        ? "Gemini couldn’t identify a supported constraint. Edit the fields or try specific AM/PM times."
        : "Gemini extracted your constraints. Review the fields before applying.");
    } catch {
      if (!controller.signal.aborted) setStatus("Gemini is unavailable. You can still edit and apply the fields below.");
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }

  function hourField(label:string, field:"fixedHour"|"earliestOutdoorHour") {
    return <label>{label}<select value={draft[field] ?? ""} onChange={event => {
      const value = event.target.value;
      setDraft(current => ({...current,[field]:value === "" ? null : Number(value)}));
    }}>
      {field === "earliestOutdoorHour" && <option value="">Any time</option>}
      {Array.from({length:24},(_,hour)=><option key={hour} value={hour}>{String(hour).padStart(2,"0")}:00</option>)}
    </select></label>;
  }

  return <Sheet title="Adapt my day" close={close}>
    <label className="routine-note">Describe today’s routine in English, Hindi or Hinglish
      <textarea rows={3} maxLength={240} value={note} onChange={event=>setNote(event.target.value)}
        placeholder="Pickup 3 PM fixed hai. Walk 5 PM ke baad, 30 minutes." />
    </label>
    <button className="button light" disabled={loading || note.trim().length < 3} onClick={extract}>Extract with Gemini</button>
    <p role="status">{status}</p>
    <form onSubmit={event=>{event.preventDefault(); apply(draft);}}>
      <fieldset className="form-grid" disabled={loading}>
        <legend>Review today’s constraints</legend>
        {hourField("Essential trip (IST)", "fixedHour")}
        {hourField("Earliest outdoor activity (IST)", "earliestOutdoorHour")}
        <label>Outdoor activity minutes<input type="number" min={0} max={180} required value={draft.outdoorMinutes ?? ""}
          onChange={event=>setDraft({...draft,outdoorMinutes:event.target.value === "" ? null : Number(event.target.value)})} /></label>
        <label><input type="checkbox" checked={!!draft.sensitive}
          onChange={event=>setDraft({...draft,sensitive:event.target.checked})} /> Pollution-sensitive household</label>
      </fieldset>
      <button className="button primary" disabled={loading}>Apply to today’s plan</button>
    </form>
  </Sheet>;
}
