// Story image (1080x1920 JPEG in public/chrisima/social/<name>.jpg) for Facebook/Instagram stories, same style as the
// guide covers. The lower third stays free for the link sticker. Needs Playwright.
// node scripts/story-image.cjs <name> "<title>" "<pill>" "<subtitle>" ["<link sticker hint>"]
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");
const [name, title, pill, sub, cta = "👆 Πάτα για τη σύγκριση"] = process.argv.slice(2);
if (!name || !title) { console.error('usage: node scripts/story-image.cjs <name> "<title>" "<pill>" "<subtitle>"'); process.exit(1); }
const logo = fs.readFileSync(path.join(__dirname, "../public/logo-mark.png")).toString("base64");
const esc = (s = "") => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const html = `<!doctype html><html><head><meta charset="utf-8"><style>
*{box-sizing:border-box;margin:0}body{width:1080px;height:1920px;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#fff;
background:radial-gradient(circle at 80% 18%,#3b2bd6 0%,#170a96 40%,#0c0a1f 85%);padding:150px 90px 0;position:relative;overflow:hidden}
.top{display:flex;align-items:center;gap:18px;font-weight:800;font-size:52px}.top img{width:116px;height:59px}
.pill{display:inline-block;background:#ffcc0d;color:#170a96;font-weight:800;font-size:42px;padding:14px 34px;border-radius:99px;margin:230px 0 40px}
h1{font-size:${title.length > 22 ? 104 : 124}px;line-height:1.02;font-weight:900;letter-spacing:-3px}
p{font-size:52px;margin-top:36px;opacity:.9;line-height:1.2}
.link{position:absolute;left:90px;right:90px;bottom:330px;border:4px dashed rgba(255,204,13,.55);border-radius:36px;height:190px;display:flex;align-items:center;justify-content:center;font-size:40px;font-weight:700;color:#ffcc0d}
.url{position:absolute;left:0;right:0;bottom:200px;text-align:center;font-size:40px;font-weight:700;opacity:.85}
.ring{position:absolute;right:-220px;top:-160px;width:760px;height:760px;border-radius:50%;border:90px solid rgba(255,204,13,.12)}
</style></head><body><div class="ring"></div><div class="top"><img src="data:image/png;base64,${logo}">tutumu</div>
${pill ? `<span class="pill">${esc(pill)}</span>` : ""}<h1>${esc(title)}</h1>${sub ? `<p>${esc(sub)}</p>` : ""}
<div class="link">${esc(cta)}</div><div class="url">tutumu.gr/chrisima</div></body></html>`;
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  await p.setContent(html);
  fs.mkdirSync(path.join(__dirname, "../public/chrisima/social"), { recursive: true });
  const out = path.join(__dirname, `../public/chrisima/social/${name}.jpg`);
  await p.screenshot({ path: out, type: "jpeg", quality: 86 });
  await b.close();
  console.log(out);
})();
