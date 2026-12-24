"use client";
import { useEffect, useRef } from "react";
import "leaflet/dist/leaflet.css";

// One parking spot on an OpenStreetMap map. With `onMove` the pin can be dragged, or the map tapped, to correct it.
export default function SpotMap({ lat, lng, acc, onMove }: { lat: number; lng: number; acc?: number | null; onMove?: (lat: number, lng: number) => void }) {
  const el = useRef<HTMLDivElement>(null);
  const api = useRef<{ set: (a: number, b: number) => void } | null>(null);
  const move = useRef(onMove); move.current = onMove;
  useEffect(() => {
    let map: import("leaflet").Map | undefined, dead = false;
    import("leaflet").then((L) => {
      if (dead || !el.current) return;
      map = L.map(el.current, { zoomControl: false, attributionControl: true }).setView([lat, lng], 18);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>' }).addTo(map);
      const icon = L.divIcon({ className: "", iconSize: [40, 48], iconAnchor: [20, 46], html: '<div class="pk-pin"><b>P</b></div>' });
      const m = L.marker([lat, lng], { icon, draggable: !!move.current, keyboard: false }).addTo(map);
      const ring = acc && acc > 15 ? L.circle([lat, lng], { radius: Math.min(acc, 300), color: "#170a96", weight: 1, fillOpacity: 0.08 }).addTo(map) : null;
      const set = (a: number, b: number) => { m.setLatLng([a, b]); ring?.setLatLng([a, b]); move.current?.(a, b); };
      api.current = { set: (a, b) => { m.setLatLng([a, b]); ring?.setLatLng([a, b]); map!.panTo([a, b]); } };
      m.on("dragend", () => { const p = m.getLatLng(); set(p.lat, p.lng); });
      map.on("click", (e) => { if (move.current) set(e.latlng.lat, e.latlng.lng); });
    });
    return () => { dead = true; map?.remove(); api.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the map is made once; later positions move the pin
  }, []);
  useEffect(() => { api.current?.set(lat, lng); }, [lat, lng]);
  return <div ref={el} className="pk-map" role="region" aria-label="Χάρτης με το σημείο στάθμευσης" />;
}
