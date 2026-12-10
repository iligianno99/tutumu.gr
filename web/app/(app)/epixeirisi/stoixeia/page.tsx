import type { Metadata } from "next";
import { requireRole } from "@/lib/auth";
import { getMyBusiness } from "@/lib/business";
import { BIZ_TYPES } from "@/lib/biz";
import { BRANDS } from "@/lib/cars";

const ABC = [...BRANDS].sort((a, b) => a.localeCompare(b, "el"));
import AreaInput from "@/components/AreaInput";
import BizTabs from "@/components/BizTabs";
import { getAreas } from "@/lib/directory";
import Notice from "@/components/Notice";
import Pending from "@/components/Pending";
import { saveDetails } from "../actions";
import { redirect } from "next/navigation";
import "../../garage.css";
import "../biz.css";

export const metadata: Metadata = { title: "Στοιχεία επιχείρησης" };

export default async function Page({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const me = await requireRole("business");
  const [data, sp, areas] = await Promise.all([getMyBusiness(me.id), searchParams, getAreas()]);
  if (!data) redirect("/epixeirisi");
  const b = data.biz;
  return (
    <>
      <BizTabs slug={b.slug} />
      <h1>Στοιχεία</h1>
      {sp.ok && <p className="toast-msg">Τα στοιχεία αποθηκεύτηκαν.</p>}
      <Notice error={sp.error} />
      <form action={saveDetails} className="panel biz-f"><Pending />
        <label htmlFor="name">Επωνυμία</label>
        <input id="name" name="name" defaultValue={b.name} required maxLength={80} />

        <fieldset><legend>Τι κάνεις <span className="opt">διάλεξε όσα ισχύουν</span></legend>
          <div className="chk-grid">{BIZ_TYPES.map((t) => (
            <label key={t.slug} className="chk"><input type="checkbox" name="types" value={t.name} defaultChecked={b.types.includes(t.name)} /><span>{t.name}</span></label>
          ))}</div>
        </fieldset>

        <h2 id="perigrafi" className="f-sec">Περιγραφή</h2>
        <label htmlFor="description">Πες στους οδηγούς τι σε κάνει να ξεχωρίζεις <span className="opt">έως 1.500 χαρακτήρες</span></label>
        <textarea id="description" name="description" rows={5} maxLength={1500} defaultValue={b.description}
          placeholder="π.χ. Οικογενειακό συνεργείο από το 1998. Service όλων των μαρκών με γνήσια ανταλλακτικά, διαγνωστικό, κλιματισμός. Σε περιμένουμε με καφέ." />

        <fieldset><legend>Μάρκες που εξυπηρετείς</legend>
          <label className="chk all"><input type="checkbox" name="all_brands" defaultChecked={!b.brands.length} /><span>Όλες τις μάρκες</span></label>
          <details className="brands-pick" open={b.brands.length > 0}>
            <summary>{b.brands.length ? `${b.brands.length} μάρκες: ${b.brands.slice(0, 4).join(", ")}${b.brands.length > 4 ? "…" : ""}` : "Ή διάλεξε συγκεκριμένες μάρκες"}</summary>
            <div className="chk-grid sm">{ABC.map((x) => (
              <label key={x} className="chk"><input type="checkbox" name="brands" value={x} defaultChecked={b.brands.includes(x)} /><span>{x}</span></label>
            ))}</div>
            <p className="meta">Αν διαλέξεις μάρκες, βγάλε το «Όλες τις μάρκες».</p>
          </details>
        </fieldset>

        <h2 id="epikoinonia" className="f-sec">Πού βρίσκεσαι και πώς σε βρίσκουν</h2>
        <label htmlFor="address">Διεύθυνση</label>
        <input id="address" name="address" defaultValue={b.address} required maxLength={160} placeholder="π.χ. Αγ. Παρασκευής 112, Χαλάνδρι 152 34" autoComplete="street-address" />
        <label htmlFor="area">Περιοχή <span className="opt">έτσι σε βρίσκουν στην αναζήτηση</span></label>
        <AreaInput areas={areas} defaultValue={b.area} />
        <div className="two">
          <div><label htmlFor="mobile">Κινητό</label><input id="mobile" name="mobile" type="tel" inputMode="tel" defaultValue={b.mobile} maxLength={20} placeholder="69…" /></div>
          <div><label htmlFor="phone">Σταθερό <span className="opt">προαιρετικό</span></label><input id="phone" name="phone" type="tel" inputMode="tel" defaultValue={b.phone} maxLength={20} placeholder="21…" /></div>
        </div>
        <div className="chk-grid">
          <label className="chk"><input type="checkbox" name="viber" defaultChecked={b.viber} /><span>Απαντάω σε Viber στο κινητό</span></label>
          <label className="chk"><input type="checkbox" name="whatsapp" defaultChecked={b.whatsapp} /><span>Απαντάω σε WhatsApp στο κινητό</span></label>
        </div>
        <label htmlFor="email">Email <span className="opt">προαιρετικό</span></label>
        <input id="email" name="email" type="email" defaultValue={b.email} maxLength={120} autoComplete="email" />
        <label htmlFor="website">Ιστοσελίδα <span className="opt">προαιρετικό</span></label>
        <input id="website" name="website" defaultValue={b.website} maxLength={200} inputMode="url" placeholder="π.χ. www.synergeio.gr" />
        <div className="two">
          <div><label htmlFor="facebook">Facebook <span className="opt">προαιρετικό</span></label><input id="facebook" name="facebook" defaultValue={b.facebook} maxLength={200} inputMode="url" placeholder="Σύνδεσμος σελίδας" /></div>
          <div><label htmlFor="instagram">Instagram <span className="opt">προαιρετικό</span></label><input id="instagram" name="instagram" defaultValue={b.instagram} maxLength={200} inputMode="url" placeholder="Σύνδεσμος ή @όνομα" /></div>
        </div>
        <button className="btn full lg" style={{ marginTop: 18 }}>Αποθήκευση</button>
      </form>
    </>
  );
}
