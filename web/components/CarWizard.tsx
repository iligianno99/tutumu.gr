"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import Icon, { type IconName } from "@/components/Icon";
import Loader from "@/components/Loader";
import ScoreRing from "@/components/ScoreRing";
import Confetti from "@/components/Confetti";
import BrandSelect from "@/components/BrandSelect";
import DateInput from "@/components/DateInput";
import ImageCropper from "@/components/ImageCropper";
import PlateInput from "@/components/PlateInput";
import { KTEO_KEY } from "@/components/KteoTry";
import { ROADTAX_KEY } from "@/components/RoadTaxCalc";
import CarArt from "@/components/CarArt";
import ShareFriend from "@/components/ShareFriend";
import { DUE_KINDS, dueHint, addMonths, daysUntil, dueText, fmtDate, level, today } from "@/lib/cars";
import { shrink } from "@/lib/resize";
import { createCar, updateBasics, saveKm, saveCc, saveDue, saveFirstKteo, saveLast, uploadCarPhoto } from "@/app/(app)/garage/actions";

type Step = { key: string; icon: IconName; title: string; sub: string; missions: [string, number][] };
const STEPS: Step[] = [
  { key: "basics", icon: "car", title: "Ποιο είναι το αυτοκίνητό σου;", sub: "Πινακίδα και μάρκα αρκούν. Μετά χιλιόμετρα, service, ΚΤΕΟ και ασφάλεια, και είσαι έτοιμος.", missions: [["basics", 10], ["year", 5]] },
  { key: "km", icon: "gauge", title: "Πόσα χιλιόμετρα έχει;", sub: "Τα βλέπεις στο καντράν. Μια στρογγυλή τιμή αρκεί.", missions: [["km", 5]] },
  { key: "service", icon: "wrench", title: "Πότε έκανες το τελευταίο service;", sub: "Από αυτό υπολογίζουμε πότε έρχεται το επόμενο.", missions: [["service", 10], ["oil", 5], ["firstjob", 10]] },
  { key: "kteo", icon: "badge", title: "Πότε λήγει το ΚΤΕΟ;", sub: dueHint("kteo"), missions: [["kteo", 15]] },
  { key: "insurance", icon: "shield", title: "Πότε λήγει η ασφάλεια;", sub: dueHint("insurance"), missions: [["insurance", 15]] },
  { key: "road_tax", icon: "receipt", title: "Τέλη κυκλοφορίας", sub: "Πληρώνονται κάθε χρόνο, έως τις 31 Δεκεμβρίου.", missions: [["road_tax", 10]] },
  { key: "tyres", icon: "tyre", title: "Πότε άλλαξες ελαστικά;", sub: "Η τελευταία φορά που μπήκαν καινούργια.", missions: [["tyres", 5]] },
  { key: "photo", icon: "camera", title: "Βάλε μια φωτογραφία", sub: "Για να το αναγνωρίζεις αμέσως στο γκαράζ σου.", missions: [["photo", 10]] },
];
// A new car asks only these first (plate, brand, KTEO, insurance); the rest is optional afterwards.
const QUICK = 5;
const PRAISE: Record<string, string> = {
  basics: "Καλωσόρισες στο γκαράζ!",
  km: "Ωραία! Τα χιλιόμετρα βοηθούν να υπολογίζουμε το επόμενο service.",
  kteo: "Τέλεια! Θα σου θυμίσουμε το ΚΤΕΟ 30 και 7 μέρες πριν.",
  insurance: "Μπράβο! Τέρμα το άγχος για ανασφάλιστο αυτοκίνητο.",
  road_tax: "Σωστά! Τα τέλη δεν θα σε ξαφνιάσουν.",
  service: "Γράφτηκε στο βιβλίο service και ξέρουμε πότε έρχεται το επόμενο.",
  tyres: "Ωραία! Θα σε ειδοποιήσουμε όταν πλησιάζει η αλλαγή.",
  photo: "Πολύ ωραίο αυτοκίνητο!",
};

