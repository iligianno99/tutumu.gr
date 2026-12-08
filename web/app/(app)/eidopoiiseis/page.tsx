import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import Icon from "@/components/Icon";
import Pending from "@/components/Pending";
import { markAllRead } from "../garage/actions";
import NoteList from "@/components/NoteList";
import "../garage.css";

export const metadata: Metadata = { title: "Ειδοποιήσεις" };

const when = (iso: string) => new Intl.DateTimeFormat("el-GR", { timeZone: "Europe/Athens", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));

export default async function Page() {
  const me = await getProfile();
  if (!me) redirect("/eisodos?next=/eidopoiiseis");
  const supabase = await createClient();
  const { data } = await supabase.from("notifications").select("id, subject, body, link, read_at, created_at").eq("user_id", me.id).order("created_at", { ascending: false }).limit(100);
  const list = data ?? [];
  const unread = list.filter((n) => !n.read_at).length;
  return (
    <div className="narrow-f">
      <div className="c-sec-h">
        <div><h1>Ειδοποιήσεις</h1><p className="meta">{unread ? `${unread} νέες` : "Όλες διαβασμένες"}</p></div>
        {unread > 0 && <form action={markAllRead}><Pending /><button className="btn ghost sm"><Icon n="check" s={16} /> Όλες διαβάστηκαν</button></form>}
      </div>
      {list.length ? (
        <>
          <NoteList notes={list.map((n) => ({ id: n.id, subject: n.subject, body: n.body, link: n.link ?? "", read: !!n.read_at, when: when(n.created_at) }))} />
          {unread > 0 && <p className="meta n-hint">Πάτα μια ειδοποίηση για να ανοίξει η σελίδα της. Σύρε την αριστερά για να τη σημειώσεις διαβασμένη.</p>}
        </>
      ) : (
        <div className="empty-b"><Icon n="bell" s={30} /><p><b>Καμία ειδοποίηση ακόμα.</b> Εδώ θα βλέπεις τις υπενθυμίσεις για λήξεις, τα ραντεβού και τα μηνύματα από επιχειρήσεις.</p></div>
      )}
    </div>
  );
}
