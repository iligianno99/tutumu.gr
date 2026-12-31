"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";

/** A GET filter form that navigates in place (router.push) and shows the loader at once: a plain form reloads the whole page
 *  and on iPhone the loader does not paint before it. Empty fields are left out of the address. */
export default function GetForm({ action, className, children }: { action: string; className?: string; children: React.ReactNode }) {
  const router = useRouter();
  const [busy, start] = useTransition();
  return (
    <form action={action} className={`${className ?? ""}${busy ? " busy" : ""}`} aria-busy={busy}
      onSubmit={(e) => {
        e.preventDefault();
        const q = new URLSearchParams();
        for (const [k, v] of new FormData(e.currentTarget)) if (typeof v === "string" && v.trim()) q.append(k, v.trim());
        const qs = q.toString();
        window.dispatchEvent(new Event("tt-nav-start"));
        start(() => router.push(qs ? `${action}?${qs}` : action));
      }}>
      {children}
    </form>
  );
}
