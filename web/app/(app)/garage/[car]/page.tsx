import type { Metadata } from "next";
import BackLink from "@/components/BackLink";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { getCar } from "@/lib/garage";
import { dueGroups, dueLabel, dueState, dueText, eur, fmtDate, jobLabel, kmFmt, level, today, DUE_ICON, DUE_POINTS, nextServiceKm, JOB_ICON, TYRE_SCOPES, tyreScopeOf, bundleFor, BUNDLE_MONTHS, addMonths } from "@/lib/cars";
import CarArt from "@/components/CarArt";
import ScoreRing from "@/components/ScoreRing";
import Confetti from "@/components/Confetti";
import Icon, { type IconName } from "@/components/Icon";
import Notice from "@/components/Notice";
import Pending from "@/components/Pending";
import JobForm from "@/components/JobForm";
import CarPhotoEdit from "@/components/CarPhotoEdit";
import { rejectBusinessJob } from "../actions";
import DueSheet from "@/components/DueSheet";
import JobSheet from "@/components/JobSheet";
import { energy } from "@/lib/fuel";
import "../../garage.css";

export const metadata: Metadata = { title: "Αυτοκίνητο" };


type SP = { foto?: string; aporripsi?: string; ok?: string; kind?: string; next?: string; first?: string; nea?: string; job?: string; error?: string };