export type WizardCar = { id: string; brand: string; model: string; year: number | null; plate: string; km: number; color: string; photo?: string };

export default function CarWizard({ car: initialCar, done: initialDone, start, only, share }: {
  car: WizardCar | null; done: string[]; start: string; only: boolean; share?: string;
}) {
  const [car, setCar] = useState<WizardCar | null>(initialCar);
  const [done, setDone] = useState<Set<string>>(new Set(initialDone));
  const [i, setI] = useState(Math.max(0, STEPS.findIndex((s) => s.key === start)));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [gain, setGain] = useState<{ pts: number; msg: string; k: number } | null>(null);
  const [finished, setFinished] = useState(false);
  const [more, setMore] = useState(only);
  const total = more ? STEPS.length : QUICK;

  const pts = STEPS.flatMap((s) => s.missions).filter(([m]) => done.has(m)).reduce((a, [, p]) => a + p, 0);
  const step = STEPS[i];
  const reward = step.missions.filter(([m]) => !done.has(m)).reduce((a, [, p]) => a + p, 0);

  // Next step not yet done (from a mission link) or simply the next one (fresh car).
  function advance(nextDone: Set<string>) {
    if (!more && i + 1 >= QUICK) { setFinished(true); return; }
    for (let j = i + 1; j < STEPS.length; j++) {
      if (!only || STEPS[j].missions.some(([m]) => !nextDone.has(m))) { setI(j); return; }
    }
    setFinished(true);
  }

  async function run(fn: () => Promise<{ ok: boolean; error?: string; id?: string }>, got: string[]) {
    setBusy(true); setErr("");
    try {
      const r = await fn();
      if (!r.ok) { setErr(r.error ?? "Κάτι πήγε στραβά."); return; }
      const nextDone = new Set(done); got.forEach((m) => nextDone.add(m));
      const p = STEPS.flatMap((s) => s.missions).filter(([m]) => got.includes(m) && !done.has(m)).reduce((a, [, x]) => a + x, 0);
      setDone(nextDone);
      if (p) setGain({ pts: p, msg: PRAISE[step.key], k: Date.now() });
      advance(nextDone);
    } catch {
      setErr("Δεν υπάρχει σύνδεση. Δοκίμασε ξανά.");
    } finally { setBusy(false); }
  }
  const skip = () => { setErr(""); advance(done); };
  const back = () => { setErr(""); if (i > 0) setI(i - 1); };

  if (finished && car) return <Finish car={car} pts={pts} done={done} quick={!more} share={share}
    onMore={() => { setMore(true); setFinished(false); setGain(null); setI(QUICK); }} />;

  return (
    <div className="wz">
      {busy && <Loader />}
      <div className="wz-top">
        {i > 0 && car ? <button className="ibtn dark" onClick={back} aria-label="Πίσω"><Icon n="back" /></button> : <Link className="ibtn dark" href="/garage" aria-label="Ακύρωση"><Icon n="x" /></Link>}
        <div className="wz-bar" aria-label={`Βήμα ${i + 1} από ${total}`}>
          {STEPS.slice(0, total).map((s, j) => <span key={s.key} className={j < i ? "on" : j === i ? "cur" : ""} />)}
        </div>
        <span className="pts" aria-live="polite"><Icon n="trophy" s={16} /> {pts}
          {gain && <em key={gain.k} className="pts-up">+{gain.pts}</em>}
        </span>
      </div>
      {gain && <p key={gain.k} className="wz-praise"><Icon n="spark" s={18} /> {gain.msg}</p>}
      {car && i > 0 && <p className="wz-car"><CarArt color={car.color} className="wz-mini" /> {[car.brand, car.model].filter(Boolean).join(" ")} · {car.plate}</p>}

      <div className="wz-card">
        <span className="wz-ic"><Icon n={step.icon} s={28} /></span>
        <p className="wz-step">Βήμα {i + 1} από {total}</p>
        <h1>{step.title}</h1>
        <p className="meta">{step.sub}</p>
        {err && <p className="err">{err}</p>}
        <StepBody key={step.key} step={step.key} car={car} reward={reward} onSkip={i > 0 ? skip : undefined}
          onSave={(payload) => {
            if (step.key === "basics") {
              const b = payload as { brand: string; model: string; year: string; plate: string };
              return run(async () => {
                const r = car ? await updateBasics(car.id, b) : await createCar(b);
                if (r.ok && !car && r.id) {
                  // From the road tax calculator's «Θύμισέ μου»: fill the road tax date (and cc) at once.
                  try {
                    const rt = JSON.parse(localStorage.getItem(ROADTAX_KEY) ?? "null") as { due: string; cc: number | null } | null;
                    if (rt?.due) { localStorage.removeItem(ROADTAX_KEY); await saveDue(r.id, "road_tax", rt.due); if (rt.cc) await saveCc(r.id, rt.cc); }
                  } catch { /* ignore a bad value */ }
                }
                if (r.ok) setCar({ ...(car ?? { id: r.id!, km: 0, color: "#c7322b" }), brand: b.brand.trim(), model: b.model.trim(), year: b.year ? +b.year : null, plate: b.plate.toUpperCase().trim() });
                return r;
              }, [...(b.year ? ["basics", "year"] : ["basics"]), ...(!car && typeof window !== "undefined" && localStorage.getItem(ROADTAX_KEY) ? ["road_tax"] : [])]);
            }
            const id = car!.id;
            if (step.key === "km") return run(() => saveKm(id, payload as number), ["km"]);
            if (step.key === "kteo" && typeof payload === "object" && payload && "reg" in payload) return run(() => saveFirstKteo(id, (payload as { reg: string }).reg), ["kteo"]);
            if (["kteo", "insurance", "road_tax"].includes(step.key)) return run(() => saveDue(id, step.key, payload as string), [step.key]);
            if (step.key === "service") {
              const { month, oil, km } = payload as { month: string; oil: boolean; km: number };
              return run(() => saveLast(id, "service", month, oil, km), oil ? ["service", "oil", "firstjob"] : ["service", "firstjob"]);
            }
            if (step.key === "tyres") return run(() => saveLast(id, "tyres", payload as string, false), ["tyres", "firstjob"]);
            if (step.key === "photo") return run(() => uploadCarPhoto(payload as FormData), ["photo"]);
          }} />
      </div>
    </div>
  );
}

