"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Icon from "@/components/Icon";
import { NEWS_KEY } from "@/lib/whatsnew";

/** «Νέο στο Tutumu» card: shown until the user opens /ti-neo after the newest entry (seen date kept in localStorage). */
export default function NewsCard({ latest, text }: { latest: string; text: string }) {
  const [show, setShow] = useState(false);
  useEffect(() => { try { setShow(!!latest && (localStorage.getItem(NEWS_KEY) ?? "") < latest); } catch { /* private mode */ } }, [latest]);
  if (!show) return null;
  return (
    <Link href="/ti-neo" className="news-card">
      <i><Icon n="megaphone" s={20} /></i>
      <span><b>Τι νέο υπάρχει</b><small>{text}</small></span>
      <Icon n="arrow" s={18} />
    </Link>
  );
}

/** On /ti-neo: marks everything up to `latest` as seen. */
export function NewsSeen({ latest }: { latest: string }) {
  useEffect(() => { try { localStorage.setItem(NEWS_KEY, latest); window.dispatchEvent(new Event("tt-news-seen")); } catch { /* private mode */ } }, [latest]);
  return null;
}
