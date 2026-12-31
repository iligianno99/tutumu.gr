"use client";
/** Quick amounts under a money input (fuel, owner 31/12/2026): one tap fills the field. */
export default function AmountChips({ target, values }: { target: string; values: number[] }) {
  const set = (v: number) => {
    const el = document.getElementById(target) as HTMLInputElement | null;
    if (!el) return;
    el.value = String(v);
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.focus();
  };
  return (
    <div className="amt-chips">
      {values.map((v) => <button key={v} type="button" className="chip" onClick={() => set(v)}>{v} €</button>)}
    </div>
  );
}
