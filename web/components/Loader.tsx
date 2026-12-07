import Image from "next/image";

// Full-screen loading state: the page fades and the logo sits in the middle of a spinning wheel.
export default function Loader() {
  return (
    <div className="loader" role="status" aria-live="polite">
      <div className="wheel">
        <svg className="tyre" viewBox="0 0 120 120" aria-hidden="true">
          <circle cx="60" cy="60" r="52" fill="none" stroke="#1b1840" strokeWidth="14" />
          <circle cx="60" cy="60" r="52" fill="none" stroke="#3a3570" strokeWidth="14" strokeDasharray="5 7" />
          <circle cx="60" cy="60" r="41" fill="none" stroke="#ffcc0d" strokeWidth="4" strokeLinecap="round" strokeDasharray="34 30" />
        </svg>
        <span className="hub"><Image src="/logo-mark.png" alt="" width={50} height={26} priority /></span>
      </div>
      <span className="sr">Φόρτωση…</span>
    </div>
  );
}
