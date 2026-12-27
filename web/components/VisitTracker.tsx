"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { importTouch, rememberTouch } from "@/lib/touch";

// Counts a page view on every navigation. No cookies; the only thing kept in the browser is the first non-direct touch (lib/touch.ts).
// The first view of a page load also sends the referrer and query string, so /api/v can work out the channel (lib/channels.ts).
let first = true;

export default function VisitTracker() {
  const path = usePathname();
  useEffect(() => {
    if (!path) return;
    if (first) { importTouch(location.search); rememberTouch(document.referrer, location.search, path); }
    const body = JSON.stringify(first ? { p: path, r: document.referrer, q: location.search } : { p: path });
    first = false;
    const blob = new Blob([body], { type: "text/plain" });
    if (!navigator.sendBeacon?.("/api/v", blob)) fetch("/api/v", { method: "POST", body, keepalive: true }).catch(() => {});
  }, [path]);
  return null;
}