export default async function Page({ params, searchParams }: { params: Promise<{ car: string }>; searchParams: Promise<SP> }) {
  const me = await requireRole("owner");
  const [{ car: carId }, sp] = await Promise.all([params, searchParams]);
  const c = await getCar(carId, me.id);
  if (!c) notFound();
  const { car, dues, jobs, photos, cover, missions, score } = c;
  const lv = level(score);
  const todo = missions.filter((m) => !m.done);
  const year = today().slice(0, 4);
  const spent = jobs.reduce((s, j) => s + Number(j.cost), 0), spentYear = jobs.filter((j) => j.done_on.startsWith(year)).reduce((s, j) => s + Number(j.cost), 0);
  const dueOf = (k: string) => dues.find((d) => d.kind === k);
  const isMine = (j: (typeof jobs)[number]) => !j.business_id || j.created_by === me.id;
  const rejectJob = sp.aporripsi ? jobs.find((j) => j.id === sp.aporripsi && !isMine(j) && !j.reviewed) : undefined;
  const editJob = sp.job ? jobs.find((j) => j.id === sp.job && isMine(j)) : undefined;
  const important = jobs.filter((j) => j.important).length;
  const specs: [string, IconName, string][] = [
    ["Κυβικά", "engine", car.cc ? `${car.cc.toLocaleString("el-GR")} cc` : ""],
    ["Ίπποι", "bolt", car.hp ? `${car.hp} hp` : ""],
    ["Λάδι κινητήρα", "oil", car.oil],
    ["Ελαστικά", "tyre", car.tyres],
    ["Πίεση ελαστικών", "gauge", car.tyre_front || car.tyre_rear ? `${car.tyre_front || "—"} / ${car.tyre_rear || "—"} PSI` : ""],
    ["Αριθμός πλαισίου", "badge", car.vin],
  ];
  const specsSet = specs.filter(([, , v]) => v).length;
  const nk = nextServiceKm(car, jobs);

  const toast = sp.ok === "job" ? `Μπήκε στο βιβλίο service!${sp.next && sp.kind ? ` Επόμενη ${dueLabel(sp.kind).toLowerCase()}: ${fmtDate(sp.next)}.` : ""}`
    : sp.ok === "due" ? `${dueLabel(sp.kind ?? "")}: αποθηκεύτηκε. Θα σου θυμίσουμε έγκαιρα.` : sp.ok === "photo" ? "Η φωτογραφία αποθηκεύτηκε." : sp.ok === "car" ? "Τα στοιχεία αποθηκεύτηκαν." : sp.ok === "specs" ? "Τα στοιχεία αποθηκεύτηκαν." : sp.ok === "jobedit" ? "Η εργασία αποθηκεύτηκε." : sp.ok === "invite" ? "Το αυτοκίνητο μπήκε στο γκαράζ σου μαζί με ό,τι κατέγραψε η επιχείρηση." : sp.ok === "rejected" ? "Η εργασία αφαιρέθηκε και η επιχείρηση ενημερώθηκε." : "";

  // Last real tyre change (a rotation is not one), shown in the «Έλεγχος ελαστικών» sheet.
  const tyreScope = (t: string) => TYRE_SCOPES.find((x) => x.title === t);
  const lastTyres = jobs.find((j) => j.kind === "tyres" && tyreScopeOf(j.title) !== "rotate");
  // «Πακέτο service»: due by the service date + BUNDLE_MONTHS → change them at that service.
  const svc = dueOf("service")?.due_on, packBy = svc ? addMonths(svc, BUNDLE_MONTHS) : addMonths(today(), BUNDLE_MONTHS);
  const pack = bundleFor(car.fuel).map((k) => { const d = dueOf(k); return { kind: k, label: dueLabel(k), icon: DUE_ICON[k], date: d ? fmtDate(d.due_on) : undefined, soon: !!d && d.due_on <= packBy }; });
  const dueRow = (k: string, label: string, hint: string) => {
    const d = dueOf(k);
    return (
      <DueSheet key={k} carId={car.id} kind={k} label={label} hint={hint} icon={DUE_ICON[k]} tone={d ? `st-${dueState(d.due_on)}` : "st-none"}
        dueOn={d?.due_on} dateText={d ? fmtDate(d.due_on) : undefined} chip={d ? dueText(d.due_on) : undefined}
        extra={d && k === "service" && nk ? ` ή στα ${kmFmt(nk)}` : undefined} points={DUE_POINTS[k]} pack={k === "service" ? pack : undefined} last={k === "tyres" && lastTyres ? `${fmtDate(lastTyres.done_on)}${lastTyres.km ? ` · ${kmFmt(lastTyres.km)}` : ""}${tyreScope(lastTyres.title) ? ` (${tyreScope(lastTyres.title)!.label.toLowerCase()})` : ""}` : undefined} insuranceNo={car.insurance_no || undefined} />
    );
  };

  return (
    <>
      {sp.first && sp.ok === "job" && <Confetti />}
      {toast && <p className="toast-msg">{sp.first ? "+10 πόντοι! " : ""}{toast}</p>}
      <BackLink href="/garage" label="Γκαράζ" />

      <section className="c-hero">
        <div className="c-pic">
          {/* eslint-disable-next-line @next/next/no-img-element -- signed URL from private storage */}
          {cover ? <img src={cover.url} alt={`${car.brand} ${car.model}`} /> : <CarArt color={car.color} />}
          <Link className="ibtn dark c-cam" href={`/garage/${car.id}?foto=1`} scroll={false} aria-label={cover ? "Αλλαγή φωτογραφίας" : "Πρόσθεσε φωτογραφία"}><Icon n="camera" s={20} /></Link>
        </div>
        <div className="c-info">
          <h1>{car.brand} {car.model}</h1>
          <p><span className="plate-s"><i>GR</i>{car.plate}</span></p>
          <p className="meta">{[car.year, car.km ? kmFmt(car.km) : null, car.fuel].filter(Boolean).join(" · ")}</p>
          <div className="c-btns">
            <Link className="c-btn" href={`/garage/${car.id}/edit`}><i><Icon n="edit" s={20} /></i>Επεξεργασία</Link>
            <Link className="c-btn" href={`/garage/${car.id}/kafsima`}><i><Icon n={energy(car.fuel).icon} s={20} /></i>{energy(car.fuel).title}</Link>
            <Link className="c-btn" href={`/garage/parkarisma?car=${car.id}`}><i><Icon n="parking" s={20} /></i>Πάρκινγκ</Link>
          </div>
        </div>
      </section>

      <Notice error={sp.error} />

      {score < 100 && (
      <section className={`c-score lvl-bg-${lv.tone}`}>
        <ScoreRing value={score} size={92} />
        <div className="c-score-t">
          <p className={`lvl lvl-${lv.tone}`}><Icon n="trophy" s={14} /> {lv.name}</p>
          <h2>{score >= 100 ? "Πλήρες προφίλ αυτοκινήτου" : `${score} από 100 πόντους`}</h2>
          <p className="meta">{score >= 100 ? "Τα έχεις όλα στη θέση τους. Θα σου θυμίζουμε κάθε λήξη έγκαιρα." : `Συμπλήρωσε ό,τι λείπει για να μη χάσεις καμία λήξη.${lv.next ? ` Ακόμα ${lv.next - score} για το επόμενο επίπεδο.` : ""}`}</p>
        </div>
        {todo.length > 0 && (
          <div className="ms-wrap">
            <ul className="missions">
              {todo.map((m) => <li key={m.key}><Link href={m.step === "photo" ? `/garage/${car.id}?foto=1` : `/garage/new?car=${car.id}&step=${m.step}`} scroll={m.step !== "photo"}><Icon n="spark" s={16} /><span className="m-t">{m.label}</span><em>+{m.points}</em><Icon n="chevron" s={16} /></Link></li>)}
            </ul>
            <details className="ms-done"><summary><Icon n="check" s={16} /> {missions.length - todo.length} ολοκληρωμένες αποστολές</summary>
              <ul className="missions">{missions.filter((m) => m.done).map((m) => <li key={m.key} className="done"><Icon n="check" s={16} /><span className="m-t">{m.label}</span><em>+{m.points}</em></li>)}</ul>
            </details>
          </div>
        )}
      </section>
      )}

      <section id="stoixeia" className="c-sec">
        <div className="c-sec-h"><h2>Επιπλέον στοιχεία</h2><Link className="btn ghost sm" href={`/garage/${car.id}/stoixeia`}><Icon n="edit" s={16} /> {specsSet ? "Επεξεργασία" : "Προσθήκη"}</Link></div>
        <div className="specs">{specs.map(([k, ic, v]) => (
          <Link key={k} href={`/garage/${car.id}/stoixeia`} className={`sp${v ? "" : " empty"}`}>
            <span className="sp-i"><Icon n={ic} s={20} /></span>
            <span><small>{k}</small><b>{v || "Προσθήκη"}</b></span>
          </Link>
        ))}</div>
      </section>

      <section id="lixeis" className="c-sec">
        <h2>Ημερομηνίες</h2>
        {dueGroups().map((g) => (
          <div key={g.key} className="due-g">
            <h3><Icon n={g.icon} s={18} /> {g.label}</h3>
            <ul className="dues">{g.items.map((d) => dueRow(d.kind, d.label, d.hint))}</ul>
          </div>
        ))}
      </section>

      <section id="vivlio" className="c-sec">
        <div className="c-sec-h">
          <h2><Icon n="book" s={20} /> Βιβλίο service</h2>
          <Link className="btn" href={`/garage/${car.id}?nea=1#vivlio`} scroll={false}><Icon n="plus" s={18} /> Εργασία</Link>
        </div>
        {jobs.length > 0 && (
          <div className="stats">
            <div><b>{jobs.length}</b><span>εργασίες</span></div>
            <div><b>{eur(spentYear)}</b><span>φέτος</span></div>
            <div><b>{eur(spent)}</b><span>συνολικά</span></div>
            {important > 0 && <div className="st-imp"><b>{important}</b><span>σημαντικές</span></div>}
          </div>
        )}
        {jobs.length ? (
          <ol className="jobs">
            {jobs.map((j) => {
              const ph = photos.filter((p) => p.activity_id === j.id);
              const mine = isMine(j);
              return (
                <li key={j.id} id={`job-${j.id}`} className={j.important ? "imp" : undefined}>
                  <span className="j-dot" />
                  <div className="j-b">
                    {j.important && <p className="j-imp"><Icon n="star" s={14} /> Σημαντική εργασία</p>}
                    <div className="j-h"><b>{j.title || jobLabel(j.kind)}</b>{Number(j.cost) > 0 && <em>{eur(Number(j.cost))}</em>}</div>
                    <p className="meta"><Icon n="cal" s={14} /> {fmtDate(j.done_on)}{j.km ? ` · ${kmFmt(j.km)}` : ""}{j.title && j.title !== jobLabel(j.kind) ? ` · ${jobLabel(j.kind)}` : ""}</p>
                    {j.businesses && <p className="j-biz"><Icon n="store" s={14} /> <Link href={`/epixeiriseis/${j.businesses.slug}`}>{j.businesses.name}</Link>
                      {j.reviewed === false && <Link className="btn sm" href={`/rantevou?kritiki=${j.id}`}><Icon n="star" s={15} /> Αξιολόγησε</Link>}</p>}
                    {j.business_comment && <p className="j-c"><b>Από την επιχείρηση:</b> {j.business_comment}</p>}
                    {j.owner_comment && <p className="j-c">{j.owner_comment}</p>}
                    {ph.length > 0 && <div className="thumbs">{ph.map((p) => (
                      // eslint-disable-next-line @next/next/no-img-element -- signed URL from private storage
                      <a key={p.id} href={p.url} target="_blank" rel="noreferrer"><img src={p.url} alt="" loading="lazy" /></a>
                    ))}</div>}
                    {(mine || !j.reviewed) && <JobSheet carId={car.id} jobId={j.id} mine={mine} title={j.title || jobLabel(j.kind)} kindLabel={jobLabel(j.kind)}
                      icon={JOB_ICON[j.kind] ?? "wrench"} meta={`${fmtDate(j.done_on)}${j.km ? ` · ${kmFmt(j.km)}` : ""}${Number(j.cost) > 0 ? ` · ${eur(Number(j.cost))}` : ""}`} />}
                  </div>
                </li>
              );
            })}
          </ol>
        ) : (
          <div className="empty-b">
            <Icon n="book" s={30} />
            <p><b>Το βιβλίο είναι άδειο.</b> Γράψε την πρώτη εργασία (service, λάδια, ελαστικά) και πάρε +10 πόντους.</p>
          </div>
        )}
      </section>

      {sp.nea && (
        <div className="modal m-sheet" role="dialog" aria-modal="true" aria-labelledby="nea-h">
          <Link href={`/garage/${car.id}#vivlio`} className="modal-bg" aria-label="Κλείσιμο" scroll={false} />
          <div className="modal-c">
            <header className="ds-h"><span className="d-ic"><Icon n="plus" s={22} /></span>
              <div><h3 id="nea-h">Νέα εργασία</h3><p>{car.brand} {car.model}{car.plate ? ` · ${car.plate}` : ""}</p></div>
              <Link className="ds-x" href={`/garage/${car.id}#vivlio`} aria-label="Κλείσιμο" scroll={false}><Icon n="x" s={20} /></Link></header>
            <JobForm carId={car.id} km={car.km} first={jobs.length === 0} dues={dues} fuel={car.fuel} />
          </div>
        </div>
      )}

      {sp.foto && <CarPhotoEdit carId={car.id} name={`${car.brand} ${car.model}`} photo={cover?.url} close={`/garage/${car.id}`} />}

      {rejectJob && (
        <div className="modal m-sheet" role="alertdialog" aria-modal="true" aria-labelledby="rej-h" aria-describedby="rej-d">
          <Link href={`/garage/${car.id}#job-${rejectJob.id}`} className="modal-bg" aria-label="Άκυρο" scroll={false} />
          <div className="modal-c narrow-m">
            <div className="modal-h"><h2 id="rej-h">Αφαίρεση εργασίας από το βιβλίο service;</h2><Link className="ibtn dark" href={`/garage/${car.id}#job-${rejectJob.id}`} aria-label="Άκυρο" scroll={false}><Icon n="x" /></Link></div>
            <div className="rej-job"><b>{rejectJob.title || jobLabel(rejectJob.kind)}</b><span className="meta">{fmtDate(rejectJob.done_on)}{rejectJob.businesses ? ` · ${rejectJob.businesses.name}` : ""}</span></div>
            <p id="rej-d">Η εργασία θα αφαιρεθεί από το βιβλίο service του {car.brand} {car.model} και η επιχείρηση θα ειδοποιηθεί ότι δεν την αναγνώρισες. Δεν γίνεται να την πάρεις πίσω.</p>
            <form action={rejectBusinessJob} className="rej-act"><Pending /><input type="hidden" name="car" value={car.id} /><input type="hidden" name="id" value={rejectJob.id} />
              <button className="btn danger full"><Icon n="x" s={18} /> Αφαίρεση εργασίας</button>
              <Link className="btn no full" href={`/garage/${car.id}#job-${rejectJob.id}`} scroll={false}>Την κρατάω</Link>
            </form>
          </div>
        </div>
      )}

      {editJob && (
        <div className="modal m-sheet" role="dialog" aria-modal="true" aria-labelledby="edit-h">
          <Link href={`/garage/${car.id}#job-${editJob.id}`} className="modal-bg" aria-label="Κλείσιμο" scroll={false} />
          <div className="modal-c">
            <header className="ds-h"><span className="d-ic"><Icon n={JOB_ICON[editJob.kind] ?? "wrench"} s={22} /></span>
              <div><h3 id="edit-h">Επεξεργασία εργασίας</h3><p>{editJob.title || jobLabel(editJob.kind)} · {fmtDate(editJob.done_on)}</p></div>
              <Link className="ds-x" href={`/garage/${car.id}#job-${editJob.id}`} aria-label="Κλείσιμο" scroll={false}><Icon n="x" s={20} /></Link></header>
            <JobForm carId={car.id} km={car.km} first={false} dues={dues} fuel={car.fuel} job={editJob} photos={photos.filter((p) => p.activity_id === editJob.id)} />
          </div>
        </div>
      )}
    </>
  );
}
