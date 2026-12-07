"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import Loader from "@/components/Loader";

// Shows the loader when an internal link starts a navigation that takes more than a moment,
// and hides it when the new page is there. Forms use <Pending /> instead.
export default function NavLoader() {
  const [on, setOn] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const path = usePathname();
  const search = useSearchParams().toString();

  useEffect(() => {
    if (timer.current) clearTimeout(timer.current);
    setOn(false);
  }, [path, search]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as HTMLElement).closest("a");
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin || url.pathname.startsWith("/prototype")) return;
      if (url.pathname === location.pathname && url.search === location.search) return; // same page or #section
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setOn(true), 100);
      setTimeout(() => setOn(false), 15000); // never stay stuck
    };
    // Capture phase: next/link calls preventDefault on its own click, so a normal listener never sees it.
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  return on ? <Loader /> : null;
}
