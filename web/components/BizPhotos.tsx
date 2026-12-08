"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import ImageCropper from "@/components/ImageCropper";
import Icon from "@/components/Icon";
import Loader from "@/components/Loader";
import { shrink } from "@/lib/resize";
import { addGallery, uploadBrand } from "@/app/(app)/epixeirisi/actions";

// Logo (square) or cover (16:9): pick a photo, frame it, save.
export function BrandPhoto({ kind, label }: { kind: "logo" | "cover"; label: string }) {
  const router = useRouter();
  const [raw, setRaw] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  async function save(f: File) {
    setBusy(true); setErr("");
    const fd = new FormData(); fd.set("kind", kind); fd.set("photo", f);
    try {
      const r = await uploadBrand(fd);
      if (!r.ok) setErr(r.error); else { setRaw(""); router.refresh(); }
    } catch { setErr("Δεν υπάρχει σύνδεση. Δοκίμασε ξανά."); }
    setBusy(false);
  }
  return (
    <>
      {busy && <Loader />}
      {err && <p className="err">{err}</p>}
      {raw ? (
        <ImageCropper src={raw} aspect={kind === "logo" ? 1 : 16 / 9} outW={kind === "logo" ? 600 : 1600} onDone={save} onCancel={() => setRaw("")} />
      ) : (
        <label className="btn ghost sm"><Icon n="camera" s={16} /> {label}
          <input type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) setRaw(URL.createObjectURL(f)); e.target.value = ""; }} />
        </label>
      )}
    </>
  );
}

// Photos of the place: several at once, shrunk here before they are sent.
export function GalleryAdd({ room }: { room: number }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  async function pick(files: File[]) {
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
  if (room <= 0) return <p className="meta">Έχεις βάλει τις 12 φωτογραφίες. Σβήσε κάποια για να βάλεις νέα.</p>;
  return (
    <>
      {busy && <Loader />}
      {err && <p className="err">{err}</p>}
      <label className="drop">
        <Icon n="camera" s={28} />
        <b>Πρόσθεσε φωτογραφίες</b>
        <span className="meta">Ο χώρος, τα μηχανήματα, η ομάδα, αυτοκίνητα που φτιάξατε. Έως {room} ακόμα.</span>
        <input type="file" accept="image/*" multiple hidden onChange={(e) => { pick([...(e.target.files ?? [])]); e.target.value = ""; }} />
      </label>
    </>
  );
}
