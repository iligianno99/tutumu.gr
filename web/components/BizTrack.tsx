"use client";
import { useEffect } from "react";
import { track } from "@/app/epixeiriseis/actions";

// Counts one page view per visit (in the browser, so link prefetches and crawlers don't count).
export function TrackView({ id }: { id: string }) {
  useEffect(() => {
    const k = `tv-${id}`;
    if (sessionStorage.getItem(k)) return;
    sessionStorage.setItem(k, "1");
    track(id, "views").catch(() => {});
  }, [id]);
  return null;
}

// A contact link (call, Viber, map…) that is counted when tapped.
export function TrackLink({ id, what, ...a }: { id: string; what: string } & React.AnchorHTMLAttributes<HTMLAnchorElement>) {
  return <a {...a} onClick={() => { track(id, what).catch(() => {}); }} />;
}
