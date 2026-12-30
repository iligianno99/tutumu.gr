"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { readSheet } from "read-excel-file/browser";
import Icon, { type IconName } from "@/components/Icon";
import DateInput from "@/components/DateInput";
import Loader from "@/components/Loader";
import { PLATFORMS, SOURCES, areaFromAddress, spreadDates } from "@/lib/leads";
import { fmtDate } from "@/lib/cars";
import { checkImport, importFile, type ImportRow } from "./actions";

type Field = keyof ImportRow | "link";
const FIELDS: [Field, string, IconName, RegExp][] = [
  ["name", "Επωνυμία *", "store", /όνομα|ονομα|επωνυμ|^name|τίτλος|title/i],
  ["phone", "Τηλέφωνο", "phone", /τηλ|phone|κινητ|mobile/i],
  ["email", "Email", "mail", /e-?mail/i],
  ["address", "Διεύθυνση", "map", /διεύθ|διευθ|address|οδός/i],
  ["area", "Περιοχή", "pin", /περιοχ|πόλη|πολη|area|city|δήμος/i],
  ["type", "Είδος", "wrench", /είδος|ειδος|κατηγορ|type|category/i],
  ["website", "Ιστοσελίδα", "globe", /ιστοσελ|website|^site|^web/i],
  ["contact_name", "Υπεύθυνος", "user", /υπεύθυν|υπευθυν|contact|ιδιοκτ/i],
  ["link", "Σύνδεσμος καταχώρισης", "link", /^url$|link|σύνδεσμ|τελικό url/i],
];
const NOTE_GUESS = /υπηρεσ|services|viber|σημει|notes|ωράρ|περιγραφ/i;
const SKIP = /κατάσταση|σφάλμα|status|error/i;

const str = (v: unknown) => (v instanceof Date ? v.toISOString().slice(0, 10) : v === null || v === undefined ? "" : String(v)).trim();
const firstPhone = (v: string) => v.split(/[,;/]| ή /).map((x) => x.trim()).filter(Boolean);
const nextWorkday = () => { const d = new Date(); d.setDate(d.getDate() + 1); while ([0, 6].includes(d.getDay())) d.setDate(d.getDate() + 1); return d.toLocaleDateString("en-CA"); };

