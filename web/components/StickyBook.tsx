"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import Icon, { type IconName } from "@/components/Icon";

// Mobile: once the main «Κλείσε ραντεβού» button scrolls out of view, the same button stays at the bottom of the screen.
export default function StickyBook({ href, name, note, label = "Κλείσε ραντεβού", icon = "cal" }: { href: string; name: string; note?: string; label?: string; icon?: IconName }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const main = document.querySelector(".bp-book");
    if (!main) return;
    const io = new IntersectionObserver(([e]) => setShow(!e.isIntersecting && e.boundingClientRect.top < 0));
    io.observe(main);
    return () => io.disconnect();
  }, []);
  return (
    <div className={"bk-sticky" + (show ? " on" : "")} aria-hidden={!show} inert={!show}>
      <div className="bk-sticky-t"><b>{name}</b>{note && <small>{note}</small>}</div>
      <Link className="btn yel" href={href} scroll={false}><Icon n={icon} s={18} /> {label}</Link>
    </div>
  );
}
