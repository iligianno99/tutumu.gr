"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import Icon from "@/components/Icon";
import { STAGE_L } from "@/lib/leads";
import { findDuplicates } from "./actions";
import { linkMeta } from "./meta/actions";

type Dup = { id: string; name: string; area: string | null; stage: string };

// Watches the #name and #phone fields of the new-lead form and lists existing leads that look the same.
export default function DupCheck({ meta }: { meta?: number }) {
  const [dups, setDups] = useState<Dup[]>([]);
  useEffect(() => {
    const name = document.getElementById("name") as HTMLInputElement | null;
    const phone = document.getElementById("phone") as HTMLInputElement | null;
    const ig = document.getElementById("instagram") as HTMLInputElement | null;
    let t: ReturnType<typeof setTimeout>, seq = 0;
    const run = () => {
      clearTimeout(t);
      t = setTimeout(async () => {
        const n = ++seq;
        const r = await findDuplicates(name?.value ?? "", phone?.value ?? "", ig?.value ?? "");
        if (n === seq) setDups(r);
      }, 400);
    };
    const els = [name, phone, ig];
    els.forEach((e) => e?.addEventListener("input", run));
    if (els.some((e) => e?.value)) run(); // prefilled (e.g. from an Instagram message)
    return () => { clearTimeout(t); els.forEach((e) => e?.removeEventListener("input", run)); };
  }, []);
  if (!dups.length) return null;
  return (
    <div className="ld-dup" role="alert">
      <b className="ld-fact"><Icon n="alert" s={17} /> Μοιάζει με lead που υπάρχει ήδη:</b>
      <ul>{dups.map((d) => <li key={d.id}><Link href={`/diaxeirisi/leads/${d.id}`}>{d.name}</Link> <span className="meta">{[d.area, STAGE_L[d.stage]].filter(Boolean).join(" · ")}</span>{meta ? <> <button className="btn ok sm" formAction={linkMeta} formNoValidate name="lead" value={d.id}><Icon n="link" s={14} /> Σύνδεσε το μήνυμα εδώ</button></> : null}</li>)}</ul>
      <label className="check"><input type="checkbox" name="force" /> <span>Είναι διαφορετική επιχείρηση</span></label>
    </div>
  );
}
