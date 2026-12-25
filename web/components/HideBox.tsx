"use client";
import { useEffect, useState } from "react";
import Icon from "@/components/Icon";

/* A garage-home box the driver can hide; the choice stays in this browser. */
export default function HideBox({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  const key = `tt_hide_${id}`;
  const [hidden, setHidden] = useState(false);
  useEffect(() => { setHidden(localStorage.getItem(key) === "1"); }, [key]);
  const set = (v: boolean) => { setHidden(v); if (v) localStorage.setItem(key, "1"); else localStorage.removeItem(key); };
  if (hidden) return <button type="button" className="hb-show" onClick={() => set(false)}><Icon n="spark" s={15} /> Εμφάνιση: {title}</button>;
  return (
    <section className="gh-box">
      <div className="gh-bh"><h2>{title}</h2><button type="button" className="hb-x" onClick={() => set(true)} aria-label={`Απόκρυψη: ${title}`}><Icon n="x" s={14} /> Απόκρυψη</button></div>
      {children}
    </section>
  );
}
