"use client";
import { useState } from "react";
import Icon from "@/components/Icon";

// A read-only link with a copy button.
export default function CopyLink({ url, label = "Σύνδεσμος πρόσκλησης", compact = false }: { url: string; label?: string; compact?: boolean }) {
  const [done, setDone] = useState(false);
  const copy = async () => { try { await navigator.clipboard.writeText(url); setDone(true); setTimeout(() => setDone(false), 2000); } catch { window.prompt(label, url); } };
  // Compact: one button, no field (dashboard QR card).
  if (compact) return <button type="button" className="btn ghost sm" onClick={copy}><Icon n={done ? "check" : "link"} s={16} /> {done ? "Αντιγράφηκε" : "Αντιγραφή link"}</button>;
  return (
    <div className="inv-link">
      <input value={url} readOnly aria-label={label} onFocus={(e) => e.currentTarget.select()} />
      <button type="button" className="btn sm" onClick={async () => { try { await navigator.clipboard.writeText(url); setDone(true); setTimeout(() => setDone(false), 2000); } catch { /* the field stays selectable */ } }}>
        {done ? "Αντιγράφηκε" : "Αντιγραφή"}</button>
    </div>
  );
}
