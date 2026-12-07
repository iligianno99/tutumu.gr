"use client";

import DateInput from "@/components/DateInput";
import { useRouter } from "next/navigation";
import { useState } from "react";
import Icon from "@/components/Icon";
import Loader from "@/components/Loader";
import { JOB_KINDS, today } from "@/lib/cars";
import { shrink } from "@/lib/resize";
import { addJob } from "@/app/(app)/garage/actions";

// Add a job to the service book. Photos are shrunk here before they are sent.
export default function JobForm({ carId, km, first }: { carId: string; km: number; first: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [files, setFiles] = useState<File[]>([]);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true); setErr("");
    const f = new FormData(e.currentTarget);
    f.delete("pick");
    for (const file of files) f.append("photos", file);
    try {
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
      {err && <p className="err">{err}</p>}
      <label htmlFor="kind">Εργασία</label>
      <select id="kind" name="kind" defaultValue="service">{JOB_KINDS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
      <label htmlFor="title">Περιγραφή <span className="opt">προαιρετικό</span></label>
      <input id="title" name="title" placeholder="π.χ. Λάδια 5W-30, φίλτρο αέρα" />
      <div className="two">
        <div><label htmlFor="done_on">Ημερομηνία</label><DateInput id="done_on" name="done_on" defaultValue={today()} max={today()} required /></div>
        <div><label htmlFor="km">Χιλιόμετρα</label><input id="km" name="km" type="number" inputMode="numeric" min={0} placeholder={km ? String(km) : "85000"} /></div>
      </div>
      <div className="two">
        <div><label htmlFor="cost">Κόστος (€)</label><input id="cost" name="cost" inputMode="decimal" placeholder="0,00" /></div>
        <div><label>Φωτογραφίες</label>
          <label className="pick"><Icon n="camera" s={18} /> {files.length ? `${files.length} επιλεγμένες` : "Πρόσθεσε"}
            <input type="file" name="pick" accept="image/*" multiple onChange={async (e) => setFiles(await Promise.all([...(e.target.files ?? [])].slice(0, 6).map((x) => shrink(x))))} />
          </label></div>
      </div>
      <label htmlFor="comment">Σημειώσεις <span className="opt">προαιρετικό</span></label>
      <textarea id="comment" name="comment" rows={2} placeholder="π.χ. Συνεργείο, εγγύηση, τι να προσέξω" />
      <button className="btn full lg">Αποθήκευση{first && <span className="rw">+10</span>}</button>
    </form>
  );
}
