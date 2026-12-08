import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { getMyBusiness } from "@/lib/business";
import { bizImg } from "@/lib/biz";
import BizTabs from "@/components/BizTabs";
import Icon from "@/components/Icon";
import Pending from "@/components/Pending";
import { BrandPhoto, GalleryAdd } from "@/components/BizPhotos";
import { moveGallery, removeBrand, removeGallery } from "../actions";
import "../../garage.css";
import "../biz.css";

export const metadata: Metadata = { title: "Φωτογραφίες επιχείρησης" };

export default async function Page() {
  const me = await requireRole("business");
  const data = await getMyBusiness(me.id);
  if (!data) redirect("/epixeirisi");
  const { biz, photos } = data;
  const rm = (kind: "logo" | "cover") => (
    <form action={removeBrand}><Pending /><input type="hidden" name="kind" value={kind} /><button className="link-btn danger"><Icon n="trash" s={16} /> Αφαίρεση</button></form>
  );
  return (
    <>
      <BizTabs slug={biz.slug} />
      <h1>Φωτογραφίες</h1>
      <section className="panel">
        <h2>Εξώφυλλο</h2>
        <p className="meta">Η μεγάλη φωτογραφία πάνω στη σελίδα σου και στην κάρτα του καταλόγου. Συνήθως η πρόσοψη ή ο χώρος.</p>
        {biz.cover_path ? (
          // eslint-disable-next-line @next/next/no-img-element -- public storage URL
          <img className="cover-prev" src={bizImg(biz.cover_path)} alt="Εξώφυλλο" />
        ) : <div className="cover-prev empty"><Icon n="camera" s={30} /></div>}
        <div className="row"><BrandPhoto kind="cover" label={biz.cover_path ? "Αλλαγή εξωφύλλου" : "Βάλε εξώφυλλο"} />{biz.cover_path && rm("cover")}</div>
      </section>

      <section className="panel">
        <h2>Λογότυπο</h2>
        <div className="row">
          {biz.logo_path ? (
            // eslint-disable-next-line @next/next/no-img-element -- public storage URL
            <img className="biz-logo lg" src={bizImg(biz.logo_path)} alt="Λογότυπο" />
          ) : <span className="biz-logo lg empty"><Icon n="store" s={30} /></span>}
          <BrandPhoto kind="logo" label={biz.logo_path ? "Αλλαγή λογότυπου" : "Βάλε λογότυπο"} />{biz.logo_path && rm("logo")}
        </div>
      </section>

      <section className="panel">
        <h2>Ο χώρος σου <small className="meta">{photos.length}/12</small></h2>
        {photos.length > 0 && (
          <ul className="gal-edit">{photos.map((p, i) => (
            <li key={p.id}>
              {/* eslint-disable-next-line @next/next/no-img-element -- public storage URL */}
              <img src={p.url} alt="" loading="lazy" />
              <div className="gal-tools">
                {i > 0 && <form action={moveGallery}><Pending /><input type="hidden" name="id" value={p.id} /><button name="dir" value="up" aria-label="Πιο μπροστά"><Icon n="back" s={16} /></button></form>}
                {i < photos.length - 1 && <form action={moveGallery}><Pending /><input type="hidden" name="id" value={p.id} /><button name="dir" value="down" aria-label="Πιο πίσω"><Icon n="chevron" s={16} /></button></form>}
                <form action={removeGallery}><Pending /><input type="hidden" name="id" value={p.id} /><button className="del" aria-label="Διαγραφή φωτογραφίας"><Icon n="trash" s={16} /></button></form>
              </div>
            </li>
          ))}</ul>
        )}
        <GalleryAdd room={12 - photos.length} />
      </section>
    </>
  );
}
