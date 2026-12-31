"use client";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Icon from "@/components/Icon";

// A button that opens a QR code full screen (to show at the counter or screenshot), with a close button.
export default function QrFull({ svg, title, label = "Δείξε το QR σε πλήρη οθόνη", className = "btn ghost qr-open", icon = "expand" }: { svg: string; title: string; label?: string; className?: string; icon?: "expand" | "qr" }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("keydown", k);
    const o = document.body.style.overflow; document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", k); document.body.style.overflow = o; };
  }, [open]);
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}><Icon n={icon} s={16} /> {label}</button>
      {open && createPortal(
        <div className="qr-full" role="dialog" aria-modal="true" aria-label={title} onClick={() => setOpen(false)}>
          <button type="button" className="qr-x" aria-label="Κλείσιμο" onClick={() => setOpen(false)}><Icon n="x" s={26} /></button>
          <div className="qr-box" onClick={(e) => e.stopPropagation()}>
            <span dangerouslySetInnerHTML={{ __html: svg }} />
            <p>{title}</p>
          </div>
          <button type="button" className="btn qr-close" onClick={() => setOpen(false)}><Icon n="x" s={18} /> Κλείσιμο</button>
        </div>, document.body)}
    </>
  );
}
