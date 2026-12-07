"use client";
import { useEffect, useRef, useState } from "react";
import Icon from "@/components/Icon";

// Pick which part of a photo to keep: drag to move, zoom with the slider, the wheel or two fingers.
// Hands back a JPEG of the framed area (at most `outW` px wide) in the given aspect ratio.
export default function ImageCropper({ src, aspect = 16 / 10, outW = 1600, doneLabel = "Αποθήκευση", onDone, onCancel }: {
  src: string; doneLabel?: React.ReactNode; aspect?: number; outW?: number; onDone: (f: File) => void; onCancel: () => void;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const img = useRef<HTMLImageElement | null>(null);
  const [W, setW] = useState(0);
  const [nat, setNat] = useState<{ w: number; h: number } | null>(null);
  const [z, setZ] = useState(1);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const pts = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ d: number; z: number } | null>(null);
  const [busy, setBusy] = useState(false);

  const H = W / aspect;
  const base = nat ? Math.max(W / nat.w, H / nat.h) : 1;
  const dw = nat ? nat.w * base * z : 0, dh = nat ? nat.h * base * z : 0;
  const clamp = (p: { x: number; y: number }, zz = z) => {
    if (!nat) return p;
    const w = nat.w * base * zz, h = nat.h * base * zz;
    return { x: Math.min(0, Math.max(W - w, p.x)), y: Math.min(0, Math.max(H - h, p.y)) };
  };

  useEffect(() => {
    const el = frame.current; if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth)); ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useEffect(() => {
    const i = new Image();
    if (/^https?:/.test(src)) i.crossOrigin = "anonymous"; // stored photo: needed to export the canvas
    i.onload = () => { img.current = i; setNat({ w: i.naturalWidth, h: i.naturalHeight }); };
    i.src = src;
  }, [src]);
  // Start centred whenever the photo or the frame size changes.
  useEffect(() => { if (nat && W) { setZ(1); setPos({ x: (W - nat.w * base) / 2, y: (H - nat.h * base) / 2 }); } }, [nat, W]); // eslint-disable-line react-hooks/exhaustive-deps

  // Zoom keeping the point (cx, cy) of the frame where it is.
  const zoomTo = (nz: number, cx = W / 2, cy = H / 2) => {
    nz = Math.min(4, Math.max(1, nz));
    setPos((p) => clamp({ x: cx - ((cx - p.x) * nz) / z, y: cy - ((cy - p.y) * nz) / z }, nz));
    setZ(nz);
  };

  const down = (e: React.PointerEvent) => {
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.current.size === 2) { const [a, b] = [...pts.current.values()]; pinch.current = { d: Math.hypot(a.x - b.x, a.y - b.y), z }; }
  };
  const move = (e: React.PointerEvent) => {
    const prev = pts.current.get(e.pointerId); if (!prev) return;
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.current.size === 2 && pinch.current) {
      const [a, b] = [...pts.current.values()]; const r = frame.current!.getBoundingClientRect();
      zoomTo(pinch.current.z * (Math.hypot(a.x - b.x, a.y - b.y) / pinch.current.d), (a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top);
    } else if (pts.current.size === 1) {
      setPos((p) => clamp({ x: p.x + e.clientX - prev.x, y: p.y + e.clientY - prev.y }));
    }
  };
  const up = (e: React.PointerEvent) => { pts.current.delete(e.pointerId); if (pts.current.size < 2) pinch.current = null; };
  useEffect(() => {
    const el = frame.current; if (!el) return;
    const wheel = (e: WheelEvent) => { e.preventDefault(); const r = el.getBoundingClientRect(); zoomTo(z * (e.deltaY < 0 ? 1.1 : 1 / 1.1), e.clientX - r.left, e.clientY - r.top); };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  });
  const key = (e: React.KeyboardEvent) => {
    const k: Record<string, [number, number]> = { ArrowLeft: [10, 0], ArrowRight: [-10, 0], ArrowUp: [0, 10], ArrowDown: [0, -10] };
    if (k[e.key]) { e.preventDefault(); setPos((p) => clamp({ x: p.x + k[e.key][0], y: p.y + k[e.key][1] })); }
    else if (e.key === "+" || e.key === "=") zoomTo(z * 1.1); else if (e.key === "-") zoomTo(z / 1.1);
  };

  const done = async () => {
    if (!img.current || !nat) return;
    setBusy(true);
    const k = base * z, sw = W / k, sh = H / k;
    const w = Math.round(Math.min(outW, sw)), h = Math.round(w / aspect);
    const c = document.createElement("canvas"); c.width = w; c.height = h;
    c.getContext("2d")!.drawImage(img.current, -pos.x / k, -pos.y / k, sw, sh, 0, 0, w, h);
    const blob: Blob | null = await new Promise((r) => c.toBlob(r, "image/jpeg", 0.85));
    setBusy(false);
    if (blob) onDone(new File([blob], "car.jpg", { type: "image/jpeg" }));
  };

  return (
    <div className="crop">
      <div ref={frame} className="crop-f" style={{ aspectRatio: String(aspect) }} tabIndex={0} onKeyDown={key}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
        aria-label="Σύρε για να μετακινήσεις τη φωτογραφία. Βέλη για μετακίνηση, + και − για ζουμ.">
        {/* eslint-disable-next-line @next/next/no-img-element -- local photo being framed */}
        {nat && <img src={src} crossOrigin={/^https?:/.test(src) ? "anonymous" : undefined} alt="" draggable={false} style={{ width: dw, height: dh, transform: `translate(${pos.x}px, ${pos.y}px)` }} />}
        <span className="crop-grid" aria-hidden="true" />
      </div>
      <p className="crop-hint"><Icon n="info" s={16} /> Σύρε τη φωτογραφία για να διαλέξεις τι θα φαίνεται.</p>
      <div className="crop-z">
        <button type="button" className="ibtn dark" onClick={() => zoomTo(z / 1.2)} aria-label="Σμίκρυνση">−</button>
        <input type="range" min={1} max={4} step={0.01} value={z} onChange={(e) => zoomTo(+e.target.value)} aria-label="Ζουμ" />
        <button type="button" className="ibtn dark" onClick={() => zoomTo(z * 1.2)} aria-label="Μεγέθυνση">+</button>
      </div>
      <div className="crop-a">
        <button type="button" className="btn ghost" onClick={onCancel}>Άλλη φωτογραφία</button>
        <button type="button" className="btn" onClick={done} disabled={!nat || busy}><Icon n="check" s={18} /> {doneLabel}</button>
      </div>
    </div>
  );
}
