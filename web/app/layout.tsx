import type { Metadata } from "next";
import { Suspense } from "react";
import Header from "@/components/Header";
import NavLoader from "@/components/NavLoader";
import FormHints from "@/components/FormHints";
import VisitTracker from "@/components/VisitTracker";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Tutumu: συνεργεία, ραντεβού και βιβλίο service", template: "%s · Tutumu" },
  description: "Βρες αξιόπιστο συνεργείο, κλείσε ραντεβού online και κράτα όλο το ιστορικό του αυτοκινήτου σου σε ένα σημείο.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="el">
      <body>
        <Header />
        {children}
        <Suspense fallback={null}><NavLoader /></Suspense>
        <FormHints />
        <Analytics />
        <VisitTracker />
        <footer>© Tutumu · <a href="/oroi">Όροι χρήσης</a> · <a href="/aporrito">Απόρρητο</a></footer>
      </body>
    </html>
  );
}
