"use client";
import { useEffect, useState, type ReactNode } from "react";
import Icon from "@/components/Icon";
import { inAppBrowser } from "@/lib/inapp";
import { touchParam } from "@/lib/touch";

// Wraps «Συνέχεια με Google». Inside another app's browser Google sign-in fails and the first touch (kept in this
// browser's storage) would be lost, so it offers to open the same page in Chrome/Safari with the touch in `?t=`.
export default function OpenInBrowser({ children }: { children: ReactNode }) {
  const [app, setApp] = useState<string | null>(null);
  const [url, setUrl] = useState("");
  const [os, setOs] = useState<"android" | "ios" | "">("");
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    const ua = navigator.userAgent;
    const a = inAppBrowser(ua);
    if (!a) return;
    const u = new URL(location.href);
    const t = touchParam();
    if (t) u.searchParams.set("t", t);
    setApp(a); setUrl(u.toString());
    setOs(/Android/i.test(ua) ? "android" : /iPhone|iPad|iPod/i.test(ua) ? "ios" : "");
  }, []);
  if (!app) return <>{children}</>;
  const href = os === "android"
    ? `intent://${url.replace(/^https?:\/\//, "")}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(url)};end`
    : os === "ios" ? `x-safari-${url}` : url;
  const copy = async () => { try { await navigator.clipboard.writeText(url); setCopied(true); } catch { /* no clipboard */ } };
  return (
    <div className="oib">
      <p><Icon n="info" s={17} /> Είσαι μέσα στο {app}. Η Google δεν επιτρέπει σύνδεση από εδώ: άνοιξε τη σελίδα στο {os === "ios" ? "Safari" : "Chrome"} για «Συνέχεια με Google».</p>
      <a className="btn full g-btn" href={href}><Icon n="globe" s={18} /> Άνοιξε στο {os === "ios" ? "Safari" : os === "android" ? "Chrome" : "browser"}</a>
      <button type="button" className="link-btn oib-copy" onClick={copy}><Icon n="link" s={15} /> {copied ? "Αντιγράφηκε: επικόλλησέ το στον browser" : "Αντιγραφή συνδέσμου"}</button>
      {os === "ios" ? <p className="meta">Αν δεν ανοίξει: πάτα τις τρεις τελείες (⋯) πάνω δεξιά → «Άνοιγμα σε browser».</p> : null}
      <p className="or-sep"><span>ή με email</span></p>
    </div>
  );
}
