import Icon from "@/components/Icon";
import Pending from "@/components/Pending";
import { HEAT_ICON, HEAT_L } from "@/lib/leads";
import { applyHeat } from "./actions";

export type HeatSuggestion = { lead_id: string; heat: string; suggest: string; score: number; reasons: string[] | null };

/** Suggested interest from replies, page views and silence (admin_heat_suggestions). Shown only when it differs. */
export default function HeatHint({ s, back, name }: { s: HeatSuggestion; back: string; name?: string }) {
  if (s.suggest === s.heat) return null;
  const why = s.reasons?.length ? s.reasons.join(" · ") : "Καμία απάντηση ή επίσκεψη στη σελίδα του πρόσφατα";
  return (
    <form action={applyHeat} className={`ld-hint h-${s.suggest}`}>
      <Pending />
      <input type="hidden" name="id" value={s.lead_id} /><input type="hidden" name="heat" value={s.suggest} /><input type="hidden" name="back" value={back} />
      <span className="ld-hint-t"><Icon n={HEAT_ICON[s.suggest] ?? "thermo"} s={16} /> {name ? <b>{name}: </b> : null}πρόταση «{HEAT_L[s.suggest]}» <small>(τώρα «{HEAT_L[s.heat] ?? s.heat}»)</small><small className="ld-hint-why">{why}</small></span>
      <button className="btn sm"><Icon n="check" s={15} /> Βάλε «{HEAT_L[s.suggest]}»</button>
    </form>
  );
}
