import type { Metadata } from "next";
import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { setBusinessStatus } from "./actions";
import Pending from "@/components/Pending";
import Icon, { type IconName } from "@/components/Icon";
import { today } from "@/lib/cars";
import { addDays } from "@/lib/bookings";
import type { AdminUser } from "@/lib/adminUsers";
import { Kpi, NorthStar, type Growth, type Activity } from "./growth";
import "../garage.css";
import "../epixeirisi/biz.css";
import "./admin.css";

export const metadata: Metadata = { title: "Πίνακας ελέγχου" };

type Todo = { n: number; icon: IconName; tone: "hot" | "do" | "grow"; t: string; d: string; href: string };

// Admin home: headline numbers, the North Star and what needs doing today (only items with something to do).
export default async function Page() {
  await requireRole("admin");
  const supabase = await createClient();
  const now = today(), week = addDays(now, -6);
  const dayAgo = new Date(Date.now() - 86_400_000).toISOString();
  const [{ data: gr }, { data: ac }, { data: eng }, { data: users }, pending, leads, stale] = await Promise.all([
    supabase.rpc("admin_growth", { p_from: week, p_to: null }),
    supabase.rpc("admin_activity", { p_from: null, p_to: null }),
    supabase.rpc("admin_engagement", { p_from: week, p_to: null }),
    supabase.rpc("admin_users"),
    supabase.from("businesses").select("id, name, types, address, mobile, email").eq("status", "pending").order("created_at"),
    supabase.from("leads").select("id", { count: "exact", head: true }).lte("next_at", now).neq("stage", "paying"),
    supabase.from("bookings").select("business_id").eq("status", "requested").lt("created_at", dayAgo).gt("starts_at", new Date().toISOString()),
  ]);
  const g = gr as Growth | null, a = ac as Activity | null;
  const visitors = (eng as { visitors: number } | null)?.visitors ?? 0;
  const real = ((users ?? []) as AdminUser[]).filter((u) => !u.test);
  const drivers = real.filter((u) => u.role === "owner"), bizs = real.filter((u) => u.role === "business");
  const new7 = drivers.filter((u) => u.created_at.slice(0, 10) >= week).length;
  const live = bizs.filter((u) => u.business_status === "active");
  const pend = pending.data ?? [];
  const staleBiz = new Set((stale.data ?? []).map((b) => b.business_id)).size;

  const all: Todo[] = [
    { n: pend.length, icon: "store", tone: "hot", t: "Επιχειρήσεις προς έγκριση", d: "Έλεγξε τα στοιχεία και ενεργοποίησε τη σελίδα", href: "#egkrisi" },
    { n: stale.data?.length ?? 0, icon: "cal", tone: "hot", t: "Ραντεβού χωρίς απάντηση πάνω από 24 ώρες", d: `${staleBiz} επιχειρήσεις δεν απάντησαν · πάρε τηλέφωνο`, href: "/diaxeirisi/epixeiriseis" },
    { n: leads.count ?? 0, icon: "phone", tone: "do", t: "Επαφές CRM για σήμερα", d: "Επόμενες ενέργειες που λήγουν σήμερα ή έχουν καθυστερήσει", href: "/diaxeirisi/leads?v=simera" },
    { n: drivers.filter((u) => u.cars === 0).length, icon: "car", tone: "grow", t: "Οδηγοί χωρίς αυτοκίνητο", d: "Στείλε τους υπενθύμιση να βάλουν το αυτοκίνητο", href: "/diaxeirisi/xristes?rolos=owner&aut=oxi" },
    { n: drivers.filter((u) => u.cars > 0 && !(u.has_kteo || u.has_insurance)).length, icon: "bell", tone: "grow", t: "Αυτοκίνητα χωρίς ΚΤΕΟ ή ασφάλεια", d: "Δεν παίρνουν υπενθυμίσεις: δεν μετράνε στο North Star", href: "/diaxeirisi/xristes?rolos=owner&aut=nai&kteo=oxi" },
    { n: live.filter((u) => u.biz_complete < 100).length, icon: "store", tone: "grow", t: "Ενεργές σελίδες που δεν είναι πλήρεις", d: "Λείπουν φωτογραφίες, υπηρεσίες ή ωράριο", href: "/diaxeirisi/xristes?rolos=business&sel=nai&plir=lt100" },
  ];
  const todo = all.filter((x) => x.n > 0);

  return (
    <>
      <div className="adm-top">
        <h1>Πίνακας ελέγχου</h1>
        <a className="btn ghost sm" href="https://claude.ai/artifact/WTVaj5SQJ1AT8EABSNxWXk" target="_blank" rel="noopener"><Icon n="book" s={16} /> Project management</a>
        <Link className="btn ghost sm" href="/diaxeirisi/entypa/fylladio"><Icon n="note" s={16} /> Φυλλάδιο</Link>
      </div>
      <div className="kp-wrap">
        <div className="kp k4">
          <Kpi icon="car" tone="s" label="Οδηγοί" value={drivers.length} sub={`+${new7} σε 7 μέρες`} />
          <Kpi icon="spark" tone="v" label="Ενεργοί οδηγοί" value={a?.wau ?? 0} pctOf={[a?.wau ?? 0, drivers.length]} sub="μπήκαν τις τελευταίες 7 μέρες" />
          <Kpi icon="store" tone="b" label="Ενεργές επιχειρήσεις" value={live.length} sub={`${pend.length} προς έγκριση`} />
          <Kpi icon="globe" tone="pv" label="Επισκέπτες" value={visitors} sub="τις τελευταίες 7 μέρες" />
        </div>
      </div>

      {g ? <NorthStar g={g} /> : null}

      <section className="panel">
        <h2>Τι έχεις να κάνεις</h2>
        {todo.length ? <ul className="todo">
          {todo.map((x) => (
            <li key={x.t}><Link className={`td ${x.tone}`} href={x.href}>
              <span className="td-ic" aria-hidden><Icon n={x.icon} s={20} /></span>
              <span className="td-t"><b>{x.t}</b><small>{x.d}</small></span>
              <span className="td-n">{x.n}</span><Icon n="chevron" s={18} />
            </Link></li>
          ))}
        </ul> : <p className="todo-ok"><Icon n="check" s={18} /> Όλα εντάξει, τίποτα εκκρεμές.</p>}
      </section>

      {pend.length ? <section className="panel" id="egkrisi">
        <h2>Προς έγκριση</h2>
        {pend.map((b) => (
          <div key={b.id} className="row" style={{ justifyContent: "space-between", borderTop: "1px solid var(--line)", padding: "10px 0", flexWrap: "wrap", gap: 8 }}>
            <div><b>{b.name}</b><div className="meta">{b.types.join(", ")} · {b.address} · {b.mobile} · {b.email}</div></div>
            <div className="row">
              <form action={setBusinessStatus}><Pending /><input type="hidden" name="id" value={b.id} /><input type="hidden" name="status" value="active" /><button className="btn sm ok">Έγκριση</button></form>
              <form action={setBusinessStatus}><Pending /><input type="hidden" name="id" value={b.id} /><input type="hidden" name="status" value="rejected" /><button className="btn sm no">Απόρριψη</button></form>
            </div>
          </div>
        ))}
      </section> : null}

      <div className="adm-links">
        <Link className="btn sm" href="/diaxeirisi/statistika">Όλα τα στατιστικά</Link>
        <Link className="btn ghost sm" href="/diaxeirisi/xristes">Χρήστες</Link>
        <Link className="btn ghost sm" href="/diaxeirisi/leads">CRM</Link>
      </div>
    </>
  );
}
