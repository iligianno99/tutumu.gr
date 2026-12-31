"use client";
import { useState, type ReactNode } from "react";
import Icon from "@/components/Icon";

type Item = { id: string; node: ReactNode; at: [number, number] | null; rating: number; reviews: number };
const km = (a: [number, number], b: [number, number]) => {
  const r = Math.PI / 180, dLa = (b[0] - a[0]) * r, dLo = (b[1] - a[1]) * r;
  const h = Math.sin(dLa / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dLo / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
};

/** Directory order: suggested, nearest (device location, used only in the browser) or best reviewed (owner 31/12/2026). */
export default function DirSort({ items }: { items: Item[] }) {
  const [mode, setMode] = useState<"rec" | "near" | "rev">("rec");
  const [me, setMe] = useState<[number, number] | null>(null);
  const [msg, setMsg] = useState("");
  const near = () => {
    if (me) { setMode("near"); return; }
    if (!navigator.geolocation) { setMsg("Η συσκευή σου δεν δίνει τοποθεσία."); return; }
    setMsg("Βρίσκω πού είσαι…");
    navigator.geolocation.getCurrentPosition(
      (p) => { setMe([p.coords.latitude, p.coords.longitude]); setMode("near"); setMsg(""); },
      () => setMsg("Δεν δόθηκε άδεια τοποθεσίας. Διάλεξε περιοχή από το φίλτρο."),
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 600000 });
  };
  const dist = (it: Item) => (me && it.at ? km(me, it.at) : Infinity);
  const list = mode === "near" && me ? [...items].sort((a, b) => dist(a) - dist(b))
    : mode === "rev" ? [...items].sort((a, b) => b.rating * Math.min(b.reviews, 10) - a.rating * Math.min(a.reviews, 10) || b.reviews - a.reviews)
    : items;
  return (
    <>
      <div className="dsort" role="group" aria-label="Ταξινόμηση">
        <span className="dsort-l"><Icon n="list" s={15} /> Ταξινόμηση ανά</span>
        <button type="button" className={mode === "rec" ? "on" : undefined} aria-pressed={mode === "rec"} onClick={() => setMode("rec")}><Icon n="spark" s={15} /> Προτεινόμενες</button>
        <button type="button" className={mode === "near" ? "on" : undefined} aria-pressed={mode === "near"} onClick={near}><Icon n="pin" s={15} /> Απόσταση</button>
        <button type="button" className={mode === "rev" ? "on" : undefined} aria-pressed={mode === "rev"} onClick={() => setMode("rev")}><Icon n="star" s={15} /> Κριτικές</button>
      </div>
      {msg && <p className="meta dsort-msg">{msg}</p>}
      <div className="bgrid">{list.map((it) => (
        <div key={it.id} className="dsort-i">
          {mode === "near" && me && <span className="dsort-km">{it.at ? `~${Math.max(1, Math.round(dist(it)))} km` : "Χωρίς απόσταση"}</span>}
          {it.node}
        </div>
      ))}</div>
    </>
  );
}
