"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import ImageCropper from "@/components/ImageCropper";
import Icon from "@/components/Icon";
import Loader from "@/components/Loader";
import Pending from "@/components/Pending";
import { shrink } from "@/lib/resize";
import { addGallery, removeBrand, uploadBrand } from "@/app/(app)/epixeirisi/actions";

type Kind = "logo" | "cover";
const WORD: Record<Kind, { the: string; saved: string }> = {
  cover: { the: "το εξώφυλλο", saved: "Το εξώφυλλο αποθηκεύτηκε." },
  logo: { the: "το λογότυπο", saved: "Το λογότυπο αποθηκεύτηκε." },
};

// Hidden file input inside a label: picking a photo hands back a local URL for the cropper.
function Pick({ onPick, multiple }: { onPick: (files: File[]) => void; multiple?: boolean }) {
  return <input type="file" accept="image/*" multiple={multiple} hidden onChange={(e) => { onPick([...(e.target.files ?? [])]); e.target.value = ""; }} />;
}

// Cover and logo, shown the way drivers see the top of the page. Tap the cover or the logo
// (or the buttons in the cards below) to pick a photo, frame it, save. Only the next missing one gets the main button.
export function BrandEditor({ name, types, color, cover, logo }: {
  name: string; types: string; color: string; cover: string | null; logo: string | null;
}) {
  const router = useRouter();
  const [edit, setEdit] = useState<{ kind: Kind; src: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [ok, setOk] = useState("");
  const pick = (kind: Kind) => (files: File[]) => { if (files[0]) { setErr(""); setOk(""); setEdit({ kind, src: URL.createObjectURL(files[0]) }); } };

  async function save(f: File) {
    if (!edit) return;
    setBusy(true); setErr("");
    const fd = new FormData(); fd.set("kind", edit.kind); fd.set("photo", f);
    try {
      const r = await uploadBrand(fd);
      if (!r.ok) setErr(r.error); else { setOk(WORD[edit.kind].saved); setEdit(null); router.refresh(); }
    } catch { setErr("Δεν υπάρχει σύνδεση. Δοκίμασε ξανά."); }
    setBusy(false);
  }

  const card = (kind: Kind, has: boolean, title: string, text: string, main: boolean) => (
    <div className={"ph-card" + (has ? " done" : "")}>
      <div className="ph-card-h">
        <span className="ph-ic"><Icon n={has ? "check" : kind === "cover" ? "camera" : "store"} s={18} /></span>
        <b>{title}</b>
        <span className={"ph-st" + (has ? " ok" : "")}>{has ? "Έτοιμο" : "Λείπει"}</span>
      </div>
      <p className="meta">{text}</p>
      <div className="ph-btns">
        <label className={main ? "btn sm" : "btn ghost sm"}>
          <Icon n="camera" s={16} /> {has ? "Αλλαγή" : kind === "cover" ? "Βάλε εξώφυλλο" : "Βάλε λογότυπο"}
          <Pick onPick={pick(kind)} />
        </label>
        {has && (
          <form action={removeBrand}><Pending /><input type="hidden" name="kind" value={kind} />
            <button className="link-btn danger"><Icon n="trash" s={16} /> Αφαίρεση</button>
          </form>
        )}
      </div>
    </div>
  );

  return (
    <section className="panel" id="vitrina">
      {busy && <Loader />}
      <h2 className="ph-h2">Βιτρίνα</h2>
      <p className="meta ph-sub">Έτσι φαίνεται η κορυφή της σελίδας σου στους οδηγούς και η κάρτα σου στον κατάλογο.</p>
      {err && <p className="err">{err}</p>}
      {ok && !edit && <p className="ok">{ok}</p>}
      {edit ? (
        <div className="ph-crop">
          <p><b>Διάλεξε τι θα φαίνεται από {WORD[edit.kind].the}.</b> <span className="meta">Σύρε τη φωτογραφία και κάνε ζουμ.</span></p>
          <ImageCropper src={edit.src} aspect={edit.kind === "logo" ? 1 : 16 / 9} outW={edit.kind === "logo" ? 600 : 1600} onDone={save} onCancel={() => setEdit(null)} />
        </div>
      ) : (
        <>
          <div className="ph-prev">
            <label className={"ph-cover" + (cover ? "" : " empty")} style={cover ? undefined : { background: color }} aria-label={cover ? "Αλλαγή εξωφύλλου" : "Βάλε εξώφυλλο"}>
              {/* eslint-disable-next-line @next/next/no-img-element -- public storage URL */}
              {cover ? <img src={cover} alt="Εξώφυλλο" /> : (
                <span className="ph-cta"><Icon n="camera" s={30} /><b>Πάτα για εξώφυλλο</b><small>Οριζόντια φωτογραφία, π.χ. η πρόσοψη</small></span>
              )}
              {cover && <span className="ph-chip"><Icon n="camera" s={15} /> Αλλαγή</span>}
              <Pick onPick={pick("cover")} />
            </label>
            <div className="ph-id">
              <label className={"ph-logo" + (logo ? "" : " empty")} aria-label={logo ? "Αλλαγή λογότυπου" : "Βάλε λογότυπο"}>
                {/* eslint-disable-next-line @next/next/no-img-element -- public storage URL */}
                {logo ? <img src={logo} alt="Λογότυπο" /> : <><Icon n="plus" s={22} /><small>Λογότυπο</small></>}
                <span className="ph-logo-ed"><Icon n="camera" s={14} /></span>
                <Pick onPick={pick("logo")} />
              </label>
              <div className="ph-name"><b>{name}</b>{types && <span className="meta">{types}</span>}</div>
            </div>
          </div>
          <div className="ph-cards">
            {card("logo", !!logo, "Λογότυπο", "Τετράγωνο. Αν δεν έχεις, βάλε μια καθαρή φωτογραφία της ταμπέλας σου.", !logo)}
            {card("cover", !!cover, "Εξώφυλλο", "Η μεγάλη φωτογραφία της σελίδας σου. Συνήθως η πρόσοψη ή ο χώρος, τραβηγμένη οριζόντια.", !!logo && !cover)}
          </div>
        </>
      )}
    </section>
  );
}

// Photos of the place: several at once (pick or drop), shrunk here before they are sent.
// `tile` is the square "+" at the end of the grid; otherwise a large drop area for an empty gallery.
export function GalleryAdd({ room, tile }: { room: number; tile?: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [over, setOver] = useState(false);
  async function pick(files: File[]) {
    files = files.filter((f) => f.type.startsWith("image/"));
    if (!files.length) return;
    setBusy(true); setErr("");
    const fd = new FormData();
    for (const f of await Promise.all(files.slice(0, room).map((x) => shrink(x)))) fd.append("photos", f);
    try {
      const r = await addGallery(fd);
      if (!r.ok) setErr(r.error); else router.refresh();
    } catch { setErr("Δεν υπάρχει σύνδεση. Δοκίμασε ξανά."); }
    setBusy(false);
  }
  if (room <= 0) return null;
  const drop = {
    onDragOver: (e: React.DragEvent) => { e.preventDefault(); setOver(true); },
    onDragLeave: () => setOver(false),
    onDrop: (e: React.DragEvent) => { e.preventDefault(); setOver(false); pick([...e.dataTransfer.files]); },
  };
  const input = <Pick multiple onPick={pick} />;
  if (tile) return (
    <li className="ph-tile-w">
      {busy && <Loader />}
      <label className={"ph-tile" + (over ? " over" : "")} {...drop}>
        <Icon n="plus" s={28} /><b>Πρόσθεσε</b><small className="meta">έως {room} ακόμα</small>
        {input}
      </label>
      {err && <p className="err">{err}</p>}
    </li>
  );
  return (
    <>
      {busy && <Loader />}
      {err && <p className="err">{err}</p>}
      <label className={"drop" + (over ? " over" : "")} {...drop}>
        <Icon n="camera" s={32} />
        <b>Πρόσθεσε φωτογραφίες</b>
        <span className="meta">Διάλεξε πολλές μαζί από το κινητό ή σύρε τις εδώ. Έως {room}.</span>
        <span className="btn sm"><Icon n="plus" s={16} /> Διάλεξε φωτογραφίες</span>
        {input}
      </label>
    </>
  );
}
