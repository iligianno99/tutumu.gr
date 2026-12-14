import type { Metadata } from "next";
import Link from "next/link";
import { requireRole } from "@/lib/auth";
import Icon from "@/components/Icon";
import FileImport from "../FileImport";
import "../../../garage.css";
import "../../../epixeirisi/biz.css";
import "../../admin.css";

export const metadata: Metadata = { title: "Εισαγωγή leads" };

export default async function Page() {
  await requireRole("admin");
  return (
    <div className="narrow-m fi-page">
      <Link href="/diaxeirisi/leads" className="back"><Icon n="back" s={18} /> CRM</Link>
      <h1>Εισαγωγή από Excel</h1>
      <p className="meta">Ανέβασε ένα αρχείο με επιχειρήσεις. Αντιστοιχίζεις τις στήλες, βλέπεις ποια υπάρχουν ήδη και τα νέα μπαίνουν με τις πρώτες επαφές μοιρασμένες στις επόμενες εργάσιμες.</p>
      <section className="panel"><FileImport /></section>
      <p className="meta"><Icon n="shield" s={14} /> Τα leads μπαίνουν ως «Κρύο»: πρώτη επαφή μόνο προσωπικά (τηλέφωνο, επίσκεψη), όχι μαζικά μηνύματα.</p>
    </div>
  );
}
