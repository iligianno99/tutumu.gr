// A side view of a car in the car's colour (used until the owner adds a photo).
export default function CarArt({ color = "#c7322b", className }: { color?: string; className?: string }) {
  const light = ["#f3f3f3", "#d9c7a3", "#f2c230"].includes(color);
  return (
    <svg className={className} viewBox="0 0 240 110" aria-hidden="true">
      <ellipse cx="120" cy="99" rx="102" ry="6" fill="rgba(0,0,0,.12)" />
      <path d="M16 79c-1-15 6-22 20-24l34-6c13-17 29-25 52-25h36c22 0 37 10 50 25l17 4c10 3 15 9 15 20v6c0 3-2 5-5 5H21c-3 0-5-2-5-5Z"
        fill={color} stroke={light ? "rgba(0,0,0,.18)" : "none"} strokeWidth="1.5" />
      <path d="M79 51c11-14 24-20 43-20h28c17 0 29 6 39 20Z" fill="#cfe6f7" />
      <path d="M134 31v20" stroke={color} strokeWidth="4" />
      <rect x="214" y="62" width="12" height="6" rx="3" fill="#ffe38a" />
      <rect x="16" y="64" width="9" height="6" rx="3" fill="#ff6b5b" />
      <path d="M40 66h170" stroke="rgba(0,0,0,.12)" strokeWidth="2" />
      {[64, 180].map((x) => (
        <g key={x}><circle cx={x} cy="84" r="17" fill="#1d1d1f" /><circle cx={x} cy="84" r="8" fill="#c9ccd3" /><circle cx={x} cy="84" r="3" fill="#1d1d1f" /></g>
      ))}
    </svg>
  );
}
