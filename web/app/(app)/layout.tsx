import type { Metadata } from "next";

// Everything behind login: never indexed.
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return <main className="wrap">{children}</main>;
}
