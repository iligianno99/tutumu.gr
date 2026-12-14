"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import Icon from "@/components/Icon";
import { STAGE_L } from "@/lib/leads";
import { findDuplicates } from "./actions";

type Dup = { id: string; name: string; area: string | null; stage: string };

// Watches the #name and #phone fields of the new-lead form and lists existing leads that look the same.
export default function DupCheck() {
  const [dups, setDups] = useState<Dup[]>([]);
  useEffect(() => {
    const name = document.getElementById("name") as HTMLInputElement | null;
    const phone = document.getElementById("phone") as HTMLInputElement | null;
    let t: ReturnType<typeof setTimeout>, seq = 0;
    const run = () => {
      clearTimeout(t);
      t = setTimeout(async () => {
        const n = ++seq;
        const r = await findDuplicates(name?.value ?? "", phone?.value ?? "");
        if (n === seq) setDups(r);
      }, 400);
    };
    name?.addEventListener("input", run); phone?.addEventListener("input", run);
    return () => { clearTimeout(t); name?.removeEventListener("input", run); phone?.removeEventListener("input", run); };
  }, []);
  if (!dups.length) return null;
  return (
    <div className="ld-dup" role="alert">
      <b className="ld-fact"><Icon n="alert" s={17} /> Μοιάζει με lead που υπάρχει ήδη:</b>
      <ul>{dups.map((d) => <li key={d.id}><Link href={`/diaxeirisi/leads/${d.id}`}>{d.name}</Link> <span className="meta">{[d.area, STAGE_L[d.stage]].filter(Boolean).join(" · ")}</span></li>)}</ul>
      <label className="check"><input type="checkbox" name="force" /> <span>Είναι διαφορετική επιχείρηση</span></label>
    </div>
  );
}
