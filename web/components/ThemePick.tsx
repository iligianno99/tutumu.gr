"use client";
import { useEffect, useState } from "react";
import Icon from "@/components/Icon";

type T = "auto" | "light" | "dark";
const KEY = "tt_theme";

/** Light / dark / automatic theme, kept on this device (owner 31/12/2026). Applied before paint by the script in the root layout. */
export default function ThemePick() {
  const [t, setT] = useState<T>("auto");
  useEffect(() => { const v = localStorage.getItem(KEY); if (v === "light" || v === "dark") setT(v); }, []);
  const pick = (v: T) => {
    setT(v);
    const d = document.documentElement;
    if (v === "auto") { localStorage.removeItem(KEY); delete d.dataset.theme; d.style.colorScheme = ""; }
    else { localStorage.setItem(KEY, v); d.dataset.theme = v; d.style.colorScheme = v; }
  };
  const opts: [T, string, "sun" | "moon" | "contrast"][] = [["light", "Φωτεινό", "sun"], ["dark", "Σκούρο", "moon"], ["auto", "Αυτόματο", "contrast"]];
  return (
    <div className="theme-pick" role="radiogroup" aria-label="Θέμα">
      {opts.map(([v, l, ic]) => (
        <button key={v} type="button" role="radio" aria-checked={t === v} className={`tp-o${t === v ? " on" : ""}`} onClick={() => pick(v)}><Icon n={ic} s={22} /><span>{l}</span></button>
      ))}
    </div>
  );
}
