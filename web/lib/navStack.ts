// In-app navigation history for «Πίσω» links (owner 01/01/2027: back must return where the user came from).
// One entry per page (pathname); query changes on the same page (filters, ?ok=1) replace the entry, so back skips them.
export type NavEntry = { p: string; u: string };
const KEY = "tt_nav";
export function readNav(): NavEntry[] {
  try { const v = JSON.parse(sessionStorage.getItem(KEY) || "[]"); return Array.isArray(v) ? v : []; } catch { return []; }
}
export function recordNav(p: string, u: string, afterSubmit = false) {
  const s = readNav();
  const top = s[s.length - 1];
  if (top && top.p === p) top.u = u;
  else if (s.length > 1 && s[s.length - 2].p === p) { s.pop(); s[s.length - 1].u = u; }
  else if (afterSubmit && top) { top.p = p; top.u = u; } // a form page is replaced by the page its action led to
  else s.push({ p, u });
  try { sessionStorage.setItem(KEY, JSON.stringify(s.slice(-30))); } catch {}
}
