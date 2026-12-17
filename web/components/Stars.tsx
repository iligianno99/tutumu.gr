import { stars1 } from "@/lib/bookings";

const STAR = "m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1Z";

// Five stars filled to `value` (0–5), e.g. 4,3. Screen readers get the number.
export default function Stars({ value, s = 16, count }: { value: number; s?: number; count?: number }) {
  const pct = Math.max(0, Math.min(100, (value / 5) * 100));
  return (
    <span className="stars" aria-label={`${stars1(value)} στα 5${count !== undefined ? `, ${count} κριτικές` : ""}`} role="img">
      <span className="stars-row" style={{ height: s }}>
        <span className="stars-bg">{[0, 1, 2, 3, 4].map((i) => <svg key={i} width={s} height={s} viewBox="0 0 24 24" aria-hidden="true"><path d={STAR} /></svg>)}</span>
        <span className="stars-fg" style={{ width: `${pct}%` }}>{[0, 1, 2, 3, 4].map((i) => <svg key={i} width={s} height={s} viewBox="0 0 24 24" aria-hidden="true"><path d={STAR} /></svg>)}</span>
      </span>
      {count !== undefined && <span className="stars-n"><b>{stars1(value)}</b> ({count})</span>}
    </span>
  );
}

// 1–5 star picker made of radio buttons (works without JavaScript).
export function StarInput({ name, label, value }: { name: string; label: string; value?: number }) {
  return (
    <fieldset className="star-in">
      <legend>{label}</legend>
      <div>
        {[5, 4, 3, 2, 1].map((n) => (
          <label key={n} title={`${n} στα 5`}>
            <input type="radio" name={name} value={n} required defaultChecked={value === n} data-err="Διάλεξε από 1 έως 5 αστέρια." />
            <svg width={34} height={34} viewBox="0 0 24 24" aria-hidden="true"><path d={STAR} /></svg>
            <span className="sr">{n} αστέρια</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
