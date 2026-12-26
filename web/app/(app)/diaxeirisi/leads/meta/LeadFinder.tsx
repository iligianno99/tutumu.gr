"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import Icon from "@/components/Icon";
import Pending from "@/components/Pending";
import { linkMeta, searchLeads } from "./actions";

type Hit = { id: string; name: string; area: string | null; instagram: string | null };

// Messages page: find the lead as you type (results appear under the field) and link the sender with one tap.
export default function LeadFinder({ inbox, initial }: { inbox: number; initial: string }) {
  const [q, setQ] = useState(initial);
  const [hits, setHits] = useState<Hit[] | null>(null);
  useEffect(() => {
    if (q.trim().length < 2) { setHits(null); return; }
    let live = true;
    const t = setTimeout(() => { searchLeads(q).then((h) => { if (live) setHits(h); }).catch(() => {}); }, 250);
    return () => { live = false; clearTimeout(t); };
  }, [q]);
  return (
    <div className="lf">
      <label className="lf-q"><Icon n="search" s={16} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Γράψε όνομα, Instagram, περιοχή ή τηλέφωνο του lead" /></label>
      {hits ? (hits.length ? (
        <div className="mi-res">{hits.map((l) => (
          <form key={l.id} action={linkMeta}><Pending /><input type="hidden" name="inbox" value={inbox} /><input type="hidden" name="lead" value={l.id} />
            <button className="btn ok sm"><Icon n="link" s={15} /> {l.name}{l.area ? ` · ${l.area}` : ""}{l.instagram ? ` · ${l.instagram.replace(/^https?:\/\/(www\.)?instagram\.com\//, "@").replace(/\/$/, "")}` : ""}</button></form>
        ))}</div>
      ) : <p className="meta">Δεν βρέθηκε lead. <Link href="/diaxeirisi/leads/neo">Νέο lead</Link></p>) : null}
    </div>
  );
}