function StepBody({ step, car, reward, onSave, onSkip }: {
  step: string; car: WizardCar | null; reward: number; onSave: (p: unknown) => void; onSkip?: () => void;
}) {
  const [brand, setBrand] = useState(car?.brand ?? "");
  const [val, setVal] = useState("");
  const [oil, setOil] = useState(true);
  const [skm, setSkm] = useState("");
  const [firstK, setFirstK] = useState(!!car?.year && car.year >= Number(today().slice(0, 4)) - 3); // car under 4 years: probably no KTEO yet
  const [raw, setRaw] = useState("");
  // A KTEO date picked on the home page before sign-up (components/KteoTry.tsx).
  useEffect(() => { if (step === "kteo") { const d = localStorage.getItem(KTEO_KEY); if (d) { setFirstK(false); setVal(d); } } }, [step]);
  const t = today(), y = +t.slice(0, 4), m = +t.slice(5, 7);
  const save = (label = "Αποθήκευση") => (
    <button className="btn full lg" type="submit">{label}{reward > 0 && <span className="rw">+{reward}</span>}</button>
  );
  const skipBtn = onSkip && <button type="button" className="link-btn" onClick={onSkip}>Δεν ξέρω, αργότερα</button>;

  if (step === "basics") return (
    <form className="wz-f" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); onSave({ brand, model: String(f.get("model") ?? ""), year: String(f.get("year") ?? ""), plate: String(f.get("plate")) }); }}>
      <label htmlFor="plate">Πινακίδα</label>
      <PlateInput defaultValue={car?.plate} />
      <label htmlFor="brand">Μάρκα</label>
      <BrandSelect value={brand} onChange={setBrand} />
      <div className="two">
        <div><label htmlFor="model">Μοντέλο <span className="opt">προαιρετικό</span></label>
          <input id="model" name="model" defaultValue={car?.model} placeholder="π.χ. Golf" /></div>
        <div><label htmlFor="year">Χρονολογία <span className="opt">προαιρετικό</span><span className="pts" title="Παίρνεις 5 πόντους στο προφίλ του αυτοκινήτου αν τη συμπληρώσεις">+5</span></label>
          <input id="year" name="year" type="number" inputMode="numeric" min={1950} max={y + 1} defaultValue={car?.year ?? ""} placeholder={String(y - 6)} /></div>
      </div>
      {save(car ? "Συνέχεια" : "Ξεκινάμε")}
    </form>
  );

  if (step === "km") return (
    <form className="wz-f" onSubmit={(e) => { e.preventDefault(); onSave(Number(val.replace(/\D/g, ""))); }}>
      <div className="big-in"><input inputMode="numeric" autoFocus value={val} onChange={(e) => setVal(e.target.value.replace(/\D/g, "").replace(/\B(?=(\d{3})+(?!\d))/g, "."))} placeholder={car?.km ? String(car.km) : "85.000"} required aria-label="Χιλιόμετρα" /><span>km</span></div>
      {save()}{skipBtn}
    </form>
  );

  // Private cars: first KTEO 4 years after the first registration, then every 2 years.
  if (step === "kteo" && firstK) {
    const due = val ? addMonths(val, 48) : "";
    return (
      <form className="wz-f" onSubmit={(e) => { e.preventDefault(); localStorage.removeItem(KTEO_KEY); onSave({ reg: val }); }}>
        <div className="seg2" role="radiogroup" aria-label="Έχει κάνει ΚΤΕΟ;">
          <button type="button" role="radio" aria-checked="false" onClick={() => { setFirstK(false); setVal(""); }}>Έχει κάνει ΚΤΕΟ</button>
          <button type="button" role="radio" aria-checked="true" className="on">Πρώτο ΚΤΕΟ</button>
        </div>
        <label className="wz-l" htmlFor="first_reg">Πρώτη άδεια κυκλοφορίας</label>
        <DateInput id="first_reg" className="big-date" value={val} onChange={setVal} min={addMonths(t, -48)} max={t} required aria-label="Πρώτη άδεια κυκλοφορίας" />
        <p className="meta">Γράφεται στην άδεια κυκλοφορίας. Τα Ι.Χ. κάνουν το πρώτο ΚΤΕΟ 4 χρόνια μετά και μετά κάθε 2 χρόνια.</p>
        {due && <p className="preview"><Icon n="badge" s={16} /> Πρώτο ΚΤΕΟ έως {fmtDate(due)}</p>}
        {save()}{skipBtn}
      </form>
    );
  }
  if (step === "kteo" || step === "insurance") return (
    <form className="wz-f" onSubmit={(e) => { e.preventDefault(); if (step === "kteo") localStorage.removeItem(KTEO_KEY); onSave(val); }}>
      {step === "kteo" && <div className="seg2" role="radiogroup" aria-label="Έχει κάνει ΚΤΕΟ;">
        <button type="button" role="radio" aria-checked="true" className="on">Έχει κάνει ΚΤΕΟ</button>
        <button type="button" role="radio" aria-checked="false" onClick={() => { setFirstK(true); setVal(""); }}>Πρώτο ΚΤΕΟ</button>
      </div>}
      <DateInput className="big-date" value={val} onChange={setVal} min={addMonths(t, -12)} max={addMonths(t, 60)} required aria-label="Ημερομηνία λήξης" />
      {val && <p className={"preview" + (daysUntil(val) < 0 ? " warn" : "")}><Icon n="bell" s={16} /> {daysUntil(val) > 30
        ? `Θα σου θυμίσουμε στις ${fmtDate(shift(val, -30))} και στις ${fmtDate(shift(val, -7))}.`
        : daysUntil(val) >= 0 ? `Λήγει ${dueText(val)}. Θα σου θυμίσουμε έγκαιρα.` : "Έχει λήξει! Κανόνισέ το το συντομότερο."}</p>}
      {save()}{skipBtn}
    </form>
  );

  if (step === "road_tax") {
    const opts: [string, string][] = m >= 11
      ? [[`${y}-12-31`, `Δεν τα έχω πληρώσει για το ${y + 1}`], [`${y + 1}-12-31`, `Τα πλήρωσα ήδη για το ${y + 1}`]]
      : [[`${y}-12-31`, `Λήγουν στις 31/12/${y}`]];
    return (
      <div className="wz-f">
        {opts.map(([d, label]) => (
          <button key={d} className="opt-btn" onClick={() => onSave(d)}><Icon n="receipt" s={20} /><span>{label}<small>Υπενθύμιση πριν τις {fmtDate(d)}</small></span>{reward > 0 && <em className="rw">+{reward}</em>}</button>
        ))}
        {skipBtn}
      </div>
    );
  }

  if (step === "service" || step === "tyres") {
    const months = step === "service" ? 12 : 36;
    return (
      <form className="wz-f" onSubmit={(e) => { e.preventDefault(); onSave(step === "service" ? { month: val, oil, km: Number(skm.replace(/\D/g, "")) || 0 } : val); }}>
        {step === "service"
          ? <DateInput className="big-date" value={val} onChange={setVal} max={t} min={`${y - 8}-01-01`} required aria-label="Ημερομηνία" />
          : <DateInput month className="big-date" value={val} onChange={setVal} max={t.slice(0, 7)} min={`${y - 8}-01`} required aria-label="Μήνας" />}
        {step === "service" && <div className="wz-km"><label htmlFor="skm">Χιλιόμετρα τότε <span className="opt">προαιρετικό</span></label>
          <input id="skm" inputMode="numeric" value={skm} onChange={(e) => setSkm(e.target.value.replace(/\D/g, "").replace(/\B(?=(\d{3})+(?!\d))/g, "."))} placeholder={car?.km ? String(Math.max(0, car.km - 10000)) : "75.000"} /></div>}
        {val && <p className="preview"><Icon n="cal" s={16} /> Επόμενο{step === "service" ? ` service: ${fmtDate(addMonths(val, months))}${skm ? ` ή στα ${(Number(skm.replace(/\D/g, "")) + 15000).toLocaleString("el-GR")} km, ό,τι έρθει πρώτο` : ""}` : `ς έλεγχος/αλλαγή: ${monthName(addMonths(val + "-01", months))}`}</p>}
        {step === "service" && <label className="check"><input type="checkbox" checked={oil} onChange={(e) => setOil(e.target.checked)} /> Άλλαξα και λάδια τότε <span className="pts" title="Παίρνεις 5 πόντους στο προφίλ του αυτοκινήτου">+5 πόντοι</span></label>}
        {save()}{skipBtn}
      </form>
    );
  }

  // photo: pick, frame the part to keep, save
  const pickPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]; e.target.value = ""; if (!f) return;
    setRaw(URL.createObjectURL(await shrink(f, 2400, 0.9)));
  };
  return (
    <div className="wz-f">
      {raw ? (
        <ImageCropper src={raw} doneLabel={<>Αποθήκευση{reward > 0 && <span className="rw">+{reward}</span>}</>} onCancel={() => setRaw("")}
          onDone={(f) => { const d = new FormData(); d.set("car", car!.id); d.set("photo", f); onSave(d); }} />
      ) : car?.photo ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element -- signed URL from private storage */}
          <img className="crop-prev" src={car.photo} alt={`${car.brand} ${car.model}`} />
          <div className="crop-a">
            <button type="button" className="btn ghost" onClick={() => setRaw(car.photo!)}><Icon n="edit" s={18} /> Αλλαγή εστίασης</button>
            <label className="btn ghost"><Icon n="camera" s={18} /> Άλλη φωτογραφία<input type="file" accept="image/*" onChange={pickPhoto} hidden /></label>
          </div>
        </>
      ) : (
        <label className="drop"><Icon n="camera" s={34} /><b>Τράβηξε ή διάλεξε φωτογραφία</b><span>JPG ή PNG</span>
          <input type="file" accept="image/*" onChange={pickPhoto} /></label>
      )}
      {skipBtn}
    </div>
  );
}

