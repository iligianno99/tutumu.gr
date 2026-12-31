// iCalendar (RFC 5545) text for the business feed and the driver's single booking.
export type IcsEvent = { uid: string; start: string; end: string; summary: string; description?: string; location?: string; status?: "CONFIRMED" | "TENTATIVE"; created?: string; url?: string };

const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
const utc = (ts: string | Date) => new Date(ts).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

// Lines longer than 75 octets are folded (continuation lines start with a space), never splitting a UTF-8 character.
function fold(line: string) {
  const enc = new TextEncoder();
  if (enc.encode(line).length <= 75) return line;
  const out: string[] = [];
  let cur = "", size = 0, max = 75;
  for (const ch of line) {
    const n = enc.encode(ch).length;
    if (size + n > max) { out.push(cur); cur = " "; size = 1; max = 75; }
    cur += ch; size += n;
  }
  out.push(cur);
  return out.join("\r\n");
}

export function icsCalendar(name: string, events: IcsEvent[], opts: { feed?: boolean } = {}) {
  const now = utc(new Date());
  const L: string[] = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Tutumu//tutumu.gr//EL", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", `X-WR-CALNAME:${esc(name)}`, "X-WR-TIMEZONE:Europe/Athens"];
  if (opts.feed) L.push("REFRESH-INTERVAL;VALUE=DURATION:PT1H", "X-PUBLISHED-TTL:PT1H");
  for (const e of events) {
    L.push("BEGIN:VEVENT", `UID:${e.uid}@tutumu.gr`, `DTSTAMP:${now}`, `DTSTART:${utc(e.start)}`, `DTEND:${utc(e.end)}`, `SUMMARY:${esc(e.summary)}`);
    if (e.description) L.push(`DESCRIPTION:${esc(e.description)}`);
    if (e.location) L.push(`LOCATION:${esc(e.location)}`);
    if (e.url) L.push(`URL:${e.url}`);
    if (e.created) L.push(`CREATED:${utc(e.created)}`);
    L.push(`STATUS:${e.status ?? "CONFIRMED"}`, "END:VEVENT");
  }
  L.push("END:VCALENDAR");
  return L.map(fold).join("\r\n") + "\r\n";
}

export const icsHeaders = (file: string, inline = false) => ({
  "Content-Type": "text/calendar; charset=utf-8",
  "Content-Disposition": `${inline ? "inline" : "attachment"}; filename="${file}"`,
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex",
});

/** «Πρόσθεσε στο ημερολόγιο» for one event: Google Calendar's add-event page (owner 31/12/2026). */
export function googleCalendarUrl(e: { start: string; end: string; summary: string; description?: string; location?: string }) {
  const z = (t: string) => new Date(t).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const q = new URLSearchParams({ action: "TEMPLATE", text: e.summary, dates: `${z(e.start)}/${z(e.end)}` });
  if (e.description) q.set("details", e.description);
  if (e.location) q.set("location", e.location);
  return `https://calendar.google.com/calendar/render?${q}`;
}
