import type { Metadata } from "next";
import BackLink from "@/components/BackLink";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { SITE } from "@/lib/site";
import Notice from "@/components/Notice";
import Pending from "@/components/Pending";
import TemplateEditor from "@/components/TemplateEditor";
import { AUDIENCES, TPL_COLS, type Tpl } from "@/lib/emailTemplates";
import { resetTemplate, saveTemplate } from "../actions";
import "../../admin.css";

export const metadata: Metadata = { title: "Επεξεργασία μηνύματος" };
const OK: Record<string, string> = { saved: "Αποθηκεύτηκε. Τα επόμενα μηνύματα θα φύγουν με το νέο κείμενο.", reset: "Επανήλθε το αρχικό κείμενο." };

export default async function Page({ params, searchParams }: { params: Promise<{ key: string }>; searchParams: Promise<{ ok?: string; error?: string }> }) {
  await requireRole("admin");
  const [{ key }, sp] = await Promise.all([params, searchParams]);
  const supabase = await createClient();
  const { data } = await supabase.from("email_templates").select(TPL_COLS).eq("key", key).maybeSingle();
  if (!data) notFound();
  const t = data as Tpl;
  const changed = t.emoji !== t.def_emoji || t.subject !== t.def_subject || t.body !== t.def_body || t.button !== t.def_button || t.sms !== t.def_sms;
  return (
    <>
      <BackLink href="/diaxeirisi/minimata" label="Όλα τα μηνύματα" />
      <p className="meta" style={{ marginBottom: 0 }}>{AUDIENCES.find(([a]) => a === t.audience)?.[1]}</p>
      <h1 style={{ marginTop: 4 }}>{t.label}</h1>
      <p className="meta">{t.about}</p>
      <Notice error={sp.error} info={sp.ok ? OK[sp.ok] : undefined} />
      <form action={saveTemplate}>
        <Pending />
        <input type="hidden" name="key" value={t.key} />
        <TemplateEditor key={t.updated_at ?? ""} t={t} site={SITE} />
      </form>
      {changed && (
        <form action={resetTemplate} className="tpl-reset">
          <Pending />
          <input type="hidden" name="key" value={t.key} />
          <button className="btn ghost sm">Επαναφορά αρχικού κειμένου</button>
        </form>
      )}
    </>
  );
}
