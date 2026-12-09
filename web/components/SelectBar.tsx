"use client";
import { useEffect, useState } from "react";

// Checkbox selection for a list rendered twice (cards on mobile, table on desktop): inputs share
// `name="u"` and `form={form}`; this keeps copies in step and shows a sticky bar with the count.
export default function SelectBar({ form, total }: { form: string; total: number }) {
  const [n, setN] = useState(0);
  const boxes = () => [...document.querySelectorAll<HTMLInputElement>(`input[name="u"][form="${form}"]`)];
  const count = () => setN(new Set(boxes().filter((b) => b.checked).map((b) => b.value)).size);
  useEffect(() => {
    const on = (e: Event) => {
      const t = e.target as HTMLInputElement;
      if (t.name !== "u" || t.getAttribute("form") !== form) return;
      for (const b of boxes()) if (b.value === t.value) b.checked = t.checked;
      count();
    };
    // Send each user once: the copy in the hidden layout (cards or table) stays out of the request.
    const sub = (e: Event) => { if ((e.target as HTMLElement).id === form) for (const b of boxes()) b.disabled = b.offsetParent === null; };
    const show = () => { for (const b of boxes()) b.disabled = false; };
    document.addEventListener("change", on);
    document.addEventListener("submit", sub, true);
    window.addEventListener("pageshow", show);
    count();
    return () => { document.removeEventListener("change", on); document.removeEventListener("submit", sub, true); window.removeEventListener("pageshow", show); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const setAll = (v: boolean) => { for (const b of boxes()) b.checked = v; count(); };
  return (
    <>
      <label className="check um-all"><input type="checkbox" checked={n > 0 && n === total} onChange={(e) => setAll(e.target.checked)} /> <span>Επιλογή όλων</span></label>
      {n ? (
        <div className="um-selbar" role="region" aria-label="Επιλεγμένοι χρήστες">
          <span><b>{n}</b> {n === 1 ? "επιλεγμένος" : "επιλεγμένοι"}</span>
          <button type="button" className="btn ghost sm" onClick={() => setAll(false)}>Καθαρισμός</button>
          <button className="btn sm" form={form}>Μήνυμα σε {n}</button>
        </div>
      ) : null}
    </>
  );
}
