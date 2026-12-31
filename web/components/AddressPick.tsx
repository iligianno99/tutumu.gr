"use client";
import { useEffect, useRef, useState } from "react";
import Icon from "@/components/Icon";
import AreaInput from "@/components/AreaInput";
import { validArea } from "@/lib/biz";

/* eslint-disable @typescript-eslint/no-explicit-any */
const KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_KEY ?? "";
let loading: Promise<any> | null = null;
function gmaps(): Promise<any> {
  const w = window as any;
  if (w.google?.maps?.importLibrary) return Promise.resolve(w.google.maps);
  if (!loading) loading = new Promise((ok, no) => {
    w.__ttMaps = () => ok(w.google.maps);
    const s = document.createElement("script");
    s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(KEY)}&v=weekly&language=el&region=GR&loading=async&callback=__ttMaps`;
    s.async = true; s.onerror = () => { loading = null; no(new Error("maps")); };
    document.head.appendChild(s);
  });
  return loading;
}
// The area from Google's address parts: town or municipality, else the neighbourhood.
function areaOf(parts: any[]): string {
  const get = (t: string) => parts.find((p) => p.types?.includes(t))?.longText ?? "";
  for (const t of ["locality", "administrative_area_level_5", "sublocality_level_1", "sublocality", "administrative_area_level_4", "postal_town"]) {
    const v = get(t).replace(/^Δήμος\s+/i, "").trim();
    if (v && validArea(v)) return v;
  }
  return "";
}

/**
 * Address with Google suggestions (Greece only). Picking one fills the area by itself, shows a small map with a
 * movable pin and keeps the exact point in lat/lng. Without a key it is the plain address field (owner 31/12/2026).
 */
export default function AddressPick({ areas, address = "", area = "", lat = null, lng = null, placeholder, save }: {
  /** Server action for a «save the location only» button next to the address. */
  save?: (f: FormData) => void | Promise<void>;
  areas: string[]; address?: string; area?: string; lat?: number | null; lng?: number | null; placeholder?: string;
}) {
  const [v, setV] = useState(address);
  const [ar, setAr] = useState(area);
  const [arKey, setArKey] = useState(0);
  const [pt, setPt] = useState<{ lat: number; lng: number } | null>(lat != null && lng != null ? { lat, lng } : null);
  const [sug, setSug] = useState<any[]>([]);
  const [hi, setHi] = useState(-1);
  const [open, setOpen] = useState(false);
  const tok = useRef<any>(null), mapEl = useRef<HTMLDivElement>(null), map = useRef<any>(null), pin = useRef<any>(null);
  const t = useRef<ReturnType<typeof setTimeout> | null>(null);

  const ask = (q: string) => {
    if (!KEY) return;
    if (t.current) clearTimeout(t.current);
    if (q.trim().length < 3) { setSug([]); return; }
    t.current = setTimeout(async () => {
      try {
        const g = await gmaps(); const { AutocompleteSuggestion, AutocompleteSessionToken } = await g.importLibrary("places");
        tok.current ??= new AutocompleteSessionToken();
        const { suggestions } = await AutocompleteSuggestion.fetchAutocompleteSuggestions({ input: q, sessionToken: tok.current, includedRegionCodes: ["gr"], language: "el", region: "gr" });
        setSug((suggestions ?? []).map((s: any) => s.placePrediction).filter(Boolean).slice(0, 5)); setOpen(true); setHi(-1);
      } catch { setSug([]); }
    }, 250);
  };
  const pick = async (p: any) => {
    setOpen(false); setSug([]);
    try {
      const place = p.toPlace(); await place.fetchFields({ fields: ["formattedAddress", "addressComponents", "location"] });
      tok.current = null; // one session per picked address
      setV((place.formattedAddress ?? p.text?.text ?? "").replace(/,\s*Ελλάδα$/, ""));
      const a = areaOf(place.addressComponents ?? []); if (a) { setAr(a); setArKey((k) => k + 1); }
      if (place.location) setPt({ lat: place.location.lat(), lng: place.location.lng() });
    } catch { setV(p.text?.text ?? v); }
  };

  useEffect(() => {
    if (!KEY || !pt || !mapEl.current) return;
    let off = false;
    (async () => {
      const g = await gmaps(); const { Map } = await g.importLibrary("maps"); await g.importLibrary("marker");
      if (off) return;
      if (!map.current) {
        map.current = new Map(mapEl.current, { center: pt, zoom: 16, disableDefaultUI: true, zoomControl: true, gestureHandling: "cooperative", clickableIcons: false });
        pin.current = new g.Marker({ position: pt, map: map.current, draggable: true, title: "Σύρε την πινέζα στο σωστό σημείο" });
        pin.current.addListener("dragend", () => { const p = pin.current.getPosition(); setPt({ lat: p.lat(), lng: p.lng() }); });
      } else { map.current.setCenter(pt); pin.current.setPosition(pt); }
    })().catch(() => {});
    return () => { off = true; };
  }, [pt]);

  return (
    <>
      <label htmlFor="address"><Icon n="pin" s={17} /> Διεύθυνση</label>
      <div className={save ? "ap-row" : undefined}>
      <div className="area-in">
        <input id="address" name="address" value={v} required maxLength={160} placeholder={placeholder ?? "π.χ. Αγ. Παρασκευής 112, Χαλάνδρι"} autoComplete={KEY ? "off" : "street-address"}
          role={KEY ? "combobox" : undefined} aria-expanded={KEY ? open && sug.length > 0 : undefined} aria-autocomplete={KEY ? "list" : undefined}
          onChange={(e) => { setV(e.target.value); ask(e.target.value); }}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onKeyDown={(e) => {
            if (!open || !sug.length) return;
            if (e.key === "ArrowDown") { e.preventDefault(); setHi((h) => Math.min(sug.length - 1, h + 1)); }
            else if (e.key === "ArrowUp") { e.preventDefault(); setHi((h) => Math.max(-1, h - 1)); }
            else if (e.key === "Enter" && hi >= 0) { e.preventDefault(); pick(sug[hi]); }
            else if (e.key === "Escape") setOpen(false);
          }} />
        {open && sug.length > 0 && (
          <ul role="listbox" className="area-list">
            {sug.map((s, i) => (
              <li key={s.placeId} role="option" aria-selected={i === hi} className={i === hi ? "on" : undefined}
                onMouseDown={(e) => { e.preventDefault(); pick(s); }}><Icon n="pin" s={15} /> {s.text?.text}</li>
            ))}
            <li className="ap-by" aria-hidden>Προτάσεις από Google</li>
          </ul>
        )}
      </div>
      {save && <button className="btn ap-save" formAction={save} formNoValidate title="Αποθηκεύει διεύθυνση, περιοχή και σημείο στον χάρτη"><Icon n="check" s={16} /> Αποθήκευση</button>}
      </div>
      {KEY && <p className="meta">Γράψε και διάλεξε τη διεύθυνση από τη λίστα. Η περιοχή συμπληρώνεται μόνη της.</p>}
      {KEY && pt && <div className="ap-map" ref={mapEl} aria-label="Χάρτης: σύρε την πινέζα στο σωστό σημείο" />}
      {KEY && pt && <p className="meta">Δεν είναι ακριβώς εκεί; Σύρε την πινέζα στην είσοδο.</p>}
      <input type="hidden" name="lat" value={pt ? pt.lat.toFixed(6) : ""} />
      <input type="hidden" name="lng" value={pt ? pt.lng.toFixed(6) : ""} />
      <label htmlFor="area"><Icon n="map" s={17} /> Περιοχή <span className="opt">έτσι σε βρίσκουν στην αναζήτηση</span></label>
      <AreaInput key={arKey} areas={areas} defaultValue={ar} />
    </>
  );
}
