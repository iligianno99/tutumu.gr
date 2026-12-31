import type { Metadata } from "next";
import BrandSync from "@/components/BrandSync";
import { requireRole } from "@/lib/auth";
import { getMyBusiness } from "@/lib/business";
import { BIZ_TYPES } from "@/lib/biz";
import { BRANDS } from "@/lib/cars";

const ABC = [...BRANDS].sort((a, b) => a.localeCompare(b, "el"));
import Icon from "@/components/Icon";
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
        <label htmlFor="name"><Icon n="store" s={17} /> Επωνυμία</label>
        <input id="name" name="name" defaultValue={b.name} required maxLength={80} />

        <fieldset><legend><Icon n="wrench" s={17} /> Τι κάνεις <span className="opt">διάλεξε όσα ισχύουν</span></legend>
          <div className="chk-grid">{BIZ_TYPES.map((t) => (
            <label key={t.slug} className="chk"><input type="checkbox" name="types" value={t.name} defaultChecked={b.types.includes(t.name)} /><span><Icon n={t.icon} s={18} /> {t.name}</span></label>
          ))}</div>
        </fieldset>

        <h2 id="perigrafi" className="f-sec"><Icon n="note" s={20} /> Περιγραφή</h2>
        <label htmlFor="description">Πες στους οδηγούς τι σε κάνει να ξεχωρίζεις <span className="opt">έως 1.500 χαρακτήρες</span></label>
        <textarea id="description" name="description" rows={5} maxLength={1500} defaultValue={b.description}
          placeholder="π.χ. Οικογενειακό συνεργείο από το 1998. Service όλων των μαρκών με γνήσια ανταλλακτικά, διαγνωστικό, κλιματισμός. Σε περιμένουμε με καφέ." />

        <fieldset id="brands-fs"><BrandSync id="brands-fs" /><legend><Icon n="car" s={17} /> Μάρκες που εξυπηρετείς</legend>
          <label className="chk all"><input type="checkbox" name="all_brands" defaultChecked={!b.brands.length} /><span>Όλες τις μάρκες</span></label>
          <details className="brands-pick" open={b.brands.length > 0}>
            <summary>{b.brands.length ? `${b.brands.length} μάρκες: ${b.brands.slice(0, 4).join(", ")}${b.brands.length > 4 ? "…" : ""}` : "Ή διάλεξε συγκεκριμένες μάρκες"}</summary>
            <div className="chk-grid sm">{ABC.map((x) => (
              <label key={x} className="chk"><input type="checkbox" name="brands" value={x} defaultChecked={b.brands.includes(x)} /><span>{x}</span></label>
            ))}</div>
            <p className="meta">Διάλεξε όσες εξυπηρετείς. Το «Όλες τις μάρκες» βγαίνει μόνο του.</p>
          </details>
        </fieldset>

        <h2 id="epikoinonia" className="f-sec"><Icon n="pin" s={20} /> Πού βρίσκεσαι και πώς σε βρίσκουν</h2>
        <label htmlFor="address"><Icon n="pin" s={17} /> Διεύθυνση</label>
        <input id="address" name="address" defaultValue={b.address} required maxLength={160} placeholder="π.χ. Αγ. Παρασκευής 112, Χαλάνδρι 152 34" autoComplete="street-address" />
        <label htmlFor="area"><Icon n="map" s={17} /> Περιοχή <span className="opt">έτσι σε βρίσκουν στην αναζήτηση</span></label>
        <AreaInput areas={areas} defaultValue={b.area} />
        <div className="mob-grp">
          <label htmlFor="mobile"><Icon n="phone" s={17} /> Κινητό</label><input id="mobile" name="mobile" type="tel" inputMode="tel" defaultValue={b.mobile} maxLength={20} placeholder="69…" />
          <p className="mob-q">Απαντάς σε αυτό το κινητό και σε:</p>
          <div className="chk-grid mob-apps">
          <label className="chk"><input type="checkbox" name="viber" defaultChecked={b.viber} /><span><span className="b-ic b-viber"><Icon n="viber" s={18} /></span> Viber</span></label>
          <label className="chk"><input type="checkbox" name="whatsapp" defaultChecked={b.whatsapp} /><span><span className="b-ic b-whatsapp"><Icon n="whatsapp" s={18} /></span> WhatsApp</span></label>
          </div>
        </div>
        <label htmlFor="phone"><Icon n="phone" s={17} /> Σταθερό <span className="opt">προαιρετικό</span></label><input id="phone" name="phone" type="tel" inputMode="tel" defaultValue={b.phone} maxLength={20} placeholder="21…" />
        <label htmlFor="email"><Icon n="mail" s={17} /> Email <span className="opt">προαιρετικό</span></label>
        <input id="email" name="email" type="email" defaultValue={b.email} maxLength={120} autoComplete="email" />
        <div className="two">
          <div><label htmlFor="website"><Icon n="globe" s={17} /> Ιστοσελίδα <span className="opt">προαιρετικό</span></label><input id="website" name="website" defaultValue={b.website} maxLength={200} inputMode="url" placeholder="π.χ. www.synergeio.gr" /></div>
          <div><label htmlFor="facebook"><span className="b-ic b-facebook"><Icon n="facebook" s={17} /></span> Facebook <span className="opt">προαιρετικό</span></label><input id="facebook" name="facebook" defaultValue={b.facebook} maxLength={200} inputMode="url" placeholder="Σύνδεσμος σελίδας" /></div>
          <div><label htmlFor="instagram"><span className="b-ic b-instagram"><Icon n="instagram" s={17} /></span> Instagram <span className="opt">προαιρετικό</span></label><input id="instagram" name="instagram" defaultValue={b.instagram} maxLength={200} inputMode="url" placeholder="Σύνδεσμος ή @όνομα" /></div>
          <div><label htmlFor="tiktok"><span className="b-ic b-tiktok"><Icon n="tiktok" s={17} /></span> TikTok <span className="opt">προαιρετικό</span></label><input id="tiktok" name="tiktok" defaultValue={b.tiktok} maxLength={200} inputMode="url" placeholder="Σύνδεσμος ή @όνομα" /></div>
        </div>
        <button className="btn full lg" style={{ marginTop: 18 }}>Αποθήκευση</button>
      </form>
    </>
  );
}
