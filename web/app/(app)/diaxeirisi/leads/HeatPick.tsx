"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import Icon from "@/components/Icon";
import { HEATS, HEAT_ICON, HEAT_L } from "@/lib/leads";
import { setHeat } from "./actions";

/** Cold / normal / hot. `compact`: one badge that cycles on tap (board cards); otherwise three chips (lead page). */
export default function HeatPick({ id, k, compact = false, iconOnly = false }: { id: string; k: string; compact?: boolean; iconOnly?: boolean }) {
  const router = useRouter();
  const [cur, setCur] = useState(k);
  const [, start] = useTransition();
  function pick(h: string) {
    if (h === cur) return;
    const prev = cur;
    setCur(h);
    start(async () => { if (!(await setHeat(id, h))) setCur(prev); router.refresh(); });
  }
  if (compact) {
    const order = ["cold", "normal", "hot"], nx = order[(order.indexOf(cur) + 1) % 3];
    return (
      <button type="button" className={`ld-heat h-${cur}${iconOnly ? " ld-heat-ic" : ""}`} onClick={() => pick(nx)} title={`Πάτα για «${HEAT_L[nx]}»`} aria-label={`${HEAT_L[cur]}: πάτα για «${HEAT_L[nx]}»`}>
        <Icon n={HEAT_ICON[cur] ?? "thermo"} s={iconOnly ? 15 : 13} />{iconOnly ? null : <> {HEAT_L[cur]}</>}
      </button>
    );
  }
  return (
    <div className="chips ld-heats" role="group" aria-label="Ενδιαφέρον">
      {HEATS.map(([h, t, ic]) => (
        <button key={h} type="button" className={`chip h-${h}${cur === h ? " on" : ""}`} aria-pressed={cur === h} onClick={() => pick(h)}><Icon n={ic} s={14} /> {t}</button>
      ))}
    </div>
  );
}
