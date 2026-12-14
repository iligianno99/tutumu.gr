"use client";

import { useEffect } from "react";
import { pageSeen } from "./actions";

// Runs in the browser only, so the link previews of Viber/WhatsApp/Facebook do not count as «άνοιξε τη σελίδα».
export default function Seen({ token }: { token: string }) {
  useEffect(() => {
    const k = `tt_seen_${token.slice(0, 12)}`;
    try { if (sessionStorage.getItem(k)) return; sessionStorage.setItem(k, "1"); } catch {}
    void pageSeen(token);
  }, [token]);
  return null;
}
