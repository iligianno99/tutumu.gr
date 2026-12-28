import type { Metadata } from "next";
import { vocative } from "@/lib/greek";
import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { getGarage } from "@/lib/garage";
import DueSheet from "@/components/DueSheet";
import { DUE_ICON, DUE_POINTS, dueHint, dueLabel, dueState, dueText, eur, fmtDate, jobLabel, kmFmt, today, BUNDLE } from "@/lib/cars";
import { athens, dayNum, minText, dayShort, type BookingStatus } from "@/lib/bookings";
import { createClient } from "@/lib/supabase/server";
import CarArt from "@/components/CarArt";
import ScoreRing from "@/components/ScoreRing";
import Icon, { type IconName } from "@/components/Icon";
import { energy } from "@/lib/fuel";
import HideBox from "@/components/HideBox";
import NewsCard from "@/components/NewsCard";
import { latestNews, newsFor } from "@/lib/whatsnew";
import "../garage.css";

export const metadata: Metadata = { title: "Γκαράζ" };

const MAIN = ["kteo", "insurance", "road_tax", "emissions"];
const MISSION_ICON: Record<string, IconName> = { year: "cal", km: "gauge", kteo: "badge", insurance: "shield", road_tax: "receipt", service: "wrench", oil: "drop", tyres: "tyre", photo: "camera", firstjob: "book" };
type Bk = { id: string; starts_at: string; ends_at: string; slot_label: string; status: BookingStatus; car_id: string; businesses: { name: string; slug: string } | null; services: { name: string } | null };
type Jb = { id: string; kind: string; title: string; done_on: string; cost: number; businesses: { name: string } | null };
type Pr = { id: string; title: string; description: string; valid_until: string; businesses: { name: string; slug: string } | null };

