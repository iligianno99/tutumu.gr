"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Icon from "@/components/Icon";
import ImageCropper from "@/components/ImageCropper";
import { shrink } from "@/lib/resize";
import { uploadCarPhoto } from "@/app/(app)/garage/actions";

// Car page: change the framing of the cover photo or put a new one, without going through the add-car wizard.
export default function CarPhotoEdit({ carId, name, photo, close }: { carId: string; name: string; photo?: string; close: string }) {
  const router = useRouter();
  const [raw, setRaw] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const pick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]; e.target.value = ""; if (!f) return;
    setErr(""); setRaw(URL.createObjectURL(await shrink(f, 2400, 0.9)));
  };
  const save = async (f: File) => {
    setBusy(true); setErr("");
    const d = new FormData(); d.set("car", carId); d.set("photo", f);
    const r = await uploadCarPhoto(d);
    setBusy(false);
    if (!r.ok) { setErr(r.error); return; }
    router.replace(`/garage/${carId}?ok=photo`, { scroll: false });
    router.refresh();
  };

  return (
    <div className="modal" role="dialog" aria-modal="true" aria-labelledby="ph-h">
      <Link href={close} className="modal-bg" aria-label="Κλείσιμο" scroll={false} />
      <div className="modal-c">
        <div className="modal-h"><h2 id="ph-h">{raw ? "Διάλεξε τι θα φαίνεται" : photo ? "Φωτογραφία" : "Πρόσθεσε φωτογραφία"}</h2>
          <Link className="ibtn dark" href={close} aria-label="Κλείσιμο" scroll={false}><Icon n="x" /></Link></div>
        {err && <p className="err" role="alert">{err}</p>}
        {raw ? (
          <div style={busy ? { opacity: 0.6, pointerEvents: "none" } : undefined}>
            <ImageCropper src={raw} doneLabel={busy ? "Αποθήκευση…" : "Αποθήκευση"} onCancel={() => setRaw("")} onDone={save} />
          </div>
        ) : photo ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element -- signed URL from private storage */}
            <img className="crop-prev" src={photo} alt={name} />
            <div className="crop-a">
              <button type="button" className="btn ghost" onClick={() => setRaw(photo)}><Icon n="edit" s={18} /> Αλλαγή εστίασης</button>
              <label className="btn ghost"><Icon n="camera" s={18} /> Νέα φωτογραφία<input type="file" accept="image/*" onChange={pick} hidden /></label>
            </div>
          </>
        ) : (
          <label className="drop"><Icon n="camera" s={34} /><b>Τράβηξε ή διάλεξε φωτογραφία</b><span>JPG ή PNG</span>
            <input type="file" accept="image/*" onChange={pick} /></label>
        )}
      </div>
    </div>
  );
}
