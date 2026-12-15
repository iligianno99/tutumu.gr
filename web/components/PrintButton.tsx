"use client";
import Icon from "@/components/Icon";

// Opens the browser's print dialog (choose «Αποθήκευση ως PDF» for a file to send to the printer).
export default function PrintButton({ label = "Εκτύπωση / PDF" }: { label?: string }) {
  return <button type="button" className="btn" onClick={() => window.print()}><Icon n="note" s={18} /> {label}</button>;
}
