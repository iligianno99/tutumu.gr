// Cover / share image for a guide (1200x630 JPEG in public/chrisima/<slug>.jpg), in the social media style:
// indigo radial gradient, logo top-left, yellow pill, bold title. Needs Playwright (preinstalled in Claude cloud sessions).
// node scripts/guide-cover.cjs <slug> "<title>" "<pill>" "<subtitle>"
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");
const [slug, title, pill, sub] = process.argv.slice(2);
if (!slug || !title) { console.error('usage: node scripts/guide-cover.cjs <slug> "<title>" "<pill>" "<subtitle>"'); process.exit(1); }
const logo = fs.readFileSync(path.join(__dirname, "../public/logo-mark.png")).toString("base64");
const esc = (s = "") => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const html = `<!doctype html><html><head><meta charset="utf-8"><style>
*{box-sizing:border-box;margin:0}body{width:1200px;height:630px;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#fff;
background:radial-gradient(circle at 78% 20%,#3b2bd6 0%,#170a96 38%,#0c0a1f 80%);padding:56px 72px;display:flex;flex-direction:column;overflow:hidden;position:relative}
.top{display:flex;align-items:center;gap:14px;font-weight:800;font-size:38px;letter-spacing:-.5px}.top img{width:84px;height:43px}
.mid{margin-top:auto;margin-bottom:auto}
.pill{display:inline-block;background:#ffcc0d;color:#170a96;font-weight:800;font-size:30px;padding:10px 26px;border-radius:99px;margin-bottom:26px}
h1{font-size:${title.length > 28 ? 70 : 84}px;line-height:1.02;font-weight:900;letter-spacing:-2px;max-width:960px}
p{font-size:32px;margin-top:20px;opacity:.88;max-width:900px;line-height:1.25}
.url{position:absolute;right:72px;bottom:52px;font-size:26px;font-weight:700;opacity:.8}
.ring{position:absolute;right:-120px;top:-120px;width:520px;height:520px;border-radius:50%;border:60px solid rgba(255,204,13,.12)}
</style></head><body><div class="ring"></div><div class="top"><img src="data:image/png;base64,${logo}">tutumu</div>
<div class="mid">${pill ? `<span class="pill">${esc(pill)}</span>` : ""}<h1>${esc(title)}</h1>${sub ? `<p>${esc(sub)}</p>` : ""}</div><div class="url">tutumu.gr/chrisima</div></body></html>`;
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1200, height: 630 } });
  await p.setContent(html);
  const out = path.join(__dirname, `../public/chrisima/${slug}.jpg`);
  await p.screenshot({ path: out, type: "jpeg", quality: 88 });
  await b.close();
  console.log(out);
})();