/** CSV (comma, semicolon or tab) to rows; quotes supported. */
function parseCsv(text: string): string[][] {
  const sep = [";", "\t", ","].map((c) => [c, (text.split("\n")[0].match(new RegExp(c === "\t" ? "\t" : `\\${c}`, "g")) ?? []).length] as const).sort((a, b) => b[1] - a[1])[0][0];
  const rows: string[][] = []; let row: string[] = [], cell = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') q = false; else cell += c; }
    else if (c === '"') q = true;
    else if (c === sep) { row.push(cell); cell = ""; }
    else if (c === "\n") { row.push(cell.replace(/\r$/, "")); rows.push(row); row = []; cell = ""; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

// Upload an Excel/CSV, map its columns to lead fields, preview with duplicates, then import with source, platforms and
// first contacts spread over working days.
export default function FileImport() {
  const router = useRouter();
  const [fileName, setFileName] = useState("");
  const [head, setHead] = useState<string[]>([]);
  const [data, setData] = useState<string[][]>([]);
  const [map, setMap] = useState<Partial<Record<Field, number>>>({});
  const [notes, setNotes] = useState<number[]>([]);
  const [deriveArea, setDeriveArea] = useState(true);
  const [source, setSource] = useState("Κατάλογος online");
  const [plats, setPlats] = useState<string[]>([]);
  const [platOther, setPlatOther] = useState("");
  const [nextAction, setNextAction] = useState("Πρώτη επαφή");
  const [start, setStart] = useState(nextWorkday());
  const [perDay, setPerDay] = useState(15);
  const [dups, setDups] = useState<boolean[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function onFile(f: File | undefined) {
    if (!f) return;
    setErr(""); setDups(null); setFileName(f.name);
    try {
      const rows: string[][] = /\.xlsx$/i.test(f.name)
        ? (await readSheet(f)).map((r) => r.map(str))
        : parseCsv(await f.text()).map((r) => r.map(str));
      const clean = rows.filter((r) => r.some(Boolean));
      if (clean.length < 2) { setErr("Το αρχείο δεν έχει γραμμές με δεδομένα (η πρώτη γραμμή πρέπει να είναι οι τίτλοι)."); return; }
      const h = clean[0].map((x, i) => x || `Στήλη ${i + 1}`);
      setHead(h); setData(clean.slice(1, 5001));
      const m: Partial<Record<Field, number>> = {};
      for (const [k, , , re] of FIELDS) { const i = h.findIndex((x, j) => re.test(x) && !Object.values(m).includes(j)); if (i >= 0) m[k] = i; }
      // A scraper's "Τηλέφωνα" beats a "Viber" link for the phone.
      setMap(m);
      setNotes(h.map((x, i) => i).filter((i) => NOTE_GUESS.test(h[i]) && !Object.values(m).includes(i) && !SKIP.test(h[i])));
    } catch {
      setErr("Δεν διαβάστηκε το αρχείο. Ανέβασε .xlsx ή .csv.");
    }
  }

  const rows: ImportRow[] = useMemo(() => data.map((r) => {
    const g = (k: Field) => (map[k] === undefined ? "" : r[map[k]!] ?? "");
    const phones = firstPhone(g("phone"));
    const address = g("address");
    const extra = [
      ...notes.map((i) => (r[i] ? `${head[i]}: ${r[i]}` : "")),
      phones.length > 1 ? `Άλλα τηλέφωνα: ${phones.slice(1).join(", ")}` : "",
      g("link") ? `Καταχώριση: ${g("link")}` : "",
    ].filter(Boolean).join("\n");
    return {
      name: g("name"), phone: phones[0] ?? "", email: g("email").split(/[,;\s]+/)[0] ?? "", address,
      area: g("area") || (deriveArea ? areaFromAddress(address) : ""), type: g("type"), website: g("website"), contact_name: g("contact_name"), notes: extra,
    };
  }), [data, map, notes, deriveArea, head]);

  const valid = rows.filter((r) => r.name);
  const nameCol = map.name, phoneCol = map.phone;
  useEffect(() => {
    if (!data.length || nameCol === undefined) { setDups(null); return; }
    let live = true;
    checkImport(rows.map((r) => ({ n: r.name, p: r.phone ?? "" }))).then((d) => live && setDups(d));
    return () => { live = false; };
    // Re-check only when the rows or the name/phone columns change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, nameCol, phoneCol]);

  const dupN = dups ? rows.filter((r, i) => r.name && dups[i]).length : 0;
  const toAdd = valid.length - dupN;
  const lastDay = toAdd ? spreadDates(toAdd, start, perDay).at(-1)! : start;

  async function run() {
    setBusy(true); setErr("");
    const res = await importFile({ rows: valid.filter((r) => !dups?.[rows.indexOf(r)]), source, platforms: plats, platforms_other: platOther, next_action: nextAction, start, perDay });
    setBusy(false);
    if (!res.ok) { setErr(res.error ?? "Η εισαγωγή απέτυχε."); return; }
    router.push(`/diaxeirisi/leads?vw=lista&ok=${res.added}${res.skipped ? `_${res.skipped}` : ""}`);
  }

  return (
    <div className="fi">
      {busy ? <Loader /> : null}
      <label className="fi-drop">
        <input type="file" accept=".xlsx,.csv,text/csv" onChange={(e) => onFile(e.target.files?.[0])} />
        <Icon n="list" s={28} />
        <b>{fileName || "Διάλεξε αρχείο Excel (.xlsx) ή CSV"}</b>
        <span className="meta">Η πρώτη γραμμή πρέπει να έχει τους τίτλους των στηλών. Διαβάζεται το πρώτο φύλλο, έως 5.000 γραμμές.</span>
      </label>
      {err ? <p className="err" role="alert">{err}</p> : null}

      {head.length ? (
        <>
          <h3 className="ld-h3"><Icon n="link" s={17} /> Ποια στήλη είναι τι</h3>
          <div className="fi-map">
            {FIELDS.map(([k, l, ic]) => (
              <label key={k} className="fi-f"><span className="ld-lbl"><Icon n={ic} s={15} /> {l}</span>
                <select value={map[k] ?? ""} onChange={(e) => setMap((m) => ({ ...m, [k]: e.target.value === "" ? undefined : Number(e.target.value) }))}>
                  <option value="">—</option>{head.map((h, i) => <option key={i} value={i}>{h}</option>)}
                </select>
              </label>
            ))}
          </div>
          {map.area === undefined ? <label className="check"><input type="checkbox" checked={deriveArea} onChange={(e) => setDeriveArea(e.target.checked)} /> <span>Βρες την περιοχή από τη διεύθυνση</span></label> : null}
          <fieldset className="ld-fs"><legend className="ld-lbl"><Icon n="note" s={15} /> Στήλες που μπαίνουν στις σημειώσεις</legend>
            <div className="chips ld-kinds ld-plat">
              {head.map((h, i) => Object.values(map).includes(i) ? null : (
                <label key={i} className="chip"><input type="checkbox" checked={notes.includes(i)} onChange={(e) => setNotes((n) => (e.target.checked ? [...n, i] : n.filter((x) => x !== i)))} /><Icon n="check" s={14} /> {h}</label>
              ))}
            </div>
          </fieldset>

          <h3 className="ld-h3"><Icon n="tag" s={17} /> Για όλα τα leads</h3>
          <div className="two">
            <div><label className="ld-lbl" htmlFor="fi-src"><Icon n="globe" s={15} /> Πηγή</label>
              <select id="fi-src" value={source} onChange={(e) => setSource(e.target.value)}>{SOURCES.map((s) => <option key={s}>{s}</option>)}</select></div>
            <div><label className="ld-lbl" htmlFor="fi-na"><Icon n="flag" s={15} /> Επόμενη ενέργεια</label>
              <input id="fi-na" value={nextAction} onChange={(e) => setNextAction(e.target.value)} maxLength={200} /></div>
          </div>
          <fieldset className="ld-fs ld-plat"><legend className="ld-lbl"><Icon n="store" s={15} /> Είναι σε ανταγωνιστική πλατφόρμα;</legend>
            <div className="chips ld-kinds">
              {PLATFORMS.map(([k, t]) => <label key={k} className="chip"><input type="checkbox" checked={plats.includes(k)} onChange={(e) => setPlats((p) => (e.target.checked ? [...p, k] : p.filter((x) => x !== k)))} /><Icon n="check" s={14} /> {t}</label>)}
            </div>
            {plats.includes("other") ? <input aria-label="Ποια άλλη πλατφόρμα" placeholder="Άλλη: ποια;" value={platOther} onChange={(e) => setPlatOther(e.target.value)} maxLength={160} style={{ marginTop: 6 }} /> : null}
          </fieldset>
          <div className="two">
            <div><label className="ld-lbl" htmlFor="fi-start"><Icon n="cal" s={15} /> Πρώτες επαφές από</label>
              <DateInput id="fi-start" name="start" value={start} onChange={(v: string) => v && setStart(v)} /></div>
            <div><label className="ld-lbl" htmlFor="fi-pd"><Icon n="clock" s={15} /> Πόσες τη μέρα</label>
              <input id="fi-pd" type="number" inputMode="numeric" min={1} max={200} value={perDay} onChange={(e) => setPerDay(Math.max(1, Math.min(200, Number(e.target.value) || 1)))} /></div>
          </div>
          <p className="meta">Μόνο εργάσιμες. Έτσι οι «Ενέργειες» έχουν κάθε μέρα όσα προλαβαίνεις, όχι όλα μαζί.</p>

          <h3 className="ld-h3"><Icon n="eye" s={17} /> Προεπισκόπηση</h3>
          <ul className="fi-sum">
            <li><b>{toAdd}</b> νέα leads</li>
            <li><b>{dups ? dupN : "…"}</b> υπάρχουν ήδη (παραλείπονται)</li>
            {rows.length - valid.length ? <li><b>{rows.length - valid.length}</b> χωρίς όνομα (παραλείπονται)</li> : null}
            {toAdd ? <li>Πρώτες επαφές <b>{fmtDate(start)}</b> έως <b>{fmtDate(lastDay)}</b></li> : null}
          </ul>
          <div className="adm-coh-w">
            <table className="ld-tbl fi-tbl">
              <thead><tr><th>Επωνυμία</th><th>Τηλέφωνο</th><th>Περιοχή</th><th>Είδος</th><th>Email</th><th></th></tr></thead>
              <tbody>{rows.slice(0, 8).map((r, i) => (
                <tr key={i} className={!r.name || dups?.[i] ? "fi-skip" : ""}>
                  <td>{r.name || "—"}</td><td>{r.phone || "—"}</td><td>{r.area || "—"}</td><td>{r.type || "—"}</td><td>{r.email || "—"}</td>
                  <td>{!r.name ? "χωρίς όνομα" : dups?.[i] ? "υπάρχει" : ""}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
          {map.name === undefined ? <p className="err">Διάλεξε ποια στήλη είναι η επωνυμία.</p> : null}
          <button type="button" className="btn full" disabled={busy || !toAdd || !dups || map.name === undefined} onClick={run} style={{ marginTop: 12 }}>
            <Icon n="plus" s={18} /> Εισαγωγή {toAdd} leads
          </button>
        </>
      ) : null}
    </div>
  );
}