export default async function Page({ searchParams }: { searchParams: Promise<{ ok?: string; car?: string }> }) {
  const me = await requireRole("owner");
  const sp = await searchParams;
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

  const car = garage.find((g) => g.car.id === sp.car) ?? garage[0];
  const { car: c, dues, cover, missions: ms, score: sc } = car;
  const supabase = await createClient();
  const now = new Date().toISOString(), d0 = today();
  const [{ data: bk }, { data: jobs }, { data: promos }, { count: toReview }, { data: spot }, { data: refRows }] = await Promise.all([
    supabase.from("bookings").select("id, starts_at, ends_at, slot_label, status, car_id, businesses(name, slug), services(name)")
      .in("status", ["requested", "approved"]).gte("ends_at", now).order("starts_at").limit(4),
    supabase.from("activities").select("id, kind, title, done_on, cost, businesses(name)").eq("car_id", c.id)
      .order("done_on", { ascending: false }).order("created_at", { ascending: false }).limit(3),
    supabase.from("promotions").select("id, title, description, valid_until, businesses!inner(name, slug, status)")
      .eq("businesses.status", "active").gte("valid_until", d0)
      .or(`brands.eq.{},brands.cs.{"${c.brand.replace(/"/g, "")}"}`).order("created_at", { ascending: false }).limit(3),
    supabase.from("activities").select("id", { count: "exact", head: true }).not("business_id", "is", null).eq("reviewed", false),
    supabase.from("parking").select("created_at, paid_until").eq("car_id", c.id).maybeSingle(),
    supabase.rpc("my_ref_business"),
  ]);
  // Signed up from a business's link or QR: book there (migration 119), until the first booking with it.
  const refBiz = ((refRows ?? []) as { name: string; slug: string; booked: boolean }[])[0];
  const bookHref = refBiz ? `/epixeiriseis/${refBiz.slug}?rantevou=1#rantevou` : "/epixeiriseis";
  // Daily tiles: where the car is parked, fuel log.
  const hm = (iso: string) => new Intl.DateTimeFormat("el-GR", { timeZone: "Europe/Athens", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(iso));
  const paidLeft = spot?.paid_until ? new Date(spot.paid_until).getTime() - Date.now() : null;
  const bookings = (bk ?? []) as unknown as Bk[];
  const recent = (jobs ?? []) as unknown as Jb[];
  const offers = (promos ?? []) as unknown as Pr[];
  const todo = ms.filter((m) => !m.done);
  const many = garage.length > 1;
  // Soonest dates first, then the main ones still missing; six on the home page, the rest on the car page.
  const set = [...dues].filter((d) => !BUNDLE.includes(d.kind)).sort((a, b) => a.due_on.localeCompare(b.due_on)).map((d) => ({ kind: d.kind, due: d.due_on as string | null }));
  const missing = MAIN.filter((k) => !dues.some((d) => d.kind === k)).map((k) => ({ kind: k, due: null as string | null }));
  const all = [...set, ...missing];
  const dates = all.slice(0, 6);

  return (
    <>
      {sp.ok === "deleted" && <p className="toast-msg">Το αυτοκίνητο διαγράφηκε.</p>}
      <p className="gh-hi">Γεια σου, {first}</p>
      {many && (
        <nav className="gh-sw" aria-label="Τα αυτοκίνητά σου">
          {garage.map((g) => (
            <Link key={g.car.id} href={`/garage?car=${g.car.id}`} className={g.car.id === c.id ? "on" : undefined} aria-current={g.car.id === c.id ? "page" : undefined}>
              <b>{g.car.brand} {g.car.model}</b><span>{g.car.plate}</span>
            </Link>
          ))}
        </nav>
      )}

      <div className="gh">
        <section className="gh-car">
          <Link href={`/garage/${c.id}`} className="gh-pic">
            {/* eslint-disable-next-line @next/next/no-img-element -- signed URL from private storage */}
            {cover ? <img src={cover.url} alt="" /> : <CarArt color={c.color} />}
            {sc >= 100 && <span className="gh-ring"><ScoreRing value={sc} size={64} /></span>}
          </Link>
          <div className="gh-id">
            <h1>{c.brand} {c.model}</h1>
            <p className="meta"><span className="plate-s"><i>GR</i>{c.plate}</span>{c.year ? ` ${c.year}` : ""}{c.km ? ` · ${kmFmt(c.km)}` : ""}</p>
          </div>
          <div className="gh-act">
            <Link className="btn yel" href={bookHref}><Icon n="cal" s={18} /> Κλείσε ραντεβού</Link>
            <Link className="btn ghost" href={`/garage/${c.id}?nea=1#vivlio`}><Icon n="plus" s={18} /> Εργασία</Link>
            <Link className="btn ghost" href={`/garage/${c.id}#vivlio`}><Icon n="book" s={18} /> Βιβλίο service</Link>
          </div>
          <div className="gh-daily">
            <Link href={`/garage/parkarisma?car=${c.id}`} className={`gh-dl${spot ? " on" : ""}${paidLeft !== null && paidLeft < 10 * 60000 ? " low" : ""}`}>
              <i className="gh-dl-ic"><Icon n="parking" s={22} /></i>
              <span><b>Πάρκινγκ</b>
                {spot && <small>{paidLeft !== null ? (paidLeft > 0 ? `Λήγει στις ${hm(spot.paid_until!)}` : "Ο χρόνος έληξε") : `Από τις ${hm(spot.created_at)}`}</small>}</span>
            </Link>
            <Link href={`/garage/${c.id}/kafsima`} className="gh-dl">
              <i className="gh-dl-ic"><Icon n={energy(c.fuel).icon} s={22} /></i>
              <span><b>{energy(c.fuel).title}</b></span>
            </Link>
          </div>
          <NewsCard latest={latestNews("owner")} text={newsFor("owner").filter((n) => n.d === latestNews("owner")).map((n) => n.t).join(", ")} />

          {todo.length > 0 && (
            <div className="gh-push">
              <div className="gh-push-top">
                <ScoreRing value={sc} size={56} />
                <p className="gh-push-h"><b>Το όχημα είναι στο {sc}%</b><span>{todo.length === 1 ? "Ένα βήμα" : `${todo.length} βήματα`} για το 100%: δεν σου ξεφεύγει καμία λήξη και έχεις τον πλήρη έλεγχο του αυτοκινήτου σου.</span></p>
              </div>
              <ul>{todo.slice(0, 3).map((m) => (
                <li key={m.key}><Link href={m.step === "photo" ? `/garage/${c.id}?foto=1` : `/garage/new?car=${c.id}&step=${m.step}`}>
                  <span className="gh-pi"><Icon n={MISSION_ICON[m.key] ?? "plus"} s={18} /></span><span>{m.label}</span><em>+{m.points}</em><Icon n="chevron" s={18} />
                </Link></li>
              ))}</ul>
              {todo.length > 3 && <Link className="gh-push-more" href={`/garage/${c.id}`}>και {todo.length - 3} ακόμα →</Link>}
            </div>
          )}

          <div className="gh-bh gh-h"><h2>Ημερομηνίες</h2>{all.length > 6 && <Link href={`/garage/${c.id}#lixeis`}>Όλες ({all.length})</Link>}</div>
          <ul className="gh-dates">
            {dates.map(({ kind, due }) => (
              <DueSheet key={kind} variant="home" carId={c.id} kind={kind} label={dueLabel(kind)} hint={dueHint(kind)} icon={DUE_ICON[kind] ?? "cal"}
                tone={due ? `st-${dueState(due)}` : "st-none"} dueOn={due ?? undefined} dateText={due ? fmtDate(due) : undefined}
                chip={due ? dueText(due) : undefined} points={DUE_POINTS[kind]} insuranceNo={c.insurance_no || undefined} />
            ))}
          </ul>
        </section>

        <div className="gh-side">
          {refBiz && !refBiz.booked && (
            <Link className="gh-ref" href={bookHref}>
              <span className="gh-ref-ic"><Icon n="cal" s={20} /></span>
              <span><b>Κλείσε ραντεβού στο {refBiz.name}</b><small>Σε έφερε στο Tutumu: διάλεξε υπηρεσία και ώρα σε ένα λεπτό.</small></span>
              <Icon n="chevron" s={18} />
            </Link>
          )}
          <section className="gh-box">
            <div className="gh-bh"><h2>Ραντεβού</h2><Link href="/rantevou">Όλα</Link></div>
            {bookings.length ? (
              <ul className="gh-bk">{bookings.map((b) => {
                const day = athens(b.starts_at).ymd;
                return (
                  <li key={b.id}>
                    <Link href="/rantevou">
                      <span className="gh-day"><small>{dayShort(day)}</small><b>{Number(day.slice(8))}</b><small>{dayNum(day).split(" ")[1]}</small></span>
                      <span className="gh-bt"><b>{b.services?.name || "Ραντεβού"}</b><small>{b.businesses?.name} · {b.slot_label || minText(athens(b.starts_at).min)}{many && b.car_id !== c.id ? ` · ${garage.find((g) => g.car.id === b.car_id)?.car.plate ?? ""}` : ""}</small></span>
                      <span className={`gh-st ${b.status}`}>{b.status === "approved" ? "Επιβεβαιώθηκε" : "Περιμένει"}</span>
                    </Link>
                  </li>
                );
              })}</ul>
            ) : (
              <p className="gh-empty">Δεν έχεις κλείσει ραντεβού. <Link href="/epixeiriseis">Βρες συνεργείο κοντά σου</Link></p>
            )}
            {!!toReview && <Link className="gh-rev" href="/rantevou"><Icon n="star" s={16} /> {toReview === 1 ? "Μία εργασία περιμένει" : `${toReview} εργασίες περιμένουν`} την κριτική σου</Link>}
          </section>

          <HideBox id="offers" title={`Προσφορές για το ${c.brand}`}>
            {offers.length ? (
              <ul className="gh-of">{offers.map((o) => (
                <li key={o.id}>
                  <Link href={`/epixeiriseis/${o.businesses?.slug}#prosfores`}>
                    <Icon n="spark" s={18} />
                    <span><b>{o.title}</b>{o.description && <small>{o.description}</small>}<small>{o.businesses?.name}{o.valid_until ? ` · έως ${fmtDate(o.valid_until)}` : ""}</small></span>
                  </Link>
                </li>
              ))}</ul>
            ) : (
              <p className="gh-empty">Δεν υπάρχουν προσφορές για το {c.brand} αυτή τη στιγμή. Όταν μια επιχείρηση κάνει προσφορά για το αυτοκίνητό σου, θα τη βλέπεις εδώ.</p>
            )}
          </HideBox>

          <section className="gh-box">
            <div className="gh-bh"><h2>Πρόσφατες εργασίες</h2><Link href={`/garage/${c.id}#vivlio`}>Βιβλίο service</Link></div>
            {recent.length ? (
              <ul className="gh-jobs">{recent.map((j) => (
                <li key={j.id}>
                  <Link href={`/garage/${c.id}#job-${j.id}`}>
                    <Icon n="wrench" s={16} />
                    <span><b>{j.title || jobLabel(j.kind)}</b><small>{fmtDate(j.done_on)}{j.businesses?.name ? ` · ${j.businesses.name}` : ""}</small></span>
                    {j.cost > 0 && <em>{eur(j.cost)}</em>}
                  </Link>
                </li>
              ))}</ul>
            ) : (
              <p className="gh-empty">Το βιβλίο service είναι άδειο. <Link href={`/garage/${c.id}?nea=1#vivlio`}>Γράψε την τελευταία εργασία</Link></p>
            )}
          </section>
        </div>
      </div>

      <p className="gh-more"><Link href="/garage/new"><Icon n="plus" s={14} /> {many ? "Πρόσθεσε αυτοκίνητο" : "Έχεις κι άλλο αυτοκίνητο;"}</Link></p>
    </>
  );
}