const shift = (d: string, days: number) => { const [y, m, dd] = d.split("-").map(Number); return new Date(Date.UTC(y, m - 1, dd + days)).toISOString().slice(0, 10); };
const MONTHS = ["Ιανουάριος", "Φεβρουάριος", "Μάρτιος", "Απρίλιος", "Μάιος", "Ιούνιος", "Ιούλιος", "Αύγουστος", "Σεπτέμβριος", "Οκτώβριος", "Νοέμβριος", "Δεκέμβριος"];
const monthName = (d: string) => `${MONTHS[+d.slice(5, 7) - 1]} ${d.slice(0, 4)}`;

function Finish({ car, pts, done, quick, onMore, share }: { car: WizardCar; pts: number; done: Set<string>; quick: boolean; onMore: () => void; share?: string }) {
  const lv = level(pts);
  const set = DUE_KINDS.filter((d) => done.has(d.kind)).map((d) => d.label);
  const name = [car.brand, car.model].filter(Boolean).join(" ");
  const left = STEPS.slice(QUICK).flatMap((s) => s.missions).filter(([m]) => !done.has(m)).reduce((a, [, p]) => a + p, 0);
  return (
    <div className="wz wz-done">
      <Confetti />
      <ScoreRing value={pts} size={150} />
      <p className={`lvl lvl-${lv.tone}`}><Icon n="trophy" s={16} /> {lv.name}</p>
      <h1>{pts >= 100 ? "Πλήρες προφίλ! Είσαι πρωταθλητής." : `Το ${name} μπήκε στο γκαράζ!`}</h1>
      <p className="meta">{set.length ? `Θα σου θυμίζουμε: ${set.join(", ")}.` : "Πρόσθεσε τις λήξεις για να σου στέλνουμε υπενθυμίσεις."}
        {quick && left > 0 ? " Τέλη κυκλοφορίας, ελαστικά και φωτογραφία τα βάζεις τώρα ή όποτε θέλεις από το γκαράζ."
          : pts < 100 ? ` Μαζεύεις ακόμα ${100 - pts} πόντους συμπληρώνοντας ό,τι λείπει.` : ""}</p>
      <div className="wz-actions">
        {quick ? <>
          <Link className="btn lg full" href={`/garage?car=${car.id}`}>Πήγαινε στο γκαράζ</Link>
          {left > 0 && <button type="button" className="btn ghost lg full" onClick={onMore}>Συμπλήρωσε κι άλλα <span className="rw">+{left}</span></button>}
        </> : <>
          <Link className="btn lg full" href={`/garage/${car.id}`}>Δες το αυτοκίνητο</Link>
          <Link className="btn ghost lg full" href="/garage/new">Πρόσθεσε κι άλλο αυτοκίνητο</Link>
        </>}
      </div>
      {share && set.length > 0 && <ShareFriend link={share} />}
    </div>
  );
}
