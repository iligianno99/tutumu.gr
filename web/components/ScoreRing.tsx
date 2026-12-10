import { level } from "@/lib/cars";

// Circular progress of the car profile (0–100), coloured by level.
export default function ScoreRing({ value, size = 76, label = true }: { value: number; size?: number; label?: boolean }) {
  const r = 42, c = 2 * Math.PI * r, tone = level(value).tone;
  return (
    <div className={`ring ring-${tone}`} style={{ width: size, height: size }} role="img" aria-label={`Πληρότητα ${value}%`}>
      <svg viewBox="0 0 100 100">
        <circle cx="50" cy="50" r={r} className="ring-bg" />
        <circle cx="50" cy="50" r={r} className="ring-fg" strokeDasharray={c} strokeDashoffset={c * (1 - value / 100)} />
      </svg>
      {label && <b style={{ fontSize: size * (value >= 100 ? 0.22 : 0.26), letterSpacing: value >= 100 ? "-.02em" : undefined }}>{value}<small>%</small></b>}
    </div>
  );
}
