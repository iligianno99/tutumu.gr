// A short burst of confetti (CSS only). Shown once when it mounts.
const COLORS = ["#ffcc0d", "#170a96", "#4f3bff", "#1a8f4c", "#ff6b5b", "#36b5ff"];
export default function Confetti({ n = 36 }: { n?: number }) {
  return (
    <div className="confetti" aria-hidden="true">
      {Array.from({ length: n }, (_, i) => {
        const x = (i * 37) % 100, d = (i * 53) % 60, rot = (i * 97) % 360, dur = 1.6 + ((i * 29) % 10) / 10;
        return <i key={i} style={{ left: `${x}%`, background: COLORS[i % COLORS.length], animationDelay: `${d * 10}ms`, animationDuration: `${dur}s`, transform: `rotate(${rot}deg)` }} />;
      })}
    </div>
  );
}
