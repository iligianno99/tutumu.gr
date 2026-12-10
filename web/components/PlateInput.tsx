"use client";
import { useState } from "react";
import { PLATE_ERROR, PLATE_PATTERN, maskPlate } from "@/lib/plate";

// Plate field in the Greek format (ΙΚΧ1234): accepts only that shape while typing.
export default function PlateInput({ defaultValue = "", onChange }: { defaultValue?: string; onChange?: (v: string) => void }) {
  const [v, setV] = useState(() => maskPlate(defaultValue));
  return (
    <div className="plate"><span>GR</span>
      <input id="plate" name="plate" value={v} placeholder="ΙΚΧ1234" required pattern={PLATE_PATTERN} data-err={PLATE_ERROR}
        autoCapitalize="characters" autoComplete="off" spellCheck={false} maxLength={7}
        onChange={(e) => { const m = maskPlate(e.target.value); setV(m); onChange?.(m); }} />
    </div>
  );
}
