import type { Metadata } from "next";
import Link from "next/link";
import { requireRole } from "@/lib/auth";
import Icon from "@/components/Icon";
import Notice from "@/components/Notice";
import Pending from "@/components/Pending";
import { SOURCES } from "@/lib/leads";
import { createLead, importLeads } from "../actions";
import LeadFields from "../LeadFields";
import "../../../garage.css";
import "../../../epixeirisi/biz.css";
import "../../admin.css";

export const metadata: Metadata = { title: "Νέο lead" };

export default async function Page({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  await requireRole("admin");
  const { error } = await searchParams;
  return (
    <div className="narrow-m">
      <Link href="/diaxeirisi/leads" className="back"><Icon n="back" s={18} /> Leads</Link>
      <h1>Νέο lead</h1>
      <Notice error={error} />
      <form action={createLead} className="panel"><Pending />
        <LeadFields />
        <button className="btn full" style={{ marginTop: 14 }}>Αποθήκευση</button>
      </form>

      <details className="panel ld-import">
        <summary><b>Εισαγωγή πολλών από λίστα</b></summary>
        <form action={importLeads}><Pending />
          <p className="meta">Μία επιχείρηση ανά γραμμή, με τη σειρά: <b>Όνομα; Είδος; Περιοχή; Τηλέφωνο; Email; Υπεύθυνος</b>. Χωρίζεις με ελληνικό ερωτηματικό (;), κόμμα ή tab (αντιγραφή από Excel). Μόνο το όνομα είναι υποχρεωτικό. Έως 500 γραμμές.</p>
          <label htmlFor="rows">Γραμμές</label>
          <textarea id="rows" name="rows" rows={8} required placeholder={"Συνεργείο Παπαδόπουλος; Γενικό συνεργείο; Χαλάνδρι; 6912345678; info@example.gr; Γιώργος\nΕλαστικά Νίκος; Ελαστικά; Μαρούσι; 2106000000"} />
          <label htmlFor="isource">Πηγή για όλα</label>
          <select id="isource" name="source"><option value="">—</option>{SOURCES.map((s) => <option key={s}>{s}</option>)}</select>
          <button className="btn full" style={{ marginTop: 14 }}>Εισαγωγή</button>
        </form>
      </details>
    </div>
  );
}
