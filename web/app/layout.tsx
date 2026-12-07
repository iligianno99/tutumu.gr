import type { Metadata } from "next";
import Header from "@/components/Header";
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
        <footer>© Tutumu · <a href="/oroi">Όροι χρήσης</a> · <a href="/aporrito">Απόρρητο</a></footer>
      </body>
    </html>
  );
}
