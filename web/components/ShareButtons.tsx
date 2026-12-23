"use client";
import Icon from "@/components/Icon";

// Send a ready message with a link through WhatsApp, Viber or the phone's own share sheet.
export default function ShareButtons({ text, url }: { text: string; url: string }) {
  const msg = `${text}\n\n${url}\n`;
  return (
    <div className="share-btns">
      <a className="btn ghost sm" href={`https://wa.me/?text=${encodeURIComponent(msg)}`} target="_blank" rel="noopener"><Icon n="whatsapp" s={18} /> WhatsApp</a>
      <a className="btn ghost sm" href={`viber://forward?text=${encodeURIComponent(msg)}`}><Icon n="viber" s={18} /> Viber</a>
      <button type="button" className="btn ghost sm" onClick={async () => {
        try { if (navigator.share) await navigator.share({ text: msg }); else { await navigator.clipboard.writeText(msg); alert("Το μήνυμα αντιγράφηκε."); } } catch { /* cancelled */ }
      }}><Icon n="share" s={18} /> Άλλο</button>
    </div>
  );
}
