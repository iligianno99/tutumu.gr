"use client";
import { useRef, type ReactNode } from "react";
import Icon from "@/components/Icon";

// The submit button of a destructive form, behind a confirmation that says exactly what happens:
// the title names the action, the text names what is lost, the buttons say what they do (never «Ναι/Όχι», never «Είσαι σίγουρος;»).
export default function ConfirmSubmit({ title, children, confirm, cancel = "Άκυρο", className, label, ariaLabel }: {
  title: string; children: ReactNode; confirm: string; cancel?: string; className?: string; label: ReactNode; ariaLabel?: string;
}) {
  const btn = useRef<HTMLButtonElement>(null);
  const dlg = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button type="button" ref={btn} className={className} aria-label={ariaLabel} onClick={() => dlg.current?.showModal()}>{label}</button>
      <dialog ref={dlg} className="cf-dlg" aria-labelledby="cf-t" onClick={(e) => { if (e.target === dlg.current) dlg.current?.close(); }}>
        <div className="cf-in">
          <div className="cf-h"><h3 id="cf-t">{title}</h3><button type="button" className="cf-x" aria-label="Κλείσιμο" onClick={() => dlg.current?.close()}><Icon n="x" s={18} /></button></div>
          <div className="cf-b">{children}</div>
          <div className="cf-btns">
            <button type="button" className="btn ghost" onClick={() => dlg.current?.close()}>{cancel}</button>
            <button type="button" className="btn cf-go" onClick={() => { dlg.current?.close(); btn.current?.closest("form")?.requestSubmit(); }}><Icon n="trash" s={17} /> {confirm}</button>
          </div>
        </div>
      </dialog>
    </>
  );
}
