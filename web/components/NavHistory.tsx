"use client";
import { useEffect } from "react";

let submitAt = 0;
import { usePathname, useSearchParams } from "next/navigation";
import { recordNav } from "@/lib/navStack";

/** Keeps the in-app page history that BackLink uses. */
export default function NavHistory() {
  const p = usePathname(), q = useSearchParams().toString();
  useEffect(() => {
    // Server-action forms (React marks them with $ACTION inputs or a javascript: action): the page they lead to replaces the form page.
    const on = (e: Event) => { const f = e.target as HTMLFormElement; if (f.action?.startsWith("javascript:") || f.querySelector('input[name^="$ACTION"]')) submitAt = Date.now(); };
    document.addEventListener("submit", on, true);
    return () => document.removeEventListener("submit", on, true);
  }, []);
  useEffect(() => { if (p) { recordNav(p, p + (q ? `?${q}` : ""), Date.now() - submitAt < 8000); submitAt = 0; } }, [p, q]);
  return null;
}
