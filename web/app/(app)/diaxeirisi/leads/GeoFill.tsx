"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Icon from "@/components/Icon";
import { geoBatch } from "./mapActions";

// Keeps calling `geoBatch` (≈45 seconds each, 1 OpenStreetMap request a second) until every area has coordinates and a boundary try.
export default function GeoFill({ total }: { total: number }) {
  const router = useRouter();
  const [run, setRun] = useState(false);
  const [left, setLeft] = useState(total);
  const [msg, setMsg] = useState("");

  async function go() {
    setRun(true); setMsg("");
    let rest = total, idle = 0;
    try {
      while (rest > 0 && idle < 2) {
        const r = await geoBatch();
        rest = r.left; setLeft(rest);
        idle = r.done + r.shapes ? 0 : idle + 1;
        if (r.failed) { setMsg("Το OpenStreetMap σταμάτησε να απαντά. Δοκίμασε ξανά σε λίγο."); break; }
        router.refresh();
      }
    } catch { setMsg("Κάτι πήγε στραβά. Πάτα ξανά για να συνεχίσει από εκεί που έμεινε."); }
    setRun(false);
  }

  return (
    <span className="geo-fill">
      <button type="button" className="btn ghost sm" onClick={go} disabled={run}>
        <Icon n="pin" s={16} /> {run ? `Ψάχνω… απομένουν ${left}` : "Βρες τες"}
      </button>
      {run ? <span className="meta"> Μένει ανοιχτό μέχρι να τελειώσει (περίπου {Math.ceil((left * 2.5) / 60)} λεπτά).</span> : null}
      {msg ? <span className="err" role="alert"> {msg}</span> : null}
    </span>
  );
}
