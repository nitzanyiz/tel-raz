// Sweeps the home hero across viewport widths in real headless Chrome and fails
// if any two decorative objects (cloud, printer, ...) overlap, or an object
// overlaps the hero text. Uses the layout JS exactly as visitors get it.
// Usage: node scripts/hero-overlap-check.mjs [--min 320] [--max 2000] [--step 10] [--heights 700,900] [--pad 0]
import { spawn, execFileSync } from "node:child_process";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const WebSocket = require("ws");

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const arg = (k, d) => { const i = process.argv.indexOf("--" + k); return i > 0 ? process.argv[i + 1] : d; };
const MIN = +arg("min", 320), MAX = +arg("max", 2000), STEP = +arg("step", 10);
const HEIGHTS = arg("heights", "700,900").split(",").map(Number);
const PAD = +arg("pad", 0);   // required clearance in px between objects
const CHROME = process.env.CHROME || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const OUT = path.join(root, ".tmp-builds", "hero-check");

execFileSync("npx", ["eleventy", "--quiet", `--output=${OUT}`], { cwd: root, stdio: "inherit" });

const types = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".png": "image/png", ".webp": "image/webp", ".jpg": "image/jpeg" };
const server = http.createServer((req, res) => {
  let p = path.join(OUT, decodeURIComponent(req.url.split("?")[0]));
  if (p.endsWith("/")) p += "index.html";
  fs.readFile(p, (e, d) => e ? (res.writeHead(404), res.end()) : (res.writeHead(200, { "content-type": types[path.extname(p)] || "application/octet-stream" }), res.end(d)));
});
await new Promise((r) => server.listen(0, r));
const base = `http://localhost:${server.address().port}`;

const chrome = spawn(CHROME, ["--headless=new", "--disable-gpu", "--remote-debugging-port=0", "--user-data-dir=" + fs.mkdtempSync("/tmp/hero-check-"), "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
const wsUrl = await new Promise((resolve, reject) => {
  let buf = "";
  chrome.stderr.on("data", (d) => { buf += d; const m = buf.match(/ws:\/\/\S+/); if (m) resolve(m[0]); });
  setTimeout(() => reject(new Error("Chrome did not start")), 15000);
});
const targets = await (await fetch(wsUrl.replace(/^ws/, "http").replace(/\/devtools\/browser.*/, "/json/list"))).json();
const ws = new WebSocket(targets.find((t) => t.type === "page").webSocketDebuggerUrl);
await new Promise((r) => ws.once("open", r));
let id = 0; const pending = new Map();
ws.on("message", (m) => { const j = JSON.parse(m); if (j.id && pending.has(j.id)) { pending.get(j.id)(j); pending.delete(j.id); } });
// every call has a deadline, so a hang is reported as a failure instead of blocking the run
const send = (method, params = {}) => new Promise((resolve, reject) => {
  const i = ++id, timer = setTimeout(() => { pending.delete(i); reject(new Error(method + " timed out")); }, 15000);
  pending.set(i, (j) => { clearTimeout(timer); resolve(j); });
  ws.send(JSON.stringify({ id: i, method, params }));
});
const evaluate = async (expression) => (await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true })).result.result.value;

const MEASURE = `(async () => {
  const hero = document.querySelector(".hero[data-scene]");
  for (let i = 0; i < 50 && !hero.querySelector(".hero-scene.is-ready"); i++) await new Promise((r) => setTimeout(r, 100));
  await new Promise((r) => setTimeout(r, 400));
  const box = (r) => ({ l: r.left, r: r.right, t: r.top, b: r.bottom });
  const objs = [...hero.querySelectorAll(".obj")].map((el) => ({ name: [...el.classList].find((c) => c !== "obj" && c !== "ripples" && c !== "hot"), ...box(el.getBoundingClientRect()) }));
  const range = document.createRange();
  const text = [...hero.querySelectorAll(".hero-text h1, .hero-text p, .hero-text .btn")].map((el) => {
    if (!el.matches(".btn")) range.selectNodeContents(el);
    return { name: "text:" + el.tagName.toLowerCase(), ...box((el.matches(".btn") ? el : range).getBoundingClientRect()) };
  });
  return { objs, text, ready: !!hero.querySelector(".hero-scene.is-ready") };
})()`;

const hit = (a, b) => Math.min(a.r, b.r) - Math.max(a.l, b.l) > -PAD && Math.min(a.b, b.b) - Math.max(a.t, b.t) > -PAD;
const failures = [];
await send("Page.enable");
for (const h of HEIGHTS) for (let w = MIN; w <= MAX; w += STEP) {
  const before = failures.length;
  let m;
  try {
    await send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: false });
    await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "no-preference" }] });
    await send("Page.navigate", { url: base + "/" });
    await new Promise((r) => setTimeout(r, 300));
    m = await evaluate(MEASURE);
  } catch (e) { failures.push({ w, h, what: e.message }); console.log(`${w}x${h} FAIL ${e.message}`); continue; }
  if (!m?.ready) { failures.push({ w, h, what: "scene never became ready" }); console.log(`${w}x${h} FAIL not ready`); continue; }
  for (let i = 0; i < m.objs.length; i++) {
    for (let j = i + 1; j < m.objs.length; j++) if (hit(m.objs[i], m.objs[j])) failures.push({ w, h, what: `${m.objs[i].name} overlaps ${m.objs[j].name}` });
    for (const t of m.text) if (hit(m.objs[i], t)) failures.push({ w, h, what: `${m.objs[i].name} overlaps ${t.name}` });
  }
  console.log(`${w}x${h} ${failures.length > before ? "FAIL" : "ok"}`);
}

ws.close(); chrome.kill(); server.close();
if (!failures.length) { console.log(`OK: no overlaps, widths ${MIN}-${MAX} step ${STEP}, heights ${HEIGHTS.join(",")}`); process.exit(0); }
const byWhat = {};
for (const f of failures) (byWhat[f.what] ||= []).push(`${f.w}x${f.h}`);
console.log(`FAIL: ${failures.length} overlaps`);
for (const [what, list] of Object.entries(byWhat)) console.log(`  ${what}: ${list.join(" ")}`);
process.exit(1);
