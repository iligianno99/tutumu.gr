"use client";
import { useState } from "react";
import Icon from "@/components/Icon";

/* A password field with an eye button that shows or hides what was typed. */
export default function PasswordInput(props: React.InputHTMLAttributes<HTMLInputElement>) {
  const [show, setShow] = useState(false);
  return (
    <div className="pw-wrap">
      <input {...props} type={show ? "text" : "password"} autoCapitalize="none" autoCorrect="off" spellCheck={false} />
      <button type="button" className="pw-eye" onClick={() => setShow(!show)} aria-label={show ? "Απόκρυψη κωδικού" : "Εμφάνιση κωδικού"} aria-pressed={show}>
        <Icon n={show ? "eyeoff" : "eye"} s={20} />
      </button>
    </div>
  );
}
