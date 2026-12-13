"use client";
import { useState } from "react";
import Icon from "@/components/Icon";

// «Έχει κι άλλος στο σπίτι αυτοκίνητο;»: the user's share link (?ref=<profiles.ref_code>, channel «Σύσταση φίλου»).
export default function ShareFriend({ link }: { link: string }) {
  const [copied, setCopied] = useState(false);
  const text = `Βάζω εδώ ΚΤΕΟ και ασφάλεια του αυτοκινήτου και μου θυμίζει πριν λήξουν. Δωρεάν: ${link}`;
  const t = encodeURIComponent(text);
  const share = async () => {
    try {
      if (navigator.share) { await navigator.share({ text }); return; }
      await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 2500);
    } catch { /* cancelled */ }
  };
  return (
    <section className="sf">
      <span className="sf-ic" aria-hidden><Icon n="users" s={22} /></span>
      <h2>Έχει κι άλλος στο σπίτι αυτοκίνητο;</h2>
      <p className="meta">Στείλε του το Tutumu για να οργανώσει κι αυτός τη συντήρηση του αυτοκινήτου του.</p>
      <div className="sf-b">
        <a className="btn sm" href={`viber://forward?text=${t}`}><Icon n="chat" s={16} /> Viber</a>
        <a className="btn sm" href={`https://wa.me/?text=${t}`} target="_blank" rel="noreferrer"><Icon n="chat" s={16} /> WhatsApp</a>
        <button type="button" className="btn ghost sm" onClick={share}><Icon n={copied ? "check" : "plus"} s={16} /> {copied ? "Αντιγράφηκε" : "Άλλο"}</button>
      </div>
    </section>
  );
}
