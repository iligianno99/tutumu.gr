// Illustrations for the e-pass guide (our own drawings, no third-party photos or logos).
// node scripts/epass-figs.cjs  ->  public/chrisima/e-pass/*.jpg (1200x720)
const { chromium } = require("playwright");
const path = require("path");
const fs = require("fs");
const base = `*{box-sizing:border-box;margin:0}body{width:1200px;height:720px;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;
background:linear-gradient(160deg,#f4f3ff,#e9e7ff);color:#170a96;position:relative;overflow:hidden}
.cap{position:absolute;left:48px;top:36px;font-size:34px;font-weight:900;letter-spacing:-.5px}
.sub{position:absolute;left:48px;top:84px;font-size:22px;color:#4b4690}
.note{position:absolute;right:36px;bottom:24px;font-size:16px;color:#6b67a8}`;
const figs = {
  topothetisi: `<div class="cap">Πού κολλάς το e-pass</div><div class="sub">Εσωτερικά στο παρμπρίζ, πίσω από τον καθρέφτη</div>
  <svg width="1200" height="720" style="position:absolute;left:0;top:0">
    <path d="M160 640 Q180 250 300 200 L900 200 Q1020 250 1040 640 Z" fill="#cfe3f7" stroke="#170a96" stroke-width="10"/>
    <path d="M300 200 L900 200 L890 228 L310 228 Z" fill="#20304a" opacity=".85"/>
    <g fill="#20304a">${Array.from({length:22},(_,i)=>`<circle cx="${340+i*24}" cy="240" r="6"/>`).join("")}</g>
    <rect x="585" y="228" width="30" height="76" fill="#555"/>
    <rect x="490" y="300" width="220" height="70" rx="22" fill="#2b2b38"/><rect x="505" y="312" width="190" height="46" rx="14" fill="#9fb3c8"/>
    <rect x="628" y="256" width="92" height="40" rx="8" fill="#ffcc0d" stroke="#170a96" stroke-width="5"/>
    <text x="674" y="283" font-size="20" font-weight="900" text-anchor="middle" fill="#170a96">e-pass</text>
    <path d="M860 430 Q800 340 728 285" fill="none" stroke="#16a34a" stroke-width="6" marker-end="url(#a)"/>
    <defs><marker id="a" markerWidth="10" markerHeight="10" refX="6" refY="5" orient="auto"><path d="M0 0 L10 5 L0 10 Z" fill="#16a34a"/></marker></defs>
    <rect x="800" y="430" width="340" height="96" rx="16" fill="#fff" stroke="#16a34a" stroke-width="4"/>
    <text x="820" y="470" font-size="24" font-weight="800" fill="#16a34a">✓ Δίπλα στη βάση του</text>
    <text x="820" y="505" font-size="21" fill="#333">καθρέφτη, σε καθαρό τζάμι</text>
    <rect x="60" y="430" width="330" height="128" rx="16" fill="#fff" stroke="#dc2626" stroke-width="4"/>
    <text x="80" y="470" font-size="24" font-weight="800" fill="#dc2626">✗ Όχι πάνω σε</text>
    <text x="80" y="505" font-size="21" fill="#333">μαύρες κουκκίδες, αθερμικό</text>
    <text x="80" y="535" font-size="21" fill="#333">φιλμ, ντουλαπάκι ή στο χέρι</text>
  </svg><div class="note">Σχηματική απεικόνιση · tutumu.gr</div>`,
  efarmogi: `<div class="cap">Τι κάνεις από το κινητό</div><div class="sub">Με την εφαρμογή my e-PASS (iOS και Android) ή στο epass.naodos.gr</div>
  <div style="position:absolute;left:90px;top:150px;width:300px;height:540px;border-radius:44px;background:#1d1b2e;padding:16px">
   <div style="background:#fff;border-radius:30px;height:100%;padding:26px 20px;font-size:18px;color:#222">
    <div style="font-size:15px;color:#777">Υπόλοιπο</div><div style="font-size:42px;font-weight:900;color:#170a96">18,40 €</div>
    <div style="margin:14px 0;background:#ffcc0d;color:#170a96;font-weight:800;text-align:center;padding:12px;border-radius:14px">+ Επαναφόρτιση</div>
    <div style="font-size:15px;color:#777;margin-bottom:6px">Τελευταίες διελεύσεις</div>
    ${["Δευ 08:12 · 2,60 €","Δευ 18:40 · 2,60 €","Τρι 08:05 · 2,60 €","Τρι 19:02 · 2,60 €"].map(t=>`<div style="padding:9px 0;border-bottom:1px solid #eee">${t}</div>`).join("")}
    <div style="font-size:13px;color:#999;margin-top:12px">Ενδεικτική οθόνη, όχι η πραγματική εφαρμογή</div>
   </div></div>
  <div style="position:absolute;left:450px;top:160px;display:grid;grid-template-columns:1fr 1fr;gap:18px;width:700px">
   ${[["💳","Υπόλοιπο και επαναφόρτιση","με κάρτα, όποτε θες"],["🔁","Αυτόματη επαναφόρτιση","όταν πέσει κάτω από ένα όριο"],["🧾","Ιστορικό διελεύσεων","και λήψη σε PDF ή Excel (2 χρόνια)"],["🔔","Ειδοποιήσεις","για διελεύσεις και πληρωμές"],["📄","Μηνιαίο e-Invoice","στο email σου"],["🚗","Πολλά αυτοκίνητα","περισσότεροι λογαριασμοί με ένα ΑΦΜ"]].map(([i,t,s])=>`<div style="background:#fff;border-radius:18px;padding:20px 22px;box-shadow:0 4px 14px rgba(23,10,150,.08)"><div style="font-size:30px">${i}</div><div style="font-size:22px;font-weight:800;margin-top:6px">${t}</div><div style="font-size:18px;color:#555;margin-top:4px">${s}</div></div>`).join("")}
  </div><div class="note">Σχηματική απεικόνιση · tutumu.gr</div>`,
  lorides: `<div class="cap">Ταμείο ή λωρίδα e-pass</div><div class="sub">Ίδια τιμή διοδίου, διαφορά στον χρόνο</div>
  <svg width="1200" height="720" style="position:absolute;left:0;top:0">
    <rect x="0" y="180" width="1200" height="480" fill="#4b5563"/>
    <line x1="0" y1="420" x2="1200" y2="420" stroke="#fff" stroke-width="6" stroke-dasharray="40 30"/>
    <rect x="820" y="160" width="60" height="520" fill="#e5e7eb" stroke="#170a96" stroke-width="4"/>
    ${[0,1,2,3].map(i=>`<rect x="${700-i*150}" y="250" width="120" height="70" rx="16" fill="${["#ef4444","#3b82f6","#f59e0b","#10b981"][i]}"/>`).join("")}
    <rect x="600" y="490" width="120" height="70" rx="16" fill="#8b5cf6"/><rect x="690" y="505" width="26" height="18" rx="4" fill="#ffcc0d"/>
    <path d="M740 525 L1120 525" stroke="#ffcc0d" stroke-width="8" stroke-dasharray="18 14" marker-end="url(#b)"/>
    <defs><marker id="b" markerWidth="10" markerHeight="10" refX="6" refY="5" orient="auto"><path d="M0 0 L10 5 L0 10 Z" fill="#ffcc0d"/></marker></defs>
    <rect x="900" y="230" width="270" height="110" rx="16" fill="#fff"/><text x="920" y="275" font-size="26" font-weight="900" fill="#dc2626">Ταμείο</text><text x="920" y="312" font-size="21" fill="#333">ουρά στις ώρες αιχμής</text>
    <rect x="890" y="560" width="290" height="90" rx="16" fill="#fff"/><text x="908" y="600" font-size="26" font-weight="900" fill="#16a34a">Λωρίδα e-pass</text><text x="908" y="632" font-size="20" fill="#333">περνάς αργά, χωρίς στάση</text>
  </svg><div class="note">Σχηματική απεικόνιση · tutumu.gr</div>`,
};
(async () => {
  const dir = path.join(__dirname, "../public/chrisima/e-pass");
  fs.mkdirSync(dir, { recursive: true });
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1200, height: 720 } });
  for (const [k, body] of Object.entries(figs)) {
    await p.setContent(`<!doctype html><html><head><meta charset="utf-8"><style>${base}</style></head><body>${body}</body></html>`);
    await p.screenshot({ path: path.join(dir, `${k}.jpg`), type: "jpeg", quality: 86 });
  }
  await b.close();
})();
