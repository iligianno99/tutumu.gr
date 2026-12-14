import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Icon, { type IconName } from "@/components/Icon";
import StickyBook from "@/components/StickyBook";
import { createClient } from "@/lib/supabase/server";
import { getProfile } from "@/lib/auth";
import { jobLabel } from "@/lib/cars";
import type { LeadProfile } from "@/lib/leadProfile";
import Seen from "./Seen";
import "../../(app)/garage.css";
import "../../epixeiriseis/dir.css";

// «Έτοιμη σελίδα»: what a sales lead's Tutumu page would look like, built from leads.profile (lib/leadProfile.ts).
// Private by token (noindex, blocked in robots); the button signs up through the lead's link, and
// lead_claim_on_business() then fills the real page with the same data.

type P = { params: Promise<{ token: string }> };
type Page = { name: string; type: string | null; area: string | null; address: string | null; phone: string | null; profile: Partial<LeadProfile> };

export const metadata: Metadata = { title: "Η σελίδα σας στο Tutumu", robots: { index: false, follow: false } };

const DAYS_TEXT = "Δευτέρα–Παρασκευή 08:00–17:00";
const WINS: [IconName, string, string][] = [
  ["redo", "Οι πελάτες σας ξαναγυρίζουν", "Κάθε εργασία μπαίνει στο βιβλίο service του πελάτη, και του θυμίζουμε το επόμενο service ή ΚΤΕΟ. Η υπενθύμιση τον φέρνει σε εσάς."],
  ["cal", "Ραντεβού online, όπως θέλετε", "Σε ώρα, σε χρονικά παράθυρα (π.χ. πρωί) ή καθόλου online. Εσείς εγκρίνετε."],
  ["users", "Πελατολόγιο στο κινητό", "Ιστορικό κάθε αυτοκινήτου, ραντεβού και τζίρος ανά πελάτη. Πρόσκληση με Viber ή SMS."],
  ["star", "Κριτικές μόνο από πραγματικούς πελάτες", "Γράφουν μόνο όσοι έκαναν εργασία σε εσάς, και απαντάτε δημόσια."],
];

export default async function ReadyPage({ params }: P) {
  const { token: raw } = await params;
  const token = raw.replace(/[^0-9a-f]/g, "").slice(0, 64);
  if (token.length < 16) notFound();
  const supabase = await createClient();
  const [{ data }, me] = await Promise.all([supabase.rpc("lead_page", { p_token: token }), getProfile()]);
  const l = data as Page | null;
  if (!l) notFound();
  const p = l.profile ?? {};
  const services = p.services ?? [];
  const brands = p.brands ?? [];
  const signup = `/eggrafi/epixeirisi?lead=${token}`;
  const where = [l.address, l.area && !(l.address ?? "").includes(l.area) ? l.area : ""].filter(Boolean).join(", ");

  return (
    <main className="wrap bp">
      {me?.role !== "admin" && <Seen token={token} />}
      <p className="biz-preview"><Icon n="info" s={18} /> Ετοιμάσαμε αυτή τη σελίδα για εσάς από δημόσια στοιχεία. Δεν φαίνεται στους οδηγούς μέχρι να την ενεργοποιήσετε.</p>

      <section className="bp-hero">
        <div className="bp-cover" style={{ background: "#170a96" }}><Icon n="store" s={56} /></div>
        <div className="bp-id">
          <span className="biz-logo lg empty"><Icon n="store" s={30} /></span>
          <div>
            <h1>{l.name}</h1>
            <p className="meta">{l.type ?? "Συνεργείο αυτοκινήτων"}</p>
            <p className="bcard-m meta">Χωρίς κριτικές ακόμα</p>
            {where && <p className="bcard-m"><Icon n="pin" s={14} /><span>{where}</span></p>}
            <p className="bcard-m"><Icon n="clock" s={14} /><span>{DAYS_TEXT} <span className="meta">(το αλλάζετε)</span></span></p>
          </div>
        </div>
        <Link className="btn yel lg full bp-book" href={signup}><Icon n="check" s={20} /> Ενεργοποίηση σελίδας, δωρεάν</Link>
        <p className="meta rp-sub">2 λεπτά · χωρίς κάρτα · τα στοιχεία είναι ήδη συμπληρωμένα</p>
        <p className="meta rp-sub">Έτσι θα σας βρίσκουν οι οδηγοί:</p>
        <div className="bp-act rp-mock" aria-label="Κουμπιά που θα βλέπουν οι οδηγοί">
          {([["cal", "Ραντεβού"], ["phone", "Κλήση"], ["chat", "Viber"], ["pin", "Οδηγίες"]] as [IconName, string][]).map(([i, t]) => <span key={t} className="btn ghost"><Icon n={i} s={18} /> {t}</span>)}
        </div>
      </section>

      <div className="bp-grid">
        <div>
          {p.description && <section className="c-sec"><h2>Σχετικά</h2><p className="bp-desc">{p.description}</p></section>}
          <section className="c-sec">
            <h2>Υπηρεσίες και τιμές</h2>
            {services.length ? (
              <ul className="svc-list pub">{services.map((s) => (
                <li key={s.name}><div className="svc-t"><b>{s.name}</b><span className="meta">{jobLabel(s.kind)}</span></div><em>Κατόπιν εκτίμησης</em></li>
              ))}</ul>
            ) : <p className="meta">Μετά την εγγραφή προσθέτετε τις υπηρεσίες σας σε ένα λεπτό.</p>}
            <p className="meta">Τιμές, διάρκεια, φωτογραφίες και λογότυπο τα βάζετε εσείς μετά την εγγραφή.</p>
          </section>
          <section className="c-sec">
            <h2>Τι κερδίζετε</h2>
            <ul className="rp-wins">{WINS.map(([i, t, d]) => <li key={t}><span className="rp-ic" aria-hidden><Icon n={i} s={20} /></span><div><b>{t}</b><span>{d}</span></div></li>)}</ul>
          </section>
        </div>
        <aside>
          <section className="panel"><h2>Μάρκες</h2><p>{brands.length ? brands.join(", ") : "Όλες οι μάρκες"}</p></section>
          <section className="panel">
            <h2>Κάτι δεν είναι σωστό;</h2>
            <p className="meta">Όλα αλλάζουν από τη σελίδα σας μετά την εγγραφή. Ή γράψτε μας στο <a href="mailto:hello@tutumu.gr">hello@tutumu.gr</a>.</p>
          </section>
        </aside>
      </div>
      <Link className="btn yel lg full rp-end" href={signup}><Icon n="check" s={20} /> Ενεργοποίηση σελίδας, δωρεάν</Link>
      <StickyBook href={signup} name={l.name} note="Δωρεάν, χωρίς κάρτα" label="Ενεργοποίηση" icon="check" />
    </main>
  );
}
