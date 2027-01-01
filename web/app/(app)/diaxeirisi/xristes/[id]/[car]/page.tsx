import type { Metadata } from "next";
import BackLink from "@/components/BackLink";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { getCar } from "@/lib/garage";
import { COLORS, DUE_ICON, dueGroups, dueState, dueText, eur, fmtDate, jobLabel, kmFmt, level, nextServiceKm, today } from "@/lib/cars";
import CarArt from "@/components/CarArt";
import ScoreRing from "@/components/ScoreRing";
import Icon, { type IconName } from "@/components/Icon";
import "../../../../garage.css";
import "../../../admin.css";

export const metadata: Metadata = { title: "Αυτοκίνητο χρήστη", robots: { index: false } };

// Read-only view of a user's car for the admin (RLS lets admins read cars, due dates, jobs and photos).
export default async function Page({ params }: { params: Promise<{ id: string; car: string }> }) {
  await requireRole("admin");
  const { id, car: carId } = await params;
  const c = await getCar(carId, id);
  if (!c) notFound();
  const { car, dues, jobs, photos, cover, missions, score } = c;
  const lv = level(score);
  const year = today().slice(0, 4);
  const spent = jobs.reduce((s, j) => s + Number(j.cost), 0), spentYear = jobs.filter((j) => j.done_on.startsWith(year)).reduce((s, j) => s + Number(j.cost), 0);
  const nk = nextServiceKm(car, jobs);
  const specs: [string, IconName, string][] = [
    ["Κυβικά", "engine", car.cc ? `${car.cc.toLocaleString("el-GR")} cc` : ""],
    ["Ίπποι", "bolt", car.hp ? `${car.hp} hp` : ""],
    ["Λάδι κινητήρα", "drop", car.oil],
    ["Ελαστικά", "tyre", car.tyres],
    ["Πίεση ελαστικών", "gauge", car.tyre_front || car.tyre_rear ? `${car.tyre_front || "—"} / ${car.tyre_rear || "—"} PSI` : ""],
    ["Αριθμός πλαισίου", "badge", car.vin],
    ["Service κάθε", "wrench", car.service_every_km ? kmFmt(car.service_every_km) : ""],
    ["Ασφαλιστήριο", "shield", car.insurance_no],
  ];

  return (
    <>
      <BackLink href={`/diaxeirisi/xristes/${id}#aftokinita`} label="Χρήστης" />
      <p className="meta">Προβολή διαχειριστή: μόνο ανάγνωση. Καταχωρήθηκε {fmtDate(car.created_at.slice(0, 10))}.</p>

      <section className="c-hero">
        <div className="c-pic">
          {/* eslint-disable-next-line @next/next/no-img-element -- signed URL from private storage */}
          {cover ? <img src={cover.url} alt={`${car.brand} ${car.model}`} /> : <CarArt color={car.color} />}
        </div>
        <div className="c-info">
          <h1>{car.brand} {car.model}</h1>
          <p><span className="plate-s"><i>GR</i>{car.plate}</span></p>
          <p className="meta">{[car.year, car.km ? kmFmt(car.km) : null, car.fuel].filter(Boolean).join(" · ")}</p>
        </div>
      </section>

      <section className={`c-score lvl-bg-${lv.tone}`}>
        <ScoreRing value={score} size={92} />
        <div className="c-score-t">
          <p className={`lvl lvl-${lv.tone}`}><Icon n="trophy" s={14} /> {lv.name}</p>
          <h2>{score} από 100 πόντους</h2>
          <p className="meta">{missions.filter((m) => !m.done).map((m) => m.label).join(" · ") || "Όλα συμπληρωμένα."}</p>
        </div>
      </section>

      <section className="c-sec">
        <h2>Ημερομηνίες</h2>
        {dueGroups().map((g) => <div key={g.key} className="due-g"><h3><Icon n={g.icon} s={18} /> {g.label}</h3>
        <ul className="dues">{g.items.map(({ kind: k, label, hint }) => {
          const d = dues.find((x) => x.kind === k);
          return (
            <li key={k} className={d ? `st-${dueState(d.due_on)}` : "st-none"}>
              <details>
                <summary>
                  <span className="d-ic"><Icon n={DUE_ICON[k]} s={20} /></span>
                  <span className="d-t"><b>{label}</b><small>{d ? `${fmtDate(d.due_on)}${k === "service" && nk ? ` ή στα ${kmFmt(nk)}` : ""}` : "Δεν έχει οριστεί"}</small></span>
                  {d ? <em className="d-chip">{dueText(d.due_on)}</em> : null}
                </summary>
                <p className="meta" style={{ padding: "0 14px 12px" }}>{hint}</p>
              </details>
            </li>
          );
        })}</ul></div>)}
      </section>

      <section className="c-sec">
        <h2>Στοιχεία</h2>
        <div className="specs">{specs.map(([k, ic, v]) => (
          <div key={k} className={`sp${v ? "" : " empty"}`}>
            <span className="sp-i"><Icon n={ic} s={20} /></span>
            <span><small>{k}</small><b>{v || "—"}</b></span>
          </div>
        ))}</div>
        <p className="meta">Χρώμα: {COLORS.find(([v]) => v === car.color)?.[1] ?? (car.color || "—")}</p>
      </section>

      <section className="c-sec">
        <h2><Icon n="book" s={20} /> Βιβλίο service</h2>
        {jobs.length > 0 && (
          <div className="stats">
            <div><b>{jobs.length}</b><span>εργασίες</span></div>
            <div><b>{eur(spentYear)}</b><span>φέτος</span></div>
            <div><b>{eur(spent)}</b><span>συνολικά</span></div>
          </div>
        )}
        {jobs.length ? (
          <ol className="jobs">
            {jobs.map((j) => {
              const ph = photos.filter((p) => p.activity_id === j.id);
              return (
                <li key={j.id} className={j.important ? "imp" : undefined}>
                  <span className="j-dot" />
                  <div className="j-b">
                    {j.important && <p className="j-imp"><Icon n="star" s={14} /> Σημαντική εργασία</p>}
                    <div className="j-h"><b>{j.title || jobLabel(j.kind)}</b>{Number(j.cost) > 0 && <em>{eur(Number(j.cost))}</em>}</div>
                    <p className="meta"><Icon n="cal" s={14} /> {fmtDate(j.done_on)}{j.km ? ` · ${kmFmt(j.km)}` : ""}{j.title && j.title !== jobLabel(j.kind) ? ` · ${jobLabel(j.kind)}` : ""}{j.next_months ? ` · επόμενο σε ${j.next_months} μήνες` : ""}</p>
                    {j.businesses && <p className="j-biz"><Icon n="store" s={14} /> <Link href={`/epixeiriseis/${j.businesses.slug}`}>{j.businesses.name}</Link></p>}
                    {j.business_comment && <p className="j-c"><b>Από την επιχείρηση:</b> {j.business_comment}</p>}
                    {j.owner_comment && <p className="j-c">{j.owner_comment}</p>}
                    {ph.length > 0 && <div className="thumbs">{ph.map((p) => (
                      // eslint-disable-next-line @next/next/no-img-element -- signed URL from private storage
                      <a key={p.id} href={p.url} target="_blank" rel="noreferrer"><img src={p.url} alt="" loading="lazy" /></a>
                    ))}</div>}
                  </div>
                </li>
              );
            })}
          </ol>
        ) : <p className="meta">Δεν έχει εργασίες στο βιβλίο service.</p>}
      </section>
    </>
  );
}
