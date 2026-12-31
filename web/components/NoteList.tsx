"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Icon from "@/components/Icon";
import { markRead } from "@/app/(app)/eidopoiiseis/actions";

export type Note = { id: string; subject: string; body: string; link: string; read: boolean; when: string };
const SWIPE = 72; // px to the left that marks a notification read

// Notifications: tap opens the page it is about (and marks it read); swipe left marks it read.
export default function NoteList({ notes }: { notes: Note[] }) {
  const router = useRouter();
  const [read, setRead] = useState<Set<string>>(() => new Set(notes.filter((n) => n.read).map((n) => n.id)));
  const [drag, setDrag] = useState<{ id: string; dx: number } | null>(null);
  const start = useRef<{ x: number; y: number; id: string; moved: boolean } | null>(null);

  const done = (id: string) => {
    if (read.has(id)) return;
    setRead((s) => new Set(s).add(id));
    // The bell count lives in the layout, which a client navigation keeps: refresh it once the read is saved.
    return markRead(id).then(() => router.refresh());
  };
  const open = (n: Note) => {
    const saved = done(n.id);
    if (!n.link.startsWith("/")) return;
    if (n.link !== location.pathname + location.search) window.dispatchEvent(new Event("tt-nav-start")); // NavLoader shows the loader
    router.push(n.link);
    if (saved) saved.then(() => router.refresh());
  };

  return (
    <ul className="notes">
      {notes.map((n) => {
        const isNew = !read.has(n.id), dx = drag?.id === n.id ? drag.dx : 0;
        return (
          <li key={n.id} className={"note-w" + (dx < -SWIPE ? " ready" : "")}>
            <span className="note-bg" aria-hidden="true"><Icon n="check" s={18} /> Διαβάστηκε</span>
            <div
              className={"note" + (isNew ? " new" : "") + (n.link ? " go" : "") + (dx ? " drag" : "")}
              style={dx ? { transform: `translateX(${dx}px)` } : undefined}
              role={n.link ? "link" : undefined}
              tabIndex={n.link ? 0 : undefined}
              onKeyDown={(e) => e.key === "Enter" && open(n)}
              onPointerDown={(e) => { start.current = { x: e.clientX, y: e.clientY, id: n.id, moved: false }; }}
              onPointerMove={(e) => {
                const s = start.current; if (!s || s.id !== n.id) return;
                const x = e.clientX - s.x, y = e.clientY - s.y;
                if (!s.moved && Math.abs(x) > 8 && Math.abs(x) > Math.abs(y)) { s.moved = true; e.currentTarget.setPointerCapture(e.pointerId); }
                if (s.moved && isNew) setDrag({ id: n.id, dx: Math.min(0, Math.max(-140, x)) });
              }}
              onPointerUp={() => {
                const s = start.current; start.current = null;
                if (s?.moved) { if (dx < -SWIPE) done(n.id); setDrag(null); return; }
                open(n);
              }}
              onPointerCancel={() => { start.current = null; setDrag(null); }}
            >
              <span className="n-ic"><Icon n="bell" s={18} /></span>
              <div className="n-b"><b>{n.subject}</b><p>{n.body}</p><small>{n.when}</small></div>
              {n.link && <Icon n="chevron" s={18} />}
            </div>
            {isNew && <button className="n-ok" aria-label={`Σήμανση ως διαβασμένη: ${n.subject}`} title="Διαβάστηκε" onClick={() => done(n.id)}><Icon n="check" s={16} /></button>}
          </li>
        );
      })}
    </ul>
  );
}
