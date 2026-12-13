import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { getCar } from "@/lib/garage";
import { DUE_KINDS, dueLabel, dueState, dueText, eur, fmtDate, jobLabel, kmFmt, level, today } from "@/lib/cars";
import CarArt from "@/components/CarArt";
import ScoreRing from "@/components/ScoreRing";
import Confetti from "@/components/Confetti";
import Icon, { type IconName } from "@/components/Icon";
import Notice from "@/components/Notice";
import Pending from "@/components/Pending";
import DateInput from "@/components/DateInput";
import JobForm from "@/components/JobForm";
import CarPhotoEdit from "@/components/CarPhotoEdit";
import { saveDueForm, removeDue, deleteJob, rejectBusinessJob } from "../actions";
import "../../garage.css";

export const metadata: Metadata = { title: "Αυτοκίνητο" };

const DUE_ICON: Record<string, IconName> = { kteo: "badge", insurance: "shield", road_tax: "receipt", service: "wrench", oil: "drop", tyres: "tyre", battery: "spark", wipers: "drop", emissions: "spark" };
const POINTS: Record<string, number> = { kteo: 15, insurance: 15, road_tax: 10, service: 10, oil: 5, tyres: 5 };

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
    ["Λάδι κινητήρα", "drop", car.oil],
    ["Ελαστικά", "tyre", car.tyres],
    ["Πίεση ελαστικών", "gauge", car.tyre_front || car.tyre_rear ? `${car.tyre_front || "—"} / ${car.tyre_rear || "—"} PSI` : ""],
    ["Αριθμός πλαισίου", "badge", car.vin],
  ];
  const specsSet = specs.filter(([, , v]) => v).length;

  const toast = sp.ok === "job" ? `Μπήκε στο βιβλίο service!${sp.next && sp.kind ? ` Επόμενη ${dueLabel(sp.kind).toLowerCase()}: ${fmtDate(sp.next)}.` : ""}`
    : sp.ok === "due" ? `${dueLabel(sp.kind ?? "")}: αποθηκεύτηκε. Θα σου θυμίσουμε έγκαιρα.` : sp.ok === "photo" ? "Η φωτογραφία αποθηκεύτηκε." : sp.ok === "car" ? "Τα στοιχεία αποθηκεύτηκαν." : sp.ok === "specs" ? "Τα στοιχεία αποθηκεύτηκαν." : sp.ok === "jobedit" ? "Η εργασία αποθηκεύτηκε." : sp.ok === "invite" ? "Το αυτοκίνητο μπήκε στο γκαράζ σου μαζί με ό,τι κατέγραψε η επιχείρηση." : sp.ok === "rejected" ? "Η εργασία αφαιρέθηκε και η επιχείρηση ενημερώθηκε." : "";

  const dueRow = (k: string, label: string, hint: string) => {
    const d = dueOf(k), pts = POINTS[k];
    return (
      <li key={k} className={d ? `st-${dueState(d.due_on)}` : "st-none"}>
        <details>
          <summary>
            <span className="d-ic"><Icon n={DUE_ICON[k]} s={20} /></span>
            <span className="d-t"><b>{label}</b>{d ? <small>{fmtDate(d.due_on)}{k === "insurance" && car.insurance_no ? ` · ${car.insurance_no}` : ""}</small> : <small>Δεν έχει μπει</small>}</span>
            {d ? <em className="d-chip">{dueText(d.due_on)}</em> : <em className="d-add">Πρόσθεσε{pts ? ` +${pts}` : ""}</em>}
          </summary>
          <form action={saveDueForm} className="d-form"><Pending />
            <input type="hidden" name="car" value={car.id} /><input type="hidden" name="kind" value={k} />
            <p className="meta">{hint}</p>
            {k === "insurance" && <>
              <label htmlFor="insurance_no">Αριθμός ασφαλιστηρίου και εταιρεία <span className="opt">προαιρετικό</span></label>
              <input id="insurance_no" name="insurance_no" defaultValue={car.insurance_no} maxLength={60} placeholder="π.χ. 882104, Interamerican" className="ins-no" />
              <label>Ημερομηνία λήξης</label>
            </>}
            <div className="row"><DateInput name="due_on" defaultValue={d?.due_on} required aria-label={`Λήξη: ${label}`} /><button className="btn">Αποθήκευση</button></div>
          </form>
          {d && <form action={removeDue} className="d-rm"><Pending /><input type="hidden" name="car" value={car.id} /><input type="hidden" name="kind" value={k} /><button className="link-btn">Αφαίρεση λήξης</button></form>}
        </details>
      </li>
    );
  };

  return (
    <>
      {sp.first && sp.ok === "job" && <Confetti />}
      {toast && <p className="toast-msg">{sp.first ? "+10 πόντοι! " : ""}{toast}</p>}
      <Link href="/garage" className="back"><Icon n="back" s={18} /> Γκαράζ</Link>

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
          <Link className="btn ghost sm" href={`/garage/${car.id}/edit`}><Icon n="edit" s={16} /> Επεξεργασία</Link>
        </div>
      </section>

      <Notice error={sp.error} />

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
        <ul className="dues">{DUE_KINDS.map((d) => dueRow(d.kind, d.label, d.hint))}</ul>
      </section>

      <section id="vivlio" className="c-sec">
        <div className="c-sec-h">
          <h2>Βιβλίο service</h2>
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
                    {mine && (
                      <details className="j-more"><summary aria-label="Περισσότερα">⋯</summary>
                        <Link className="link-btn" href={`/garage/${car.id}?job=${j.id}#job-${j.id}`} scroll={false}><Icon n="edit" s={16} /> Επεξεργασία</Link>
                        <form action={deleteJob}><Pending /><input type="hidden" name="car" value={car.id} /><input type="hidden" name="id" value={j.id} />
                          <button className="link-btn danger"><Icon n="trash" s={16} /> Διαγραφή εργασίας</button></form>
                      </details>
                    )}
                    {!mine && !j.reviewed && (
                      <details className="j-more"><summary aria-label="Περισσότερα">⋯</summary>
                        <Link className="link-btn danger" href={`/garage/${car.id}?aporripsi=${j.id}#job-${j.id}`} scroll={false}><Icon n="x" s={16} /> Δεν την αναγνωρίζω</Link>
                      </details>
                    )}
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
        <div className="modal" role="dialog" aria-modal="true" aria-labelledby="nea-h">
          <Link href={`/garage/${car.id}#vivlio`} className="modal-bg" aria-label="Κλείσιμο" scroll={false} />
          <div className="modal-c">
            <div className="modal-h"><h2 id="nea-h">Νέα εργασία</h2><Link className="ibtn dark" href={`/garage/${car.id}#vivlio`} aria-label="Κλείσιμο" scroll={false}><Icon n="x" /></Link></div>
            <JobForm carId={car.id} km={car.km} first={jobs.length === 0} dues={dues} />
          </div>
        </div>
      )}

      {sp.foto && <CarPhotoEdit carId={car.id} name={`${car.brand} ${car.model}`} photo={cover?.url} close={`/garage/${car.id}`} />}

      {rejectJob && (
        <div className="modal" role="alertdialog" aria-modal="true" aria-labelledby="rej-h" aria-describedby="rej-d">
          <Link href={`/garage/${car.id}#job-${rejectJob.id}`} className="modal-bg" aria-label="Άκυρο" scroll={false} />
          <div className="modal-c narrow-m">
            <div className="modal-h"><h2 id="rej-h">Δεν αναγνωρίζεις αυτή την εργασία;</h2><Link className="ibtn dark" href={`/garage/${car.id}#job-${rejectJob.id}`} aria-label="Άκυρο" scroll={false}><Icon n="x" /></Link></div>
            <div className="rej-job"><b>{rejectJob.title || jobLabel(rejectJob.kind)}</b><span className="meta">{fmtDate(rejectJob.done_on)}{rejectJob.businesses ? ` · ${rejectJob.businesses.name}` : ""}</span></div>
            <p id="rej-d">Η εργασία θα αφαιρεθεί από το βιβλίο service του {car.brand} {car.model} και η επιχείρηση θα ειδοποιηθεί ότι δεν την αναγνώρισες. Αυτό δεν αναιρείται.</p>
            <form action={rejectBusinessJob} className="rej-act"><Pending /><input type="hidden" name="car" value={car.id} /><input type="hidden" name="id" value={rejectJob.id} />
              <button className="btn danger full"><Icon n="x" s={18} /> Ναι, αφαίρεσέ την</button>
              <Link className="btn ghost full" href={`/garage/${car.id}#job-${rejectJob.id}`} scroll={false}>Άκυρο, την κρατάω</Link>
            </form>
          </div>
        </div>
      )}

      {editJob && (
        <div className="modal" role="dialog" aria-modal="true" aria-labelledby="edit-h">
          <Link href={`/garage/${car.id}#job-${editJob.id}`} className="modal-bg" aria-label="Κλείσιμο" scroll={false} />
          <div className="modal-c">
            <div className="modal-h"><h2 id="edit-h">Επεξεργασία εργασίας</h2><Link className="ibtn dark" href={`/garage/${car.id}#job-${editJob.id}`} aria-label="Κλείσιμο" scroll={false}><Icon n="x" /></Link></div>
            <JobForm carId={car.id} km={car.km} first={false} dues={dues} job={editJob} photos={photos.filter((p) => p.activity_id === editJob.id)} />
          </div>
        </div>
      )}
    </>
  );
}
