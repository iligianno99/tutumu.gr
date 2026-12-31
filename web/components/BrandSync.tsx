"use client";
import { useEffect } from "react";

/** «Όλες τις μάρκες» vs specific brands stay in step: picking a brand unticks «Όλες», ticking «Όλες» clears the brands, none left ticks «Όλες» again (owner 31/12/2026). */
export default function BrandSync({ id }: { id: string }) {
  useEffect(() => {
    const fs = document.getElementById(id);
    if (!fs) return;
    const all = fs.querySelector<HTMLInputElement>('input[name="all_brands"]');
    const list = () => [...fs.querySelectorAll<HTMLInputElement>('input[name="brands"]')];
    const on = (e: Event) => {
      const t = e.target as HTMLInputElement;
      if (!all) return;
      if (t === all && all.checked) list().forEach((x) => { x.checked = false; });
      else if (t.name === "brands") all.checked = !list().some((x) => x.checked);
    };
    fs.addEventListener("change", on);
    return () => fs.removeEventListener("change", on);
  }, [id]);
  return null;
}
