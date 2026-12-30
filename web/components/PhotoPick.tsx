"use client";

import { useRef, useState } from "react";
import Icon from "@/components/Icon";
import { shrink } from "@/lib/resize";

// Picks up to `room` photos, shrinks them in the browser and puts them in a real file input `name`,
// so a plain server-action form sends them. Thumbnails with a remove button.
export default function PhotoPick({ name = "photos", room, label = "Πρόσθεσε φωτογραφίες" }: { name?: string; room: number; label?: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const sync = (list: File[]) => {
    setFiles(list);
    const dt = new DataTransfer();
    list.forEach((f) => dt.items.add(f));
    if (input.current) input.current.files = dt.files;
  };
  const left = room - files.length;
  return (
    <div className="pp">
      <input ref={input} type="file" name={name} multiple hidden tabIndex={-1} />
      {files.length > 0 && (
        <div className="pp-grid">
          {files.map((f, i) => (
            <div key={i}>
              {/* eslint-disable-next-line @next/next/no-img-element -- local preview */}
              <img src={URL.createObjectURL(f)} alt="" />
              <button type="button" className="ph-x" onClick={() => sync(files.filter((_, j) => j !== i))} aria-label="Αφαίρεση φωτογραφίας"><Icon n="trash" s={16} /></button>
            </div>
          ))}
        </div>
      )}
      {left > 0 && (
        <label className="pick">
          <Icon n="camera" s={18} /> {busy ? "Ετοιμάζονται…" : files.length ? `Κι άλλη (έως ${left})` : `${label} (έως ${room})`}
          <input type="file" accept="image/*" multiple onChange={async (e) => {
            const picked = [...(e.target.files ?? [])].slice(0, left);
            e.target.value = "";
            if (!picked.length) return;
            setBusy(true);
            const small = await Promise.all(picked.map((x) => shrink(x, 1400)));
            setBusy(false);
            sync([...files, ...small].slice(0, room));
          }} />
        </label>
      )}
    </div>
  );
}
