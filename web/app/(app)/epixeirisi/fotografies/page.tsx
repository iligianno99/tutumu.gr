import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { getMyBusiness } from "@/lib/business";
import { bizImg } from "@/lib/biz";
import BizTabs from "@/components/BizTabs";
import Icon from "@/components/Icon";
import Pending from "@/components/Pending";
import { BrandEditor, GalleryAdd } from "@/components/BizPhotos";
import { moveGallery, removeGallery } from "../actions";
import "../../garage.css";
import "../biz.css";

export const metadata: Metadata = { title: "Φωτογραφίες επιχείρησης" };

const MAX = 12, MIN_PHOTOS = 3;

export default async function Page() {
  const me = await requireRole("business");
  const data = await getMyBusiness(me.id);
  if (!data) redirect("/epixeirisi");
  const { biz, photos } = data;
  const steps = [
    { href: "#vitrina", label: "Λογότυπο", done: !!biz.logo_path },
    { href: "#vitrina", label: "Εξώφυλλο", done: !!biz.cover_path },
    { href: "#xoros", label: `${MIN_PHOTOS} φωτογραφίες χώρου`, done: photos.length >= MIN_PHOTOS, n: `${Math.min(photos.length, MIN_PHOTOS)}/${MIN_PHOTOS}` },
  ];
  const done = steps.filter((s) => s.done).length;
  return (
    <>
      <BizTabs slug={biz.slug} />
      <h1>Φωτογραφίες</h1>

      <div className={"ph-steps" + (done === steps.length ? " all" : "")}>
        <p>{done === steps.length
          ? <><b>Η σελίδα σου είναι έτοιμη.</b> Οι οδηγοί βλέπουν λογότυπο, εξώφυλλο και τον χώρο σου.</>
          : <><b>{done} από {steps.length} έτοιμα.</b> Οι σελίδες με φωτογραφίες κερδίζουν περισσότερα τηλέφωνα και ραντεβού.</>}</p>
        <ol>{steps.map((s) => (
          <li key={s.label} className={s.done ? "on" : undefined}>
            <a href={s.href}><span className="ph-dot">{s.done ? <Icon n="check" s={14} /> : null}</span>{s.label}{!s.done && s.n ? <small> {s.n}</small> : null}</a>
          </li>
        ))}</ol>
      </div>

      <BrandEditor name={biz.name} types={biz.types.join(" · ")} color={biz.color}
        cover={biz.cover_path ? bizImg(biz.cover_path) : null} logo={biz.logo_path ? bizImg(biz.logo_path) : null} />

      <section className="panel" id="xoros">
        <h2 className="ph-h2">Ο χώρος σου <small className="meta">{photos.length}/{MAX}</small></h2>
        <p className="meta ph-sub">Ο χώρος, τα μηχανήματα, η ομάδα, αυτοκίνητα που φτιάξατε. Η πρώτη φωτογραφία φαίνεται πρώτη στη σελίδα σου· άλλαξε σειρά με τα βελάκια.</p>
        {photos.length === 0 ? <GalleryAdd room={MAX} /> : (
          <ul className="gal-edit">
            {photos.map((p, i) => (
              <li key={p.id}>
                {/* eslint-disable-next-line @next/next/no-img-element -- public storage URL */}
                <img src={p.url} alt={`Φωτογραφία ${i + 1}`} loading="lazy" />
                {i === 0 && <span className="ph-first">Πρώτη</span>}
                <div className="gal-tools">
                  {i > 0 && <form action={moveGallery}><Pending /><input type="hidden" name="id" value={p.id} /><button name="dir" value="up" aria-label="Μετακίνηση πιο μπροστά"><Icon n="back" s={16} /></button></form>}
                  {i < photos.length - 1 && <form action={moveGallery}><Pending /><input type="hidden" name="id" value={p.id} /><button name="dir" value="down" aria-label="Μετακίνηση πιο πίσω"><Icon n="chevron" s={16} /></button></form>}
                  <form action={removeGallery}><Pending /><input type="hidden" name="id" value={p.id} /><button className="del" aria-label="Διαγραφή φωτογραφίας"><Icon n="trash" s={16} /></button></form>
                </div>
              </li>
            ))}
            <GalleryAdd room={MAX - photos.length} tile />
          </ul>
        )}
        {photos.length >= MAX && <p className="meta">Έβαλες και τις {MAX} φωτογραφίες. Σβήσε κάποια για να βάλεις νέα.</p>}
        <details className="ph-tips">
          <summary>Συμβουλές για καλές φωτογραφίες</summary>
          <ul>
            <li>Τράβα με φως ημέρας και κράτα το κινητό οριζόντια.</li>
            <li>Καθάρισε τον χώρο πριν τραβήξεις: πάγκοι, δάπεδο, εργαλεία στη θέση τους.</li>
            <li>Δείξε ανθρώπους στη δουλειά και αυτοκίνητα που παραδώσατε.</li>
            <li>Μην βάζεις φωτογραφίες με πινακίδες ή πρόσωπα πελατών χωρίς τη συγκατάθεσή τους.</li>
          </ul>
        </details>
      </section>
    </>
  );
}
