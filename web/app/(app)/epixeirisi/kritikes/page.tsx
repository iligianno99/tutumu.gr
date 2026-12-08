import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { getMyBusiness, getReviews } from "@/lib/business";
import { CRITERIA, avg, stars1 } from "@/lib/bookings";
import { fmtDate } from "@/lib/cars";
import BizTabs from "@/components/BizTabs";
import Icon from "@/components/Icon";
import Notice from "@/components/Notice";
import Pending from "@/components/Pending";
import Stars from "@/components/Stars";
import { replyReview } from "../actions";
import "../../garage.css";
import "../biz.css";

export const metadata: Metadata = { title: "Κριτικές" };

export default async function Page({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const me = await requireRole("business");
  const [data, sp] = await Promise.all([getMyBusiness(me.id), searchParams]);
  if (!data) redirect("/epixeirisi");
  const { biz } = data;
  const reviews = await getReviews(biz.id, 200);
  return (
    <>
      <BizTabs slug={biz.slug} />
      <h1>Κριτικές</h1>
      {sp.ok && <p className="toast-msg">Η απάντηση αποθηκεύτηκε.</p>}
      <Notice error={sp.error} />
      {reviews.length ? (
        <>
          <div className="rv-sum">
            <div className="rv-big"><b>{stars1(Number(biz.rating))}</b><Stars value={Number(biz.rating)} s={18} /><span className="meta">{biz.review_count} {biz.review_count === 1 ? "κριτική" : "κριτικές"}</span></div>
            <ul className="rv-crit">{CRITERIA.map(([k, l]) => {
              const v = reviews.reduce((x, r) => x + r[k], 0) / reviews.length;
              return <li key={k}><span>{l}</span><span className="bar"><i style={{ width: `${(v / 5) * 100}%` }} /></span><b>{stars1(v)}</b></li>;
            })}</ul>
          </div>
          <p className="meta">Μια ευγενική απάντηση, ακόμα και σε αρνητική κριτική, δείχνει στους επόμενους πελάτες ότι νοιάζεσαι.</p>
          <ul className="rv-list">{reviews.map((r) => (
            <li key={r.id}>
              <div className="rv-h"><b>{r.author_name || "Πελάτης"}</b><Stars value={avg(r)} s={14} /><span className="meta">{fmtDate(r.created_at.slice(0, 10))}</span></div>
              <p className="meta">{CRITERIA.map(([k, l]) => `${l} ${r[k]}/5`).join(" · ")}</p>
              {r.comment && <p>{r.comment}</p>}
              <details className="rv-rep" open={!r.reply}>
                <summary>{r.reply ? "Η απάντησή σου" : "Απάντησε"}</summary>
                <form action={replyReview} className="job-f"><Pending />
                  <input type="hidden" name="id" value={r.id} />
                  <textarea name="reply" rows={2} maxLength={1000} defaultValue={r.reply} aria-label="Απάντηση" placeholder="π.χ. Ευχαριστούμε πολύ! Σας περιμένουμε ξανά." />
                  <button className="btn sm">{r.reply ? "Αποθήκευση" : "Δημοσίευση απάντησης"}</button>
                </form>
              </details>
            </li>
          ))}</ul>
        </>
      ) : (
        <div className="empty-b"><Icon n="star" s={30} /><p><b>Δεν έχεις κριτικές ακόμα.</b> Κάθε φορά που ολοκληρώνεις ένα <Link href="/epixeirisi/rantevou">ραντεβού</Link>, ζητάμε από τον πελάτη να σε αξιολογήσει. Κριτική γράφουν μόνο πελάτες σου.</p></div>
      )}
    </>
  );
}
