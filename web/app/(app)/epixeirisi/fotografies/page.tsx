import type { Metadata } from "next";
import ConfirmSubmit from "@/components/ConfirmSubmit";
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

const MAX = 12, GOOD = 4;

export default async function Page() {
  const me = await requireRole("business");
  const data = await getMyBusiness(me.id);
  if (!data) redirect("/epixeirisi");
  const { biz, photos } = data;
  const steps = [
    { id: "logotypo", done: !!biz.logo_path, t: "Λογότυπο", s: biz.logo_path ? "Έτοιμο" : "Λείπει" },
    { id: "exofyllo", done: !!biz.cover_path, t: "Εξώφυλλο", s: biz.cover_path ? "Έτοιμο" : "Λείπει" },
    { id: "xoros", done: photos.length >= GOOD, t: "Ο χώρος σου", s: photos.length >= GOOD ? `${photos.length} φωτογραφίες` : `${photos.length} από ${GOOD}+` },
  ];
  const left = steps.filter((x) => !x.done).length;
  const rm = (kind: "logo" | "cover") => (
    <form action={removeBrand}><Pending /><input type="hidden" name="kind" value={kind} /><button className="ibtn ph-del" aria-label={kind === "logo" ? "Αφαίρεση λογότυπου" : "Αφαίρεση εξωφύλλου"}><Icon n="trash" s={18} /></button></form>
  );
  return (
    <>
      <BizTabs slug={biz.slug} />
      <h1>Φωτογραφίες</h1>
      <p className="meta ph-lead">{left ? `${left === 1 ? "Ένα βήμα" : `${left} βήματα`} ακόμα για μια σελίδα που ξεχωρίζει στον κατάλογο.` : "Η σελίδα σου είναι πλήρης. Άλλαξε ό,τι θέλεις όποτε θέλεις."}</p>

      <ol className="ph-steps">
        {steps.map((x, i) => (
          <li key={x.id} className={x.done ? "done" : undefined}>
            <a href={`#${x.id}`}>
              <span className="ph-n">{x.done ? <Icon n="check" s={16} /> : i + 1}</span>
              <span><b>{x.t}</b><small>{x.s}</small></span>
            </a>
          </li>
        ))}
      </ol>

      <section className="panel">
        <h2>Έτσι σε βλέπουν οι οδηγοί</h2>
        <p className="meta">Πάτα πάνω στο εξώφυλλο ή στο λογότυπο για να το αλλάξεις.</p>
        <div className="ph-hero">
          <BrandPhoto kind="cover" className={`ph-cover${biz.cover_path ? "" : " empty"}`}>
            {biz.cover_path ? (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element -- public storage URL */}
                <img src={bizImg(biz.cover_path)} alt="Εξώφυλλο" />
                <span className="ph-chip"><Icon n="camera" s={16} /> Αλλαγή</span>
              </>
            ) : <span className="ph-ph"><Icon n="camera" s={30} /><b>Βάλε εξώφυλλο</b><small>Η πρόσοψη ή ο χώρος σου</small></span>}
          </BrandPhoto>
          <div className="ph-id">
            <BrandPhoto kind="logo" className={`ph-logo${biz.logo_path ? "" : " empty"}`}>
              {biz.logo_path ? (
                // eslint-disable-next-line @next/next/no-img-element -- public storage URL
                <img src={bizImg(biz.logo_path)} alt="Λογότυπο" />
              ) : <span className="ph-ph"><Icon n="plus" s={22} /><small>Λογότυπο</small></span>}
              <span className="ph-badge" aria-hidden="true"><Icon n="camera" s={14} /></span>
            </BrandPhoto>
            <div className="ph-name"><b>{biz.name}</b><span className="meta">{biz.types.join(" · ")}</span></div>
          </div>
        </div>

        <ul className="ph-items">
          <li id="logotypo">
            <div><b>Λογότυπο</b><span className="meta">Τετράγωνο. Φαίνεται στον κατάλογο και στη σελίδα σου.</span></div>
            <div className="ph-act"><BrandPhoto kind="logo" label={biz.logo_path ? "Αλλαγή" : "Ανέβασε"} />{biz.logo_path && rm("logo")}</div>
          </li>
          <li id="exofyllo">
            <div><b>Εξώφυλλο</b><span className="meta">Οριζόντια φωτογραφία, ιδανικά η πρόσοψη. Φαίνεται και όταν μοιράζεσαι τη σελίδα.</span></div>
            <div className="ph-act"><BrandPhoto kind="cover" label={biz.cover_path ? "Αλλαγή" : "Ανέβασε"} />{biz.cover_path && rm("cover")}</div>
          </li>
        </ul>
      </section>

      <section className="panel" id="xoros">
        <h2>Ο χώρος σου <small className="meta">{photos.length}/{MAX}</small></h2>
        <p className="meta">Ο χώρος, τα μηχανήματα, η ομάδα, δουλειές που κάνατε. Η πρώτη φωτογραφία μπαίνει πρώτη στη σελίδα σου.</p>
        {photos.length === 0 ? <GalleryAdd room={MAX} empty /> : (
          <ul className="gal-edit">
            {photos.map((p, i) => (
              <li key={p.id}>
                {/* eslint-disable-next-line @next/next/no-img-element -- public storage URL */}
                <img src={p.url} alt={`Φωτογραφία ${i + 1}`} loading="lazy" />
                {i === 0 && <span className="ph-first">Πρώτη</span>}
                <div className="gal-tools">
                  {i > 0 && <form action={moveGallery}><Pending /><input type="hidden" name="id" value={p.id} /><button name="dir" value="up" aria-label="Πιο μπροστά"><Icon n="back" s={16} /></button></form>}
                  {i < photos.length - 1 && <form action={moveGallery}><Pending /><input type="hidden" name="id" value={p.id} /><button name="dir" value="down" aria-label="Πιο πίσω"><Icon n="chevron" s={16} /></button></form>}
                  <form action={removeGallery}><Pending /><input type="hidden" name="id" value={p.id} /><ConfirmSubmit className="del" ariaLabel="Διαγραφή φωτογραφίας" label={<Icon n="trash" s={16} />} title="Διαγραφή φωτογραφίας;" confirm="Διαγραφή φωτογραφίας">Η φωτογραφία {i + 1} σβήνεται από τη σελίδα της επιχείρησης. Για να ξαναμπεί, πρέπει να την ανεβάσεις πάλι.</ConfirmSubmit></form>
                </div>
              </li>
            ))}
            {photos.length < MAX && <li><GalleryAdd room={MAX - photos.length} /></li>}
          </ul>
        )}
        {photos.length >= MAX && <p className="meta">Έβαλες και τις {MAX}. Σβήσε κάποια για να προσθέσεις νέα.</p>}
      </section>

      <section className="panel ph-tips">
        <h2><Icon n="info" s={18} /> Για καλές φωτογραφίες</h2>
        <ul>
          <li>Με φως ημέρας και το κινητό οριζόντια.</li>
          <li>Καθαρός, τακτοποιημένος χώρος. Δείξε την είσοδο για να σας βρίσκουν εύκολα.</li>
          <li>Χωρίς πινακίδες πελατών ή πρόσωπα χωρίς άδεια.</li>
        </ul>
      </section>
    </>
  );
}
