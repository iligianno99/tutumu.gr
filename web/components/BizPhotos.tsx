"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import ImageCropper from "@/components/ImageCropper";
import Icon from "@/components/Icon";
import Loader from "@/components/Loader";
import { shrink } from "@/lib/resize";
import { addGallery, uploadBrand } from "@/app/(app)/epixeirisi/actions";

const BRAND = {
  logo: { title: "Λογότυπο", hint: "Κράτα το λογότυπο στο κέντρο του τετραγώνου.", aspect: 1, outW: 600 },
  cover: { title: "Εξώφυλλο", hint: "Διάλεξε τι θα φαίνεται στη μεγάλη φωτογραφία της σελίδας σου.", aspect: 16 / 9, outW: 1600 },
};

// Logo (square) or cover (16:9): tap the button or the preview itself, frame the photo in a dialog, save.
export function BrandPhoto({ kind, label, className, children }: { kind: "logo" | "cover"; label?: string; className?: string; children?: React.ReactNode }) {
  const router = useRouter();
  const [raw, setRaw] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const b = BRAND[kind];
  async function save(f: File) {
    setBusy(true); setErr("");
    const fd = new FormData(); fd.set("kind", kind); fd.set("photo", f);
    try {
      const r = await uploadBrand(fd);
      if (!r.ok) setErr(r.error); else { setRaw(""); router.refresh(); }
    } catch { setErr("Δεν υπάρχει σύνδεση. Δοκίμασε ξανά."); }
    setBusy(false);
  }
  const close = () => { if (!busy) { setRaw(""); setErr(""); } };
  return (
    <>
      <label className={className ?? "btn ghost sm"}>
        {children ?? <><Icon n="camera" s={16} /> {label}</>}
        <input type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) setRaw(URL.createObjectURL(f)); e.target.value = ""; }} />
      </label>
      {raw && (
        <div className="modal" role="dialog" aria-modal="true" aria-labelledby={`crop-${kind}`}>
          <button type="button" className="modal-bg" aria-label="Κλείσιμο" onClick={close} />
          <div className="modal-c">
            <div className="modal-h"><h2 id={`crop-${kind}`}>{b.title}</h2>
              <button type="button" className="ibtn dark" onClick={close} aria-label="Κλείσιμο"><Icon n="x" /></button></div>
            <p className="meta">{b.hint}</p>
            {err && <p className="err" role="alert">{err}</p>}
            <div style={busy ? { opacity: 0.6, pointerEvents: "none" } : undefined}>
              <ImageCropper src={raw} aspect={b.aspect} outW={b.outW} doneLabel={busy ? "Αποθήκευση…" : "Αποθήκευση"} onDone={save} onCancel={() => setRaw("")} />
            </div>
          </div>
        </div>
      )}
    </>
  );
}

// Photos of the place: several at once (tap or drop), shrunk here before they are sent.
export function GalleryAdd({ room, empty }: { room: number; empty?: boolean }) {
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
  return (
    <>
      {busy && <Loader />}
      <label className={`${empty ? "drop ph-drop" : "ph-add"}${over ? " over" : ""}`}
        onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); pick([...e.dataTransfer.files]); }}>
        <Icon n="plus" s={empty ? 28 : 26} />
        <b>{empty ? "Πρόσθεσε φωτογραφίες" : "Πρόσθεσε"}</b>
        <span className="meta">{empty ? `Διάλεξε πολλές μαζί, έως ${room}.` : `έως ${room} ακόμα`}</span>
        <input type="file" accept="image/*" multiple hidden onChange={(e) => { pick([...(e.target.files ?? [])]); e.target.value = ""; }} />
      </label>
      {err && <p className="err" role="alert">{err}</p>}
    </>
  );
}
