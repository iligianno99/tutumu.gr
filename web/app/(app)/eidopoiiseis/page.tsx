import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import Icon from "@/components/Icon";
import Pending from "@/components/Pending";
import { markAllRead } from "../garage/actions";
import "../garage.css";

export const metadata: Metadata = { title: "Ειδοποιήσεις" };

const when = (iso: string) => new Intl.DateTimeFormat("el-GR", { timeZone: "Europe/Athens", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));

export default async function Page() {
  const me = await getProfile();
  if (!me) redirect("/eisodos?next=/eidopoiiseis");
  const supabase = await createClient();
  const { data } = await supabase.from("notifications").select("id, subject, body, read_at, created_at").eq("user_id", me.id).order("created_at", { ascending: false }).limit(100);
  const list = data ?? [];
  const unread = list.filter((n) => !n.read_at).length;
  return (
    <div className="narrow-f">
      <div className="c-sec-h">
        <div><h1>Ειδοποιήσεις</h1><p className="meta">{unread ? `${unread} νέες` : "Όλες διαβασμένες"}</p></div>
        {unread > 0 && <form action={markAllRead}><Pending /><button className="btn ghost sm"><Icon n="check" s={16} /> Όλες διαβάστηκαν</button></form>}
      </div>
      {list.length ? (
        <ul className="notes">
          {list.map((n) => (
            <li key={n.id} className={n.read_at ? "" : "new"}>
              <span className="n-ic"><Icon n="bell" s={18} /></span>
              <div><b>{n.subject}</b><p>{n.body}</p><small>{when(n.created_at)}</small></div>
            </li>
          ))}
        </ul>
      ) : (
        <div className="empty-b"><Icon n="bell" s={30} /><p><b>Καμία ειδοποίηση ακόμα.</b> Εδώ θα βλέπεις τις υπενθυμίσεις για λήξεις, τα ραντεβού και τα μηνύματα από επιχειρήσεις.</p></div>
      )}
    </div>
  );
}
