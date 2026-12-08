import type { Metadata } from "next";
import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { getMyBusiness } from "@/lib/business";
import { bizChecklist, bizImg } from "@/lib/biz";
import Icon from "@/components/Icon";
import ScoreRing from "@/components/ScoreRing";
import Stars from "@/components/Stars";
import { createClient } from "@/lib/supabase/server";
import { stars1 } from "@/lib/bookings";
import "../garage.css";
import "./biz.css";

export const metadata: Metadata = { title: "Πίνακας επιχείρησης" };

const STATS: [string, string][] = [["views", "προβολές σελίδας"], ["call", "κλήσεις"], ["viber", "Viber"], ["whatsapp", "WhatsApp"], ["map", "οδηγίες χάρτη"], ["email", "email"], ["web", "επισκέψεις site"]];

export default async function Page() {
  const me = await requireRole("business");
  const data = await getMyBusiness(me.id);
  if (!data) return <><h1>Πίνακας</h1><p className="meta">Δεν βρέθηκε επιχείρηση σε αυτόν τον λογαριασμό. Γράψε μας για να τη συνδέσουμε.</p></>;
  const { biz, photos, services } = data;
  const list = bizChecklist(biz, photos.length, services.length);
  const done = list.filter((x) => x.done).length, pct = Math.round((done / list.length) * 100);
  const todo = list.filter((x) => !x.done);
  const supabase = await createClient();
  const nowIso = new Date().toISOString();
  const [{ count: requests }, { count: upcoming }] = await Promise.all([
    supabase.from("bookings").select("id", { count: "exact", head: true }).eq("business_id", biz.id).eq("status", "requested").gte("ends_at", nowIso),
    supabase.from("bookings").select("id", { count: "exact", head: true }).eq("business_id", biz.id).eq("status", "approved").gte("ends_at", nowIso),
  ]);
  return (
    <>
      <div className="biz-head">
        {biz.logo_path ? (
          // eslint-disable-next-line @next/next/no-img-element -- public storage URL
          <img className="biz-logo" src={bizImg(biz.logo_path)} alt="" />
        ) : <span className="biz-logo empty"><Icon n="store" s={26} /></span>}
        <div><h1>{biz.name}</h1><p className="meta">{biz.types.join(", ")}{biz.area ? ` · ${biz.area}` : ""}</p></div>
      </div>
      <div className="biz-quick">
        {biz.status === "active" && <Link className="btn" href="/epixeirisi/rantevou?nea=1" scroll={false}><Icon n="plus" s={18} /> Νέα καταχώριση</Link>}
        <Link className="btn ghost" href="/epixeirisi/stoixeia"><Icon n="edit" s={18} /> Επεξεργασία σελίδας</Link>
      </div>

      {biz.status === "pending" && (
        <div className="biz-status pending"><Icon n="info" s={20} />
          <p><b>Η σελίδα σου περιμένει έγκριση.</b> Συνήθως εγκρίνεται μέσα σε μία εργάσιμη. Στο μεταξύ συμπλήρωσέ την, για να είναι έτοιμη όταν τη δουν οι οδηγοί.</p></div>
      )}
      {biz.status === "rejected" && (
        <div className="biz-status rejected"><Icon n="info" s={20} />
          <p><b>Η σελίδα δεν εγκρίθηκε.</b> Έλεγξε ότι τα στοιχεία είναι σωστά και γράψε μας για να την ξαναδούμε.</p></div>
      )}
      {biz.status === "active" && (
        <div className="biz-status active"><Icon n="check" s={20} />
          <p><b>Η σελίδα σου είναι δημόσια.</b> Οι οδηγοί σε βρίσκουν στον κατάλογο.</p></div>
      )}

      <div className="biz-kpis">
        <Link href="/epixeirisi/rantevou?katastasi=nea" className={requests ? "hot" : undefined}><Icon n="bell" s={22} /><b>{requests ?? 0}</b><span>{requests === 1 ? "νέο αίτημα ραντεβού" : "νέα αιτήματα ραντεβού"}</span></Link>
        <Link href="/epixeirisi/rantevou?katastasi=epomena"><Icon n="cal" s={22} /><b>{upcoming ?? 0}</b><span>επόμενα ραντεβού</span></Link>
        <Link href="/epixeirisi/kritikes"><Icon n="star" s={22} /><b>{biz.review_count ? stars1(Number(biz.rating)) : "–"}</b>
          <span>{biz.review_count ? <Stars value={Number(biz.rating)} count={biz.review_count} s={13} /> : "χωρίς κριτικές ακόμα"}</span></Link>
      </div>

      <section className="biz-done">
        <ScoreRing value={pct} size={86} />
        <div>
          <h2>{pct >= 100 ? "Η σελίδα σου είναι πλήρης" : `Η σελίδα σου είναι ${pct}% έτοιμη`}</h2>
          <p className="meta">{pct >= 100 ? "Οι πλήρεις σελίδες εμφανίζονται πρώτες στον κατάλογο." : "Οι σελίδες με φωτογραφίες, υπηρεσίες και τιμές παίρνουν πολύ περισσότερες κλήσεις."}</p>
        </div>
        {todo.length > 0 && (
          <ul className="missions">{todo.map((x) => (
            <li key={x.key}><Link href={x.href}><Icon n="spark" s={16} /><span className="m-t">{x.label}</span><Icon n="chevron" s={16} /></Link></li>
          ))}</ul>
        )}
      </section>

      <div className="row" style={{ margin: "4px 0 18px" }}>
        <Link className="btn" href={`/epixeiriseis/${biz.slug}`}><Icon n="store" s={18} /> {biz.status === "active" ? "Δες τη σελίδα σου" : "Προεπισκόπηση σελίδας"}</Link>
        <span className="meta">tutumu.gr/epixeiriseis/{biz.slug}</span>
      </div>

      <h2>Τι έκαναν οι οδηγοί στη σελίδα σου</h2>
      <div className="biz-stats">{STATS.map(([k, l]) => <div key={k}><b>{biz.stats?.[k] ?? 0}</b><span>{l}</span></div>)}</div>
      {biz.status !== "active" && <p className="meta">Οι αριθμοί αρχίζουν να μετράνε μόλις εγκριθεί η σελίδα.</p>}
    </>
  );
}
