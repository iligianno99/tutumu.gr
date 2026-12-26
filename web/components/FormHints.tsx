"use client";
import { useEffect } from "react";

// Replaces the browser's validation bubbles (which follow the browser's language) with
// friendly Greek messages under the field, in the site's style. Works for every form.
// A field can set its own message with data-err="…".
function message(el: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement) {
  const v = el.validity, own = el.dataset.err, type = (el as HTMLInputElement).type;
  if (v.customError) return el.validationMessage;
  if (v.valueMissing) {
    if (own) return own;
    if (type === "checkbox") return "Τσέκαρε αυτό το κουτάκι για να συνεχίσεις.";
    if (type === "file") return "Διάλεξε ένα αρχείο.";
    if (type === "email") return "Γράψε το email σου.";
    if (type === "password") return "Γράψε τον κωδικό σου.";
    if (el.tagName === "SELECT" || el.classList.contains("bsel-req")) return "Διάλεξε μία επιλογή.";
    const label = el.id ? document.querySelector(`label[for="${el.id}"]`)?.childNodes[0]?.textContent?.trim() : "";
    return label ? `Συμπλήρωσε: ${label}.` : "Αυτό το πεδίο χρειάζεται.";
  }
  if (own) return own;
  if (v.typeMismatch && type === "email") return "Αυτό δεν μοιάζει με email. Π.χ. onoma@gmail.com";
  if (v.typeMismatch) return "Η τιμή δεν είναι σωστή.";
  if (v.tooShort) return `Χρειάζονται τουλάχιστον ${(el as HTMLInputElement).minLength} χαρακτήρες (έγραψες ${el.value.length}).`;
  if (v.tooLong) return `Έως ${(el as HTMLInputElement).maxLength} χαρακτήρες.`;
  if (v.rangeUnderflow) return `Η μικρότερη τιμή είναι ${(el as HTMLInputElement).min}.`;
  if (v.rangeOverflow) return `Η μεγαλύτερη τιμή είναι ${(el as HTMLInputElement).max}.`;
  if (v.badInput || v.stepMismatch) return "Γράψε έναν αριθμό.";
  if (v.patternMismatch) return el.title || "Η μορφή δεν είναι σωστή.";
  return el.validationMessage;
}

// The element after which the message goes: the field's visual box, not the bare input.
const anchor = (el: Element) => el.closest(".plate,.dsel,.bsel,.big-in,.check,.d-form .row") ?? el;

export default function FormHints() {
  useEffect(() => {
    let focused = false;
    const clear = (el: Element) => {
      el.removeAttribute("aria-invalid");
      const a = anchor(el); a.classList.remove("f-bad");
      if (a.nextElementSibling?.classList.contains("f-err")) a.nextElementSibling.remove();
    };
    const onInvalid = (e: Event) => {
      const el = e.target as HTMLInputElement;
      if (!el.form) return;
      e.preventDefault(); // no browser bubble
      clear(el);
      const a = anchor(el), p = document.createElement("p");
      p.className = "f-err"; p.setAttribute("role", "alert"); p.id = `err-${el.name || el.id || Math.random().toString(36).slice(2)}`;
      p.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M12 7v6M12 17h.01"/></svg>';
      p.append(document.createTextNode(message(el)));
      a.after(p); a.classList.add("f-bad");
      el.setAttribute("aria-invalid", "true"); el.setAttribute("aria-describedby", p.id);
      if (!focused) {
        focused = true; setTimeout(() => { focused = false; }, 0);
        const target = el.classList.contains("bsel-req") ? a.querySelector<HTMLElement>("button") : el;
        target?.focus({ preventScroll: true }); a.scrollIntoView({ block: "center", behavior: "smooth" });
      }
    };
    const onInput = (e: Event) => {
      const el = e.target as HTMLInputElement;
      if (el.getAttribute("aria-invalid") && el.checkValidity?.()) clear(el);
    };
    // Hidden helper inputs (brand, date) change without an input event of their own.
    const recheck = () => document.querySelectorAll<HTMLInputElement>("[aria-invalid=true]").forEach((el) => { if (el.validity.valid) clear(el); });
    // An error message that appears inside a form (server answer shown in place) is scrolled into view.
    const seen = new WeakSet<Element>();
    const mo = new MutationObserver(() => {
      document.querySelectorAll<HTMLElement>("p.err[role=alert]").forEach((el) => {
        if (seen.has(el) || !el.offsetParent) return; seen.add(el);
        el.scrollIntoView({ block: "center", behavior: "smooth" });
      });
    });
    mo.observe(document.body, { childList: true, subtree: true });
    document.addEventListener("invalid", onInvalid, true);
    document.addEventListener("input", onInput, true);
    document.addEventListener("change", onInput, true);
    const onClick = () => setTimeout(recheck, 0);
    document.addEventListener("click", onClick, true);
    return () => {
      mo.disconnect();
      document.removeEventListener("invalid", onInvalid, true);
      document.removeEventListener("input", onInput, true);
      document.removeEventListener("change", onInput, true);
      document.removeEventListener("click", onClick, true);
    };
  }, []);
  return null;
}
