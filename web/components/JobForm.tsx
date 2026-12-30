"use client";

import DateInput from "@/components/DateInput";
import { useRouter } from "next/navigation";
import { useState } from "react";
import Icon from "@/components/Icon";
import DueChoice from "@/components/DueChoice";
import KindPicker from "@/components/KindPicker";
import Loader from "@/components/Loader";
import { JOB_KINDS, JOB_MONTHS, addMonths, roadTaxUntil, dueLabel, fmtDate, today, type Due, type Job, TYRE_SCOPES, tyreScopeOf, bundleFor, BUNDLE_MONTHS } from "@/lib/cars";
import { shrink } from "@/lib/resize";
import { addJob, updateJob } from "@/app/(app)/garage/actions";

const MAX_PHOTOS = 6;

// Add a job to the service book, or edit one (`job` given). Photos are shrunk here before they are sent.
export const KTEO_MONTHS: [number, string][] = [[24, "Σε 2 χρόνια: Ι.Χ. ή μοτοσυκλέτα"], [12, "Σε 1 χρόνο: ταξί, φορτηγό ή επαγγελματικό"]];
// Kinds whose next date depends on a choice (activities.next_months); the first option is the default. Keep in step with
// advance_due_dates(), complete_booking() and business_add_entry().
export const NEXT_CHOICES: Record<string, { legend: string; opts: [number, string][] }> = {
  kteo: { legend: "Πότε είναι το επόμενο ΚΤΕΟ;", opts: KTEO_MONTHS },
  insurance: { legend: "Για πόσο ασφαλίστηκε;", opts: [[12, "12 μήνες"], [6, "6 μήνες"]] },
};
/** The months that apply to `kind`: the chosen ones if valid, else the default. */
export const monthsFor = (kind: string, m?: number | null) => {
  const c = NEXT_CHOICES[kind]; if (!c) return JOB_MONTHS[kind];
  return c.opts.some(([n]) => n === m) ? m! : c.opts[0][0];
};
export function NextMonths({ kind, value, onChange }: { kind: string; value?: number | null; onChange: (n: number) => void }) {
  const c = NEXT_CHOICES[kind]; if (!c) return null;
  const v = monthsFor(kind, value);
  return (
    <fieldset className="kteo-m">
      <legend>{c.legend}</legend>
      {c.opts.map(([n, l]) => <label key={n} className="check"><input type="radio" name="next_months" value={n} checked={v === n} onChange={() => onChange(n)} /> <span>{l}</span></label>)}
    </fieldset>
  );
}

// What a job does to the car's due dates: mirrors advance_due_dates() in the database
// (done date + months; road tax to 31/12, roadTaxUntil(); service also moves oil, and brake fluid only when ticked: `optional`; a later date already set is kept).
export function dueChanges(kind: string, doneOn: string, dues: Pick<Due, "kind" | "due_on">[], months?: number | null, fuel?: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(doneOn)) return [];
  const m = monthsFor(kind, months);
  const list: [string, number, boolean?][] = m ? [[kind, m]] : [];
  if (kind === "service") list.push(["oil", 12], ...bundleFor(fuel).map((k): [string, number, boolean] => [k, JOB_MONTHS[k], true]));
  const soon = addMonths(doneOn, BUNDLE_MONTHS);
  return list.map(([k, n, optional = false]) => {
    const next = k === "road_tax" ? roadTaxUntil(doneOn) : addMonths(doneOn, n), cur = dues.find((d) => d.kind === k)?.due_on ?? null;
    // suggest: a package item already due by then starts ticked.
    return { kind: k, label: dueLabel(k), cur, next, keep: !!cur && cur >= next, optional, suggest: optional && !!cur && cur <= soon };
  });
}

// A car seen from above; the tyres that were changed are filled, a rotation shows arrows front to back.
const WHEELS: [number, number][] = [[2, 6], [19, 6], [2, 21], [19, 21]];
const ON: Record<string, number[]> = { all: [0, 1, 2, 3], two: [0, 1], one: [0], rotate: [] };
function TyrePic({ k }: { k: string }) {
  return (
    <svg viewBox="0 0 24 34" width="30" height="42" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5">
      <rect x="6" y="2" width="12" height="30" rx="5" />
      <path d="M8 10h8M8 25h8" opacity=".5" />
      {WHEELS.map(([x, y], i) => <rect key={i} x={x} y={y} width="3" height="7" rx="1.2" fill={ON[k].includes(i) ? "currentColor" : "none"} opacity={ON[k].includes(i) || k === "rotate" ? 1 : 0.4} />)}
      {k === "rotate" && <path d="M12 9v16M9.5 12 12 9l2.5 3M9.5 22l2.5 3 2.5-3" />}
    </svg>
  );
}

