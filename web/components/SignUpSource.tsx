"use client";
import { useEffect, useState } from "react";
import { importTouch, readTouch, rememberTouch } from "@/lib/touch";

// Hidden field with the visitor's first touch (lib/touch.ts), saved with the new account as `src`.
export default function SignUpSource() {
  const [v, setV] = useState("");
  useEffect(() => {
    // This runs before VisitTracker (child effects first), so record this page's own touch too: a link straight to /eggrafi?ref=… or ?utm_…
    importTouch(location.search); rememberTouch(document.referrer, location.search, location.pathname);
    const t = readTouch(); if (t) setV(JSON.stringify(t)); }, []);
  return v ? <input type="hidden" name="src" value={v} /> : null;
}
