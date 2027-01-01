import type { Metadata } from "next";
import BackLink from "@/components/BackLink";
import { fetchAll } from "@/lib/fetchAll";
import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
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

export default async function Page({ searchParams }: { searchParams: Promise<{ error?: string; meta?: string }> }) {
  await requireRole("admin");
  const { error, meta } = await searchParams;
  const supabase = await createClient();
  const { data } = { data: await fetchAll((a, b) => supabase.from("leads").select("area").not("area", "is", null).order("id").range(a, b)) };
  // From an Instagram/Messenger sender: prefill and link the conversation once the lead is saved.
  const { data: mi } = meta && /^\d+$/.test(meta) ? await supabase.from("meta_inbox").select("id, platform, name, username, preview").eq("id", Number(meta)).maybeSingle() : { data: null };
  const init = mi ? { name: mi.name ?? (mi.username ? "@" + mi.username : ""), source: mi.platform === "instagram" ? "Instagram DM" : "Facebook/Instagram", instagram: mi.username ? "@" + mi.username : undefined, notes: mi.preview ? `Πρώτο μήνυμα (${mi.platform === "instagram" ? "Instagram" : "Messenger"}): ${mi.preview.replace(/^[↙↗]\s*/, "")}` : undefined } : undefined;
  const areas = [...new Set((data ?? []).map((r) => r.area as string))].sort((a, b) => a.localeCompare(b, "el"));
  return (
    <div className="narrow-m">
      <BackLink href="/diaxeirisi/leads" label="CRM" />
      <h1>Νέο lead</h1>
      <p className="meta">{mi ? <>Από το μήνυμα στο {mi.platform === "instagram" ? "Instagram" : "Messenger"}: διόρθωσε την επωνυμία αν χρειάζεται. Μετά την αποθήκευση το μήνυμα και όσα έρθουν γράφονται στο ιστορικό του lead.</> : "Τα βασικά σε 20 δευτερόλεπτα, ακόμα κι έξω από το συνεργείο. Τα υπόλοιπα συμπληρώνονται και μετά."}</p>
      <Notice error={error} />
      <form action={createLead} className="panel"><Pending />
        {mi ? <input type="hidden" name="meta" value={mi.id} /> : null}
        <LeadFields areas={areas} init={init} meta={mi?.id} />
        <button className="btn full" style={{ marginTop: 14 }}><Icon n="check" s={18} /> Αποθήκευση</button>
      </form>

      <details className="panel ld-import">
        <summary><Icon n="list" s={17} /> <b>Επικόλληση πολλών από λίστα</b></summary>
        <p className="meta">Έχεις αρχείο Excel ή CSV; <Link href="/diaxeirisi/leads/eisagogi">Εισαγωγή από Excel</Link>, με αντιστοίχιση στηλών και προεπισκόπηση.</p>
        <form action={importLeads}><Pending />
          <p className="meta">Μία επιχείρηση ανά γραμμή, με τη σειρά: <b>Όνομα; Είδος; Περιοχή; Τηλέφωνο; Email; Υπεύθυνος</b>. Χωρίζεις με ελληνικό ερωτηματικό (;), κόμμα ή tab (αντιγραφή από Excel). Μόνο το όνομα είναι υποχρεωτικό. Έως 500 γραμμές.</p>
          <label htmlFor="rows">Γραμμές</label>
          <textarea id="rows" name="rows" rows={8} required placeholder={"Συνεργείο Παπαδόπουλος; Γενικό συνεργείο; Χαλάνδρι; 6912345678; info@example.gr; Γιώργος\nΕλαστικά Νίκος; Ελαστικά; Μαρούσι; 2106000000"} />
          <label htmlFor="isource">Πηγή για όλα</label>
          <select id="isource" name="source"><option value="">—</option>{SOURCES.map((s) => <option key={s}>{s}</option>)}</select>
          <button className="btn full" style={{ marginTop: 14 }}><Icon n="plus" s={18} /> Εισαγωγή</button>
        </form>
      </details>
    </div>
  );
}
