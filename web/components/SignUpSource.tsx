"use client";
import { useEffect, useState } from "react";
import { readTouch } from "@/lib/touch";

// Hidden field with the visitor's first touch (lib/touch.ts), saved with the new account as `src`.
export default function SignUpSource() {
  const [v, setV] = useState("");
  useEffect(() => { const t = readTouch(); if (t) setV(JSON.stringify(t)); }, []);
  return v ? <input type="hidden" name="src" value={v} /> : null;
}
