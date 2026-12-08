"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

// Counts a page view on every navigation. No cookies, nothing stored in the browser.
export default function VisitTracker() {
  const path = usePathname();
  useEffect(() => {
    if (!path) return;
    const blob = new Blob([path], { type: "text/plain" });
    if (!navigator.sendBeacon?.("/api/v", blob)) fetch("/api/v", { method: "POST", body: path, keepalive: true }).catch(() => {});
  }, [path]);
  return null;
}
