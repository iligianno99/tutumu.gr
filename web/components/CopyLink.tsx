"use client";
import { useState } from "react";

// A read-only link with a copy button.
export default function CopyLink({ url, label = "Σύνδεσμος πρόσκλησης" }: { url: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <div className="inv-link">
      <input value={url} readOnly aria-label={label} onFocus={(e) => e.currentTarget.select()} />
      <button type="button" className="btn sm" onClick={async () => { try { await navigator.clipboard.writeText(url); setDone(true); setTimeout(() => setDone(false), 2000); } catch { /* the field stays selectable */ } }}>
        {done ? "Αντιγράφηκε" : "Αντιγραφή"}</button>
    </div>
  );
}
