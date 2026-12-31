"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import Icon from "@/components/Icon";
import { NEWS_KEY } from "@/lib/whatsnew";

/** «Τι νέο υπάρχει» as a header icon, highlighted while there is news the user hasn't opened (owner 31/12/2026). */
export default function NewsBtn({ latest }: { latest: string }) {
  const [fresh, setFresh] = useState(false);
  useEffect(() => {
    const check = () => { try { setFresh(!!latest && (localStorage.getItem(NEWS_KEY) ?? "") < latest); } catch { /* private mode */ } };
    check();
    window.addEventListener("storage", check); window.addEventListener("tt-news-seen", check);
    return () => { window.removeEventListener("storage", check); window.removeEventListener("tt-news-seen", check); };
  }, [latest]);
  return (
    <Link className={`ibtn news-btn${fresh ? " fresh" : ""}`} href="/ti-neo" aria-label={fresh ? "Τι νέο υπάρχει, έχει κάτι νέο" : "Τι νέο υπάρχει"} title="Τι νέο υπάρχει">
      <Icon n="megaphone" />{fresh && <span className="news-dot" aria-hidden />}
    </Link>
  );
}
