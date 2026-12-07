// Copies the clickable prototype (repo root index.html + assets) into public/prototype,
// so the deployed app serves it at /prototype. Runs before dev and build.
import { cpSync, existsSync, mkdirSync } from "node:fs";
const out = new URL("../public/prototype/", import.meta.url);
const root = new URL("../../", import.meta.url);
if (existsSync(new URL("index.html", root))) {
  mkdirSync(out, { recursive: true });
  cpSync(new URL("index.html", root), new URL("index.html", out));
  cpSync(new URL("assets/", root), new URL("assets/", out), { recursive: true });
}
