"use client";
import { useEffect, useRef } from "react";
import "leaflet/dist/leaflet.css";

export type MapArea = { key: string; name: string; lat: number; lon: number; total: number; pool: number; leads: number; work: number; onT: number; paying: number; lost: number; biz: number };

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Leads per area on an OpenStreetMap map: circle size = leads (after the filters), green ring = already on Tutumu. */
export default function AreaMap({ areas, listHref }: { areas: MapArea[]; listHref: string }) {
  const el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let map: import("leaflet").Map | undefined;
    let dead = false;
    import("leaflet").then((L) => {
      if (dead || !el.current) return;
      map = L.map(el.current, { scrollWheelZoom: false, zoomControl: true, attributionControl: true });
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 18, attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>' }).addTo(map);
      const max = Math.max(1, ...areas.map((a) => a.total));
      const pts: [number, number][] = [];
      for (const a of [...areas].sort((x, y) => y.total - x.total)) {
        if (!a.total && !a.biz) continue;
        pts.push([a.lat, a.lon]);
        const won = a.onT + a.paying + a.biz > 0;
        const r = 7 + 23 * Math.sqrt(a.total / max);
        const c = L.circleMarker([a.lat, a.lon], { radius: r, color: won ? "#1f8a4c" : "#ffffff", weight: won ? 4 : 2, fillColor: "#170a96", fillOpacity: 0.72 }).addTo(map);
        c.bindTooltip(`${esc(a.name)} · ${a.total}`, { direction: "top", offset: [0, -r] });
        const row = (n: number, t: string) => (n ? `<li><b>${n}</b> ${t}</li>` : "");
        c.bindPopup(`<div class="am-pop"><b>${esc(a.name)}</b><ul>${row(a.pool, "στη βάση (δεν ξεκίνησαν)")}${row(a.leads, "leads στο pipeline")}${row(a.work, "σε επαφή")}${row(a.onT, "γράφτηκαν / σε χρήση")}${row(a.paying, "πελάτες")}${row(a.lost, "χάθηκαν")}${row(a.biz, "επιχειρήσεις στο Tutumu")}</ul><a href="${listHref}${listHref.includes("?") ? "&" : "?"}per=${encodeURIComponent(a.key)}">Δες τη λίστα</a></div>`);
      }
      if (pts.length) map.fitBounds(L.latLngBounds(pts).pad(0.15), { maxZoom: 12 });
      else map.setView([37.98, 23.73], 10);
    });
    return () => { dead = true; map?.remove(); };
  }, [areas, listHref]);
  return <div ref={el} className="am-map" role="region" aria-label="Χάρτης leads ανά περιοχή" />;
}
