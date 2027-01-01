"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import Icon from "@/components/Icon";
import { readNav } from "@/lib/navStack";

/**
 * «Πίσω» that returns to the page the user came from inside the app (with its filters and tab);
 * on a direct visit it goes to `href`. The label is `label` when that is where it goes, otherwise «Πίσω».
 */
export default function BackLink({ href, label, className = "back" }: { href: string; label: string; className?: string }) {
  const [to, setTo] = useState<{ u: string; same: boolean } | null>(null);
  useEffect(() => {
    const s = readNav(), here = location.pathname;
    const i = s[s.length - 1]?.p === here ? s.length - 2 : s.length - 1;
    const prev = s[i];
    if (prev && prev.p !== here) setTo({ u: prev.u, same: prev.p === href.split(/[?#]/)[0] });
  }, [href]);
  return (
    <Link href={to?.u ?? href} className={className}>
      <span className="back-i"><Icon n="back" s={18} /></span><span className="back-t">{!to || to.same ? label : "Πίσω"}</span>
    </Link>
  );
}