export default function JobForm({ carId, km, first, job, photos = [], dues = [], fuel }: {
  carId: string; km: number; first: boolean; job?: Job; photos?: { id: string; url: string }[]; dues?: Due[]; fuel?: string;
}) {
  const [kind, setKind] = useState(job?.kind ?? "service");
  const [doneOn, setDoneOn] = useState(job?.done_on ?? today());
  const [kteoM, setKteoM] = useState<number | null>(job?.next_months ?? null);
  const [tyre, setTyre] = useState(tyreScopeOf(job?.title));
  const changes = dueChanges(kind, doneOn, dues, kteoM, fuel);
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [drop, setDrop] = useState<string[]>([]);
  const kept = photos.filter((p) => !drop.includes(p.id));
  const room = MAX_PHOTOS - kept.length;

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true); setErr("");
    const f = new FormData(e.currentTarget);
    f.delete("pick");
    for (const file of files.slice(0, room)) f.append("photos", file);
    for (const id of drop) f.append("remove", id);
    try {
      if (job) {
        const r = await updateJob(f);
        if (!r.ok) { setErr(r.error); setBusy(false); return; }
        router.push(`/garage/${carId}?ok=jobedit#job-${job.id}`);
        router.refresh();
        return;
      }
      const r = await addJob(f);
      if (!r.ok) { setErr(r.error); setBusy(false); return; }
      const q = new URLSearchParams({ ok: "job", kind: String(f.get("kind")) });
      if (r.next) q.set("next", r.next);
      if (first) q.set("first", "1");
      router.push(`/garage/${carId}?${q}#vivlio`);
      router.refresh();
    } catch { setErr("Δεν υπάρχει σύνδεση. Δοκίμασε ξανά."); setBusy(false); }
  }

  return (
    <form onSubmit={submit} className="job-f">
      {busy && <Loader />}
      <input type="hidden" name="car" value={carId} />
      {job && <input type="hidden" name="id" value={job.id} />}
      {err && <p className="err">{err}</p>}
      <label htmlFor="kind">Εργασία</label>
      <KindPicker id="kind" name="kind" kinds={JOB_KINDS} value={kind} onChange={setKind} />
      <label htmlFor="title">Περιγραφή <span className="opt">προαιρετικό</span></label>
      <input id="title" name="title" defaultValue={job?.title} placeholder="π.χ. Λάδια 5W-30, φίλτρο αέρα" />
      <div className="two">
        <div><label htmlFor="done_on">Ημερομηνία</label><DateInput id="done_on" name="done_on" defaultValue={job?.done_on ?? today()} onChange={setDoneOn} max={today()} required /></div>
        <div><label htmlFor="km">Χιλιόμετρα</label><input id="km" name="km" type="number" inputMode="numeric" min={0} defaultValue={job?.km || ""} placeholder={km ? String(km) : "85000"} /></div>
      </div>
      <div className="two">
        <div><label htmlFor="cost">Κόστος (€)</label><input id="cost" name="cost" inputMode="decimal" defaultValue={job && Number(job.cost) ? String(job.cost).replace(".", ",") : ""} placeholder="0,00" /></div>
        <div><label>Φωτογραφίες</label>
          <label className={`pick${room <= 0 ? " off" : ""}`}><Icon n="camera" s={18} /> {files.length ? `${Math.min(files.length, room)} νέες` : room <= 0 ? "Έως 6 φωτογραφίες" : "Πρόσθεσε"}
            <input type="file" name="pick" accept="image/*" multiple disabled={room <= 0} onChange={async (e) => setFiles(await Promise.all([...(e.target.files ?? [])].slice(0, room).map((x) => shrink(x))))} />
          </label></div>
      </div>
      {photos.length > 0 && (
        <div className="ph-edit" aria-label="Φωτογραφίες της εργασίας">
          {photos.map((p) => {
            const off = drop.includes(p.id);
            return (
              <div key={p.id} className={off ? "off" : ""}>
                {/* eslint-disable-next-line @next/next/no-img-element -- signed URL from private storage */}
                <img src={p.url} alt="" />
                <button type="button" className="ph-x" onClick={() => setDrop(off ? drop.filter((x) => x !== p.id) : [...drop, p.id])}
                  aria-label={off ? "Κράτα τη φωτογραφία" : "Αφαίρεση φωτογραφίας"}><Icon n={off ? "back" : "trash"} s={16} /></button>
              </div>
            );
          })}
        </div>
      )}
      <NextMonths kind={kind} value={kteoM} onChange={setKteoM} />
      {kind === "tyres" && (
        <fieldset className="tyre-s">
          <legend>Τι άλλαξες;</legend>
          <div className="tyre-opts">{TYRE_SCOPES.map((t) => <label key={t.key} className={tyre === t.key ? "on" : ""}><input type="radio" name="tyre_scope" value={t.key} checked={tyre === t.key} onChange={() => setTyre(t.key)} /><TyrePic k={t.key} /><span>{t.label}</span></label>)}</div>
        </fieldset>
      )}
      <DueChoice key={kind} changes={changes} initialKeep={job?.keep_due} />
      <label htmlFor="comment">Σημειώσεις <span className="opt">προαιρετικό</span></label>
      <textarea id="comment" name="comment" rows={2} defaultValue={job?.owner_comment} placeholder="π.χ. Συνεργείο, εγγύηση, τι να προσέξω" />
      <label className="check imp-check"><input type="checkbox" name="important" defaultChecked={job?.important} />
        <span><b>Σημαντική εργασία</b><small>π.χ. ιμάντας, συμπλέκτης, φρένα. Ξεχωρίζει στο βιβλίο.</small></span></label>
      <div className="sheet-save"><button className="btn full lg">Αποθήκευση{first && !job && <span className="rw">+10</span>}</button></div>
    </form>
  );
}
