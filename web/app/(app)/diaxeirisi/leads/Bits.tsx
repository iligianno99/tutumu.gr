import Icon, { type IconName } from "@/components/Icon";
import { HEAT_ICON, HEAT_L, STAGE_ICON, STAGE_L } from "@/lib/leads";

// Small shared pieces of the CRM pages (server-safe).
export function StageBadge({ k }: { k: string }) {
  return <span className={`ld-st s-${k}`}><Icon n={STAGE_ICON[k] ?? "flag"} s={13} /> {STAGE_L[k] ?? k}</span>;
}

/** Section title with an icon in a soft circle. */
export function H({ i, children, n, tone = "" }: { i: IconName; children: React.ReactNode; n?: number; tone?: string }) {
  return <h2 className="ld-ht"><span className={`ld-hi ${tone}`}><Icon n={i} s={18} /></span>{children}{n !== undefined ? <small className="meta">{n}</small> : null}</h2>;
}

/** Icon + text on one line (meta facts). */
export function Fact({ i, children }: { i: IconName; children: React.ReactNode }) {
  return <span className="ld-fact"><Icon n={i} s={14} />{children}</span>;
}

/** Friendly empty state. */
export function Empty({ i, title, children }: { i: IconName; title: string; children?: React.ReactNode }) {
  return <div className="ld-empty"><span className="ld-hi big"><Icon n={i} s={26} /></span><b>{title}</b>{children ? <p className="meta">{children}</p> : null}</div>;
}

/** Cold / normal / hot. */
export function HeatBadge({ k }: { k: string }) {
  return <span className={`ld-heat h-${k}`}><Icon n={HEAT_ICON[k] ?? "thermo"} s={13} /> {HEAT_L[k] ?? k}</span>;
}
