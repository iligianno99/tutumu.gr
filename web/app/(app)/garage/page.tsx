import type { Metadata } from "next";
import { vocative } from "@/lib/greek";
import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { getGarage } from "@/lib/garage";
import { dueLabel, dueState, dueText, fmtDate, level } from "@/lib/cars";
import CarArt from "@/components/CarArt";
import ScoreRing from "@/components/ScoreRing";
import Icon from "@/components/Icon";
import "../garage.css";

export const metadata: Metadata = { title: "Γκαράζ" };

export default async function Page({ searchParams }: { searchParams: Promise<{ ok?: string }> }) {
  const me = await requireRole("owner");
  const { ok } = await searchParams;
  const garage = await getGarage(me.id);
  const first = vocative(me.name.split(" ")[0] ?? "") || "οδηγέ";

  if (!garage.length) return (
    <div className="g-empty">
      <CarArt className="g-empty-art" />
      <h1>Γεια σου, {first}! Ας βάλουμε το πρώτο σου αυτοκίνητο.</h1>
      <p className="meta">Παίρνει 2 λεπτά. Σε κάθε βήμα μαζεύεις πόντους, και στο τέλος δεν θα ξεχάσεις ποτέ ξανά μια λήξη.</p>
      <ul className="g-preview">
        {[["badge", "Λήξη ΚΤΕΟ", 15], ["shield", "Λήξη ασφάλειας", 15], ["receipt", "Τέλη κυκλοφορίας", 10], ["wrench", "Τελευταίο service", 25], ["camera", "Φωτογραφία", 10]].map(([ic, t, p]) => (
          <li key={t as string}><Icon n={ic as "badge"} s={18} /> {t}<em>+{p}</em></li>
        ))}
      </ul>
      <Link className="btn yel lg" href="/garage/new"><Icon n="plus" s={20} /> Πρόσθεσε αυτοκίνητο</Link>
    </div>
  );

  const upcoming = garage.flatMap((g) => g.dues.map((d) => ({ ...d, car: g.car }))).sort((a, b) => a.due_on.localeCompare(b.due_on)).slice(0, 4);
  return (
    <>
      {ok === "deleted" && <p className="toast-msg">Το αυτοκίνητο διαγράφηκε.</p>}
      <div className="g-head">
        <div><h1>Το γκαράζ μου</h1><p className="meta">Γεια σου, {first}.</p></div>
        <Link className="btn" href="/garage/new"><Icon n="plus" s={20} /> Αυτοκίνητο</Link>
      </div>

      {upcoming.length > 0 && (
        <section className="g-up" aria-label="Επόμενες λήξεις">
          {upcoming.map((d) => (
            <Link key={d.car.id + d.kind} href={`/garage/${d.car.id}#lixeis`} className={`g-up-i st-${dueState(d.due_on)}`}>
              <b>{dueLabel(d.kind)}</b><span>{d.car.brand} {d.car.model}</span><em>{dueText(d.due_on)}</em>
            </Link>
          ))}
        </section>
      )}

      <div className="g-cars">
        {garage.map(({ car, dues, cover, missions, score }) => {
          const next = missions.find((m) => !m.done);
          const soon = [...dues].sort((a, b) => a.due_on.localeCompare(b.due_on)).slice(0, 3);
          return (
            <article className="g-car" key={car.id}>
              <Link href={`/garage/${car.id}`} className="g-car-top">
                <div className="g-pic">
                  {/* eslint-disable-next-line @next/next/no-img-element -- signed URL from private storage */}
                  {cover ? <img src={cover.url} alt="" /> : <CarArt color={car.color} />}
                </div>
                <div className="g-ring"><ScoreRing value={score} size={64} /></div>
                <h2>{car.brand} {car.model}</h2>
                <p className="meta"><span className="plate-s"><i>GR</i>{car.plate}</span> {car.year ?? ""}</p>
                <p className={`lvl lvl-${level(score).tone}`}><Icon n="trophy" s={14} /> {level(score).name}</p>
              </Link>
              <ul className="g-dues">
                {soon.length ? soon.map((d) => (
                  <li key={d.kind} className={`st-${dueState(d.due_on)}`}><i /> {dueLabel(d.kind)}<span>{fmtDate(d.due_on)}</span><em>{dueText(d.due_on)}</em></li>
                )) : <li className="muted">Δεν έχεις βάλει λήξεις ακόμα.</li>}
              </ul>
              {next && (
                <Link className="g-mission" href={next.step === "photo" ? `/garage/${car.id}?foto=1` : `/garage/new?car=${car.id}&step=${next.step}`}>
                  <Icon n="spark" s={18} /><span>Επόμενη αποστολή: <b>{next.label}</b></span><em>+{next.points}</em>
                </Link>
              )}
            </article>
          );
        })}
        <Link className="g-add" href="/garage/new"><Icon n="plus" s={28} /><b>Πρόσθεσε αυτοκίνητο</b><span>Δεύτερο αυτοκίνητο ή του σπιτιού</span></Link>
      </div>
    </>
  );
}
