"use client";
import { useEffect, useRef } from "react";
import "leaflet/dist/leaflet.css";
import { coverTone } from "@/lib/leads";

export type MapBiz = { id: string; name: string; stage: string; on: boolean; href?: string };
export type MapArea = { key: string; name: string; lat: number; lon: number; total: number; pool: number; leads: number; work: number; onT: number; paying: number; lost: number; biz: number; shape: unknown; won: number; den: number; list: MapBiz[] };

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Areas on an OpenStreetMap map: each circle shows «on Tutumu / all» and is coloured by that share; the popup lists the businesses. */
export default function AreaMap({ areas, listHref }: { areas: MapArea[]; listHref: string }) {
  const el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let map: import("leaflet").Map | undefined;
    let dead = false;
    import("leaflet").then((L) => {
      if (dead || !el.current) return;
      map = L.map(el.current, { scrollWheelZoom: true, wheelPxPerZoomLevel: 90, zoomSnap: 0.5, zoomControl: true, preferCanvas: false, attributionControl: true });
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 18, attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>' }).addTo(map);
      const max = Math.max(1, ...areas.map((a) => a.den));
      const pts: [number, number][] = [];
      for (const a of [...areas].sort((x, y) => y.den - x.den)) {
        if (!a.den) continue;
        pts.push([a.lat, a.lon]);
        const d = Math.round(30 + 34 * Math.sqrt(a.den / max));
        const icon = L.divIcon({ className: "", iconSize: [d, d], iconAnchor: [d / 2, d / 2], popupAnchor: [0, -d / 2], html: `<div class="am-pin ${coverTone(a.won, a.den)}" style="width:${d}px;height:${d}px"><b>${a.won}/${a.den}</b></div>` });
        const tone = coverTone(a.won, a.den);
        const cv = getComputedStyle(el.current!).getPropertyValue(`--${tone}`).trim() || "#170a96";
        // No boundary for this area (none fits its name, or it is too big): a filled circle in the same colour, sized by its businesses.
        const style = { color: cv, weight: 2, opacity: 0.9, fillColor: cv, fillOpacity: 0.28 };
        const area: import("leaflet").GeoJSON | import("leaflet").Circle = a.shape ? L.geoJSON(a.shape as GeoJSON.GeoJsonObject, { style }).addTo(map)
          : L.circle([a.lat, a.lon], { ...style, radius: Math.round(900 + 1400 * Math.sqrt(a.den / max)) }).addTo(map);
        {
          area.on("mouseover", () => area.setStyle({ fillOpacity: 0.5, weight: 3 }));
          area.on("mouseout", () => area.setStyle({ fillOpacity: 0.28, weight: 2 }));
          const b = area.getBounds(); if (b.isValid()) { pts.push([b.getSouth(), b.getWest()], [b.getNorth(), b.getEast()]); }
        }
        const m = L.marker([a.lat, a.lon], { icon, title: `${a.name}: ${a.won} από ${a.den} στο Tutumu`, riseOnHover: true }).addTo(map);
        const pct = Math.round((100 * a.won) / a.den);
        const row = (n: number, t: string) => (n ? `<li><b>${n}</b> ${t}</li>` : "");
        const biz = a.list.map((b) => `<li class="${b.on ? "on" : ""}"><a href="${b.href ?? `/diaxeirisi/leads/${encodeURIComponent(b.id)}`}">${esc(b.name)}</a> <small>${esc(b.stage)}</small></li>`).join("");
        m.bindPopup(`<div class="am-pop"><b>${esc(a.name)}</b><div class="am-3"><span><b>${a.den}</b>στην περιοχή</span><span class="g"><b>${a.won}</b>στο Tutumu</span><span class="p"><b>${a.paying}</b>πληρώνουν</span></div><div class="am-bar ${coverTone(a.won, a.den)}"><i style="width:${pct}%"></i></div><p class="am-pct">${pct}% της περιοχής στο Tutumu</p><ul>${row(a.pool, "στη βάση (δεν ξεκίνησαν)")}${row(a.leads - a.onT - a.paying - a.lost, "leads σε εξέλιξη")}${row(a.lost, "χάθηκαν")}</ul>${biz ? `<ol class="am-biz">${biz}</ol>` : ""}${a.den > a.list.length ? `<p>…και ${a.den - a.list.length} ακόμα</p>` : ""}<a href="${listHref}${listHref.includes("?") ? "&" : "?"}per=${encodeURIComponent(a.key)}">Δες τη λίστα</a></div>`, { maxWidth: 300 });
        area.on("click", () => m.openPopup());
      }
      if (pts.length) map.fitBounds(L.latLngBounds(pts).pad(0.15), { maxZoom: 12 });
      else map.setView([37.98, 23.73], 10);
    });
    return () => { dead = true; map?.remove(); };
  }, [areas, listHref]);
  return <div ref={el} className="am-map" role="region" aria-label="Χάρτης κάλυψης ανά περιοχή" />;
}
