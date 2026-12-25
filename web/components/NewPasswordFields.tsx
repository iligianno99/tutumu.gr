"use client";
import { useRef } from "react";
import PasswordInput from "@/components/PasswordInput";

/* New password twice: the second field must match the first (checked here and again by the server). */
export default function NewPasswordFields() {
  const a = useRef<HTMLDivElement>(null);
  const check = () => {
    const [p1, p2] = Array.from(a.current?.querySelectorAll("input") ?? []) as HTMLInputElement[];
    if (p2) p2.setCustomValidity(p2.value && p1.value !== p2.value ? "Οι δύο κωδικοί δεν είναι ίδιοι." : "");
  };
  return (
    <div ref={a} onInput={check}>
      <label htmlFor="password">Νέος κωδικός (τουλάχιστον 8 χαρακτήρες)</label>
      <PasswordInput id="password" name="password" autoComplete="new-password" minLength={8} required />
      <label htmlFor="password2">Γράψε τον ξανά</label>
      <PasswordInput id="password2" name="password2" autoComplete="new-password" minLength={8} required />
    </div>
  );
}
