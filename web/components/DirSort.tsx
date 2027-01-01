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
export default function DirSort({ items, head }: { items: Item[]; head?: ReactNode }) {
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
      <div className="dsort-row">{head}
      <label className="dsort">
        <Icon n="list" s={16} /><span>Ταξινόμηση</span>
        <select value={mode} onChange={(e) => { const v = e.target.value as typeof mode; if (v === "near") near(); else setMode(v); }} aria-label="Ταξινόμηση">
          <option value="rec">Προτεινόμενες</option>
          <option value="near">Πιο κοντά μου</option>
          <option value="rev">Καλύτερες κριτικές</option>
        </select>
      </label></div>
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
