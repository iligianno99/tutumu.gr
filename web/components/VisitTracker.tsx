"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

// Counts a page view on every navigation. No cookies, nothing stored in the browser.
// The first view of a page load also sends the referrer and query string, so /api/v can work out the channel (lib/channels.ts).
let first = true;

export default function VisitTracker() {
  const path = usePathname();
  useEffect(() => {
    if (!path) return;
    const body = JSON.stringify(first ? { p: path, r: document.referrer, q: location.search } : { p: path });
    first = false;
    const blob = new Blob([body], { type: "text/plain" });
    if (!navigator.sendBeacon?.("/api/v", blob)) fetch("/api/v", { method: "POST", body, keepalive: true }).catch(() => {});
  }, [path]);
  return null;
}
