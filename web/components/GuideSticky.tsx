"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import Icon from "@/components/Icon";

// Mobile sign-up bar on guide pages: shows after the reader scrolls past the header, hides while the end CTA is on screen.
export default function GuideSticky() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const end = document.getElementById("ypenthymisi");
    let endSeen = false;
    const io = end ? new IntersectionObserver(([e]) => { endSeen = e.isIntersecting; tick(); }) : null;
    function tick() { setOn(window.scrollY > 500 && !endSeen); }
    if (end) io!.observe(end);
    window.addEventListener("scroll", tick, { passive: true });
    return () => { window.removeEventListener("scroll", tick); io?.disconnect(); };
  }, []);
  return (
    <div className={`gd-sticky${on ? " on" : ""}`} aria-hidden={!on}>
      <Link className="btn yel" href="/eggrafi" tabIndex={on ? 0 : -1}><Icon n="bell" s={18} /> Θέλω υπενθύμιση δωρεάν</Link>
    </div>
  );
}
