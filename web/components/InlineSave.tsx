"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

/* A small settings form that saves in place: spinner on the button, a toast, then router.refresh()
   (no redirect, so the page never goes blank). The action returns the message to show. */
export default function InlineSave({ action, className, children }: {
  action: (f: FormData) => Promise<{ ok: boolean; msg: string }>; className?: string; children: React.ReactNode;
}) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [toast, setToast] = useState<{ t: string; k: number } | null>(null);
  return (
    <form className={className} onSubmit={(e) => {
      e.preventDefault();
      const fd = new FormData(e.currentTarget);
      start(async () => {
        const r = await action(fd).catch(() => ({ ok: false, msg: "Δεν αποθηκεύτηκε. Δοκίμασε ξανά." }));
        setToast({ t: r.msg, k: Date.now() });
        if (r.ok) router.refresh();
      });
    }}>
      {children}
      <button className="btn ds-save" disabled={busy}>{busy ? <><span className="ds-spin" aria-hidden /> Αποθηκεύεται…</> : "Αποθήκευση"}</button>
      {toast && <p key={toast.k} className="toast-msg" role="status">{toast.t}</p>}
    </form>
  );
}
