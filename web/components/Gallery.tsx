"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Icon from "@/components/Icon";

/** Photo grid that opens a full-screen carousel: arrows, keyboard ←/→/Esc and swipe (owner 31/12/2026). */
export default function Gallery({ photos, alt }: { photos: { id: string; url: string }[]; alt: string }) {
  const [i, setI] = useState<number | null>(null);
  const x0 = useRef<number | null>(null);
  const n = photos.length;
  const go = useCallback((d: number) => setI((v) => (v === null ? v : (v + d + n) % n)), [n]);
  useEffect(() => {
    if (i === null) return;
    const k = (e: KeyboardEvent) => { if (e.key === "ArrowRight") go(1); else if (e.key === "ArrowLeft") go(-1); else if (e.key === "Escape") setI(null); };
    document.addEventListener("keydown", k);
    const o = document.body.style.overflow; document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", k); document.body.style.overflow = o; };
  }, [i, go]);
  return (
    <>
      <div className="bp-gal">{photos.map((p, j) => (
        <button key={p.id} type="button" className="gal-th" onClick={() => setI(j)} aria-label={`Άνοιγμα φωτογραφίας ${j + 1} από ${n}`}>
          {/* eslint-disable-next-line @next/next/no-img-element -- public storage URL */}
          <img src={p.url} alt={`${alt}: φωτογραφία ${j + 1}`} loading="lazy" />
        </button>
      ))}</div>
      {i !== null && (
        <div className="gal-lb" role="dialog" aria-modal="true" aria-label="Φωτογραφίες" onClick={(e) => { if (e.target === e.currentTarget) setI(null); }}
          onTouchStart={(e) => { x0.current = e.touches[0].clientX; }}
          onTouchEnd={(e) => { if (x0.current === null) return; const dx = e.changedTouches[0].clientX - x0.current; x0.current = null; if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1); }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- public storage URL */}
          <img src={photos[i].url} alt={`${alt}: φωτογραφία ${i + 1}`} />
          <button type="button" className="gal-x" onClick={() => setI(null)} aria-label="Κλείσιμο"><Icon n="x" s={22} /></button>
          {n > 1 && <>
            <button type="button" className="gal-nav gal-prev" onClick={() => go(-1)} aria-label="Προηγούμενη"><Icon n="back" s={26} /></button>
            <button type="button" className="gal-nav gal-next" onClick={() => go(1)} aria-label="Επόμενη"><Icon n="chevron" s={26} /></button>
          </>}
          <p className="gal-c">{i + 1} / {n}</p>
        </div>
      )}
    </>
  );
}
