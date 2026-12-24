"use client";

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Icon from "@/components/Icon";
import { shrink } from "@/lib/resize";
import { endParking, parkingTime, saveParking } from "@/app/(app)/garage/extras";

const SpotMap = dynamic(() => import("@/components/SpotMap"), { ssr: false, loading: () => <div className="pk-map pk-map-wait" /> });

export type Parked = { lat: number; lng: number; accuracy: number | null; note: string; photo: string | null; paid_until: string | null; created_at: string };

const hm = (iso: string) => new Intl.DateTimeFormat("el-GR", { timeZone: "Europe/Athens", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(iso));
const ago = (iso: string, now: number) => {
  const m = Math.max(0, Math.round((now - new Date(iso).getTime()) / 60000));
  return m < 1 ? "μόλις τώρα" : m < 60 ? `πριν ${m}′` : m < 1440 ? `πριν ${Math.floor(m / 60)} ώρ. ${m % 60 ? `${m % 60}′` : ""}`.trim() : `πριν ${Math.floor(m / 1440)} μέρ.`;
};
const left = (ms: number) => { const m = Math.ceil(ms / 60000); return m >= 60 ? `${Math.floor(m / 60)} ώρ. ${m % 60 ? `${m % 60}′` : ""}`.trim() : `${m}′`; };
const PAID: [number, string][] = [[0, "Χωρίς χρόνο"], [15, "15′"], [30, "30′"], [60, "1 ώρα"], [120, "2 ώρες"], [180, "3 ώρες"]];
const ATHENS: [number, number] = [37.9838, 23.7275];

// «Πού πάρκαρα»: save the spot (GPS, pin can be corrected), note, photo and paid time; later find it, extend the time or leave.
export default function ParkingPanel({ carId, carName, parked }: { carId: string; carName: string; parked: Parked | null }) {
  const router = useRouter();
  const [mode, setMode] = useState<"view" | "new">(parked ? "view" : "new");
  const [pos, setPos] = useState<{ lat: number; lng: number; acc: number | null; guess?: boolean } | null>(null);
  const [locating, setLocating] = useState(false);
  const [note, setNote] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [paid, setPaid] = useState(0);
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const [toast, setToast] = useState<{ t: string; k: number } | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [big, setBig] = useState(false);

  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 15000); return () => clearInterval(id); }, []);
  useEffect(() => { if (!toast) return; const id = setTimeout(() => setToast(null), 4200); return () => clearTimeout(id); }, [toast]);
  useEffect(() => { setMode(parked ? "view" : "new"); }, [parked]);

  const say = (t: string) => setToast({ t, k: Date.now() });
  const locate = () => {
    setErr("");
    if (!navigator.geolocation) { setPos({ lat: ATHENS[0], lng: ATHENS[1], acc: null, guess: true }); setErr("Το κινητό δεν δίνει τοποθεσία. Πάτα στον χάρτη για να βάλεις το σημείο."); return; }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (p) => { setLocating(false); setPos({ lat: p.coords.latitude, lng: p.coords.longitude, acc: Math.round(p.coords.accuracy) }); },
      () => { setLocating(false); setPos({ lat: ATHENS[0], lng: ATHENS[1], acc: null, guess: true }); setErr("Δεν βρήκαμε τη θέση σου. Άνοιξε την τοποθεσία για το tutumu.gr στις ρυθμίσεις, ή πάτα στον χάρτη για να βάλεις το σημείο."); },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 },
    );
  };

  async function save() {
    if (!pos) return;
    if (pos.guess) { setErr("Πάτα στον χάρτη πάνω στο σημείο που πάρκαρες."); return; }
    setBusy("save"); setErr("");
    const f = new FormData();
    f.set("car", carId); f.set("lat", String(pos.lat)); f.set("lng", String(pos.lng)); f.set("acc", String(pos.acc ?? 0));
    f.set("note", note); f.set("paid", String(paid));
    if (photo) f.set("photo", await shrink(photo, 1280, 0.8));
    const r = await saveParking(f);
    setBusy("");
    if (!r.ok) { setErr(r.error); return; }
    setPos(null); setNote(""); setPhoto(null); setPaid(0);
    router.refresh(); say(paid ? `Το σημείο αποθηκεύτηκε. Θα σου θυμίσουμε πριν λήξει ο χρόνος.` : "Το σημείο αποθηκεύτηκε.");
  }
  async function time(m: "add" | "set", min: number) {
    setBusy(`t${m}${min}`); setErr("");
    const r = await parkingTime(carId, m, min);
    setBusy("");
    if (!r.ok) { setErr(r.error); return; }
    router.refresh(); say(min ? "Ο χρόνος άλλαξε." : "Ο χρόνος αφαιρέθηκε.");
  }
  async function leave() {
    setBusy("end"); setErr("");
    const r = await endParking(carId);
    setBusy("");
    if (!r.ok) { setErr(r.error); return; }
    router.refresh(); say("Καλό δρόμο! Το σημείο σβήστηκε.");
  }
  const spin = (k: string) => busy === k ? <span className="ds-spin" aria-hidden /> : null;

  if (mode === "view" && parked) {
    const until = parked.paid_until ? new Date(parked.paid_until).getTime() : null;
    const ms = until ? until - now : 0;
    const tone = until ? (ms <= 0 ? "out" : ms < 10 * 60000 ? "low" : "ok") : "";
    return (
      <div className="pk">
        <SpotMap lat={parked.lat} lng={parked.lng} acc={parked.accuracy} />
        <div className="pk-card">
          <p className="pk-when"><Icon n="parking" s={20} /> <span><b>Πάρκαρες στις {hm(parked.created_at)}</b> <small>{ago(parked.created_at, now)}{parked.accuracy && parked.accuracy > 30 ? ` · ακρίβεια ~${parked.accuracy} μ.` : ""}</small></span></p>
          {parked.note && <p className="pk-note"><Icon n="note" s={16} /> {parked.note}</p>}
          {parked.photo && (
            <button type="button" className="pk-photo" onClick={() => setBig(true)} aria-label="Μεγάλωσε τη φωτογραφία">
              {/* eslint-disable-next-line @next/next/no-img-element -- signed URL from private storage */}
              <img src={parked.photo} alt="Φωτογραφία του σημείου" />
            </button>
          )}
          <a className="btn yel full lg" href={`https://www.google.com/maps/dir/?api=1&destination=${parked.lat},${parked.lng}&travelmode=walking`} target="_blank" rel="noopener"><Icon n="map" s={18} /> Οδηγίες ως το αυτοκίνητο</a>
        </div>

        <div className={`pk-card pk-timer ${tone}`}>
          {until ? <>
            <p className="pk-left"><Icon n="clock" s={20} /> {ms > 0 ? <span>Λήγει σε <b>{left(ms)}</b> <small>στις {hm(parked.paid_until!)}</small></span> : <span><b>Έληξε</b> <small>στις {hm(parked.paid_until!)}</small></span>}</p>
            <div className="pk-chips">
              {[15, 30, 60].map((m) => <button key={m} type="button" className="chip" disabled={!!busy} onClick={() => time("add", m)}>{spin(`tadd${m}`)}+{m === 60 ? "1 ώρα" : `${m}′`}</button>)}
              <button type="button" className="chip" disabled={!!busy} onClick={() => time("set", 0)}>{spin("tset0")}Χωρίς χρόνο</button>
            </div>
            {ms > 0 && <p className="meta">Θα σου στείλουμε email περίπου 15 λεπτά πριν λήξει.</p>}
          </> : <>
            <p className="pk-left"><Icon n="clock" s={20} /> <span><b>Πληρωμένη στάθμευση;</b> <small>Βάλε χρόνο και σου θυμίζουμε πριν λήξει.</small></span></p>
            <div className="pk-chips">
              {PAID.slice(1).map(([m, l]) => <button key={m} type="button" className="chip" disabled={!!busy} onClick={() => time("set", m)}>{spin(`tset${m}`)}{l}</button>)}
            </div>
          </>}
        </div>

        {err && <p className="ds-err" role="alert">{err}</p>}
        <div className="pk-end">
          <button type="button" className="btn ok full lg" disabled={!!busy} onClick={leave}>{spin("end")}<Icon n="check" s={18} /> Έφυγα</button>
          <button type="button" className="btn ghost full" disabled={!!busy} onClick={() => { setMode("new"); locate(); }}><Icon n="pin" s={18} /> Πάρκαρα αλλού</button>
        </div>
        <p className="pk-priv"><Icon n="shield" s={14} /> Κρατάμε μόνο το τελευταίο σημείο, μόνο για σένα. Σβήνεται όταν πατήσεις «Έφυγα».</p>
        {big && parked.photo && (
          <div className="pk-big" role="dialog" aria-label="Φωτογραφία του σημείου" onClick={() => setBig(false)}>
            {/* eslint-disable-next-line @next/next/no-img-element -- signed URL from private storage */}
            <img src={parked.photo} alt="" />
          </div>
        )}
        {toast && <p key={toast.k} className="toast-msg" role="status">{toast.t}</p>}
      </div>
    );
  }

  return (
    <div className="pk">
      {!pos ? (
        <div className="pk-card pk-start">
          <span className="pk-ic"><Icon n="parking" s={34} /></span>
          <h2>Πού πάρκαρες το {carName};</h2>
          <p className="meta">Πάτα όταν κλειδώνεις το αυτοκίνητο. Μετά βρίσκεις το σημείο με ένα πάτημα.</p>
          <button type="button" className="btn yel full lg" onClick={locate} disabled={locating}>{locating ? <><span className="ds-spin" aria-hidden /> Βρίσκω τη θέση σου…</> : <><Icon n="pin" s={18} /> Πάρκαρα εδώ</>}</button>
          {parked && <button type="button" className="btn ghost full" onClick={() => setMode("view")}>Πίσω στο σημερινό σημείο</button>}
        </div>
      ) : (
        <>
          <SpotMap lat={pos.lat} lng={pos.lng} acc={pos.acc} onMove={(lat, lng) => setPos({ lat, lng, acc: null })} />
          <p className="pk-hint">{pos.guess ? "Πάτα στον χάρτη πάνω στο σημείο που πάρκαρες." : <>Δεν είναι σωστό; Σύρε την πινέζα ή πάτα στον χάρτη.{pos.acc && pos.acc > 30 ? ` (ακρίβεια ~${pos.acc} μ.)` : ""}</>}</p>
          <div className="pk-card">
            <label htmlFor="pk-note">Σημείωση <span className="opt">προαιρετικό</span></label>
            <input id="pk-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} placeholder="π.χ. -2, θέση Β14 ή απέναντι από τον φούρνο" />
            <label className="pick pk-pick"><Icon n="camera" s={18} /> {photo ? "Η φωτογραφία μπήκε ✓" : "Φωτογραφία του σημείου"}
              <input type="file" accept="image/*" capture="environment" hidden onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} /></label>
            <p className="pk-lbl">Πληρωμένη στάθμευση</p>
            <div className="pk-chips">
              {PAID.map(([m, l]) => <button key={m} type="button" className={`chip${paid === m ? " on" : ""}`} aria-pressed={paid === m} onClick={() => setPaid(m)}>{l}</button>)}
            </div>
            {paid > 0 && <p className="meta">Λήγει γύρω στις {hm(new Date(now + paid * 60000).toISOString())}. Σου στέλνουμε email περίπου 15 λεπτά πριν.</p>}
            {err && <p className="ds-err" role="alert">{err}</p>}
            <button type="button" className="btn yel full lg" disabled={!!busy} onClick={save}>{busy === "save" ? <><span className="ds-spin" aria-hidden /> Αποθηκεύεται…</> : <><Icon n="check" s={18} /> Αποθήκευση σημείου</>}</button>
            <button type="button" className="btn ghost full" disabled={!!busy} onClick={() => { setPos(null); setErr(""); if (parked) setMode("view"); }}>Άκυρο</button>
          </div>
        </>
      )}
      {!pos && err && <p className="ds-err" role="alert">{err}</p>}
      <p className="pk-priv"><Icon n="shield" s={14} /> Κρατάμε μόνο το τελευταίο σημείο, μόνο για σένα. Σβήνεται όταν πατήσεις «Έφυγα».</p>
      {toast && <p key={toast.k} className="toast-msg" role="status">{toast.t}</p>}
    </div>
  );
}
