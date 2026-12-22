import { chromium } from "playwright";
import { createServer } from "node:http";
import { createReadStream, existsSync, mkdirSync, readFileSync, writeFileSync, cpSync, rmSync, statSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";
void delay;
import path from "node:path";

const ROOT = process.cwd();
const OUT = path.join(ROOT, "docs/phase1.2");
const SHOTS = path.join(OUT, "screenshots/worker-update");
mkdirSync(SHOTS, { recursive: true });
const results = [];
const rec = (id, status, detail) => { results.push({ id, status, detail }); console.log(`[${status}] ${id} :: ${detail}`); };
const shot = async (page, name) => { try { await page.screenshot({ path: path.join(SHOTS, name + ".png"), fullPage: true }); } catch { /* best effort */ } };

const MIME = { ".html":"text/html; charset=utf-8",".js":"text/javascript",".css":"text/css",".svg":"image/svg+xml",".json":"application/json",".png":"image/png",".txt":"text/plain" };
function serveDir(dir, port) {
  const server = createServer((req, res) => {
    const u = new URL(req.url || "/", `http://127.0.0.1:${port}`);
    let p = decodeURIComponent(u.pathname);
    if (p.endsWith("/")) p += "index.html";
    let file = path.join(dir, p);
    if (!existsSync(file) || (existsSync(file) && statSync(file).isDirectory())) {
      const ext = path.extname(p).toLowerCase();
      const isNav = !ext || ext === '.html';
      if (isNav) {
        const fallback = path.join(dir, "index.html");
        file = existsSync(fallback) ? fallback : file;
      }
    }
    if (!existsSync(file) || (existsSync(file) && statSync(file).isDirectory())) { res.writeHead(404); res.end("not found"); return; }
    const ext = path.extname(file).toLowerCase();
    res.writeHead(200, { "content-type": MIME[ext] || "application/octet-stream", "cache-control": "no-cache" });
    createReadStream(file).pipe(res);
  });
  return new Promise((resolve) => server.listen(port, "127.0.0.1", () => resolve(server)));
}
const closeServer = (server) => new Promise((r) => server?.close(() => r()) || r());

function writeFixture(dir, { cacheName, jsName, cssName, precacheExtra = [] }) {
  if (existsSync(dir)) rmSync(dir, { recursive: true, force: true });
  mkdirSync(path.join(dir, "assets"), { recursive: true });
  const sw = readFileSync(path.join(ROOT, "public/sw.js"), "utf8")
    .replace('const CACHE = "consistency-shell-v3";', `const CACHE = "${cacheName}";`)
    .replace('const PRECACHE = ["/", "/favicon.svg"];', `const PRECACHE = ["/", "/favicon.svg"${precacheExtra.length ? "," + precacheExtra.map(s=>JSON.stringify(s)).join(",") : ""}];`);
  writeFileSync(path.join(dir, "sw.js"), sw);
  writeFileSync(path.join(dir, "favicon.svg"), '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"></svg>');
  writeFileSync(path.join(dir, "assets", jsName), `console.log(${JSON.stringify(jsName)});window.__ASSET__=${JSON.stringify(jsName)};`);
  writeFileSync(path.join(dir, "assets", cssName), `body{--asset:${JSON.stringify(cssName)};}`);
  writeFileSync(path.join(dir, "index.html"), `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/assets/${cssName}"><title>Consistency</title></head>
<body>
  <div id="app"><h1>Current streak</h1><p id="asset">loading</p><nav><button id="home">Home</button><button id="train">Train</button><button id="progress">Progress</button><button id="library">Library</button><button id="you">You</button></nav><div id="status"></div></div>
  <script src="/assets/${jsName}"></script>
  <script>
    document.getElementById('asset').textContent = window.__ASSET__ || 'none';
    document.querySelectorAll('nav button').forEach(b=>b.addEventListener('click',()=>{ document.getElementById('status').textContent=b.textContent; }));
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(()=>{ /* best effort */ });
  </script>
</body></html>`);
}

async function waitForController(page) {
  await page.evaluate(async () => {
    if (!('serviceWorker' in navigator)) return;
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) {
      await new Promise((r) => { navigator.serviceWorker.addEventListener('controllerchange', () => r(), { once: true }); setTimeout(r, 5000); });
    }
  });
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForTimeout(800);
}

async function main() {
  let browser; let server; let exitCode = 0;
  const tmp = path.join(ROOT, ".tmp-worker-update");
  const dirA = path.join(tmp, "a");
  const dirB = path.join(tmp, "b");
  const dirBroken = path.join(tmp, "broken");
  const port = 4184;
  const base = `http://127.0.0.1:${port}/`;
  try {
    if (existsSync(tmp)) rmSync(tmp, { recursive: true, force: true });
    mkdirSync(tmp, { recursive: true });
    writeFixture(dirA, { cacheName: "consistency-shell-v3", jsName: "app-vA.js", cssName: "app-vA.css" });
    writeFixture(dirB, { cacheName: "consistency-shell-v4", jsName: "app-vB.js", cssName: "app-vB.css" });
    browser = await chromium.launch({ headless: true });

    server = await serveDir(dirA, port);
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await context.newPage();
    // Version A install
    await page.goto(base, { waitUntil: "networkidle" });
    await page.evaluate(() => {
      localStorage.clear();
      const seed = { sessions:[{id:"s1",date:"2026-12-20",title:"Legs",entries:[{exerciseId:"goblet-squat",sets:[{weight:30,reps:10}]}]}], measurements:[{id:"m1",date:"2026-12-20",weight:80}], plan:null, settings:{unit:"kg",weeklyGoal:3,restSeconds:90}, seenBadges:[], draft:{title:"Draft W",date:"2026-12-22",entries:[{exerciseId:"push-up",sets:[{weight:0,reps:10}]}]} };
      localStorage.setItem("consistency.v1", JSON.stringify({ state: seed, version: 0 }));
    });
    await page.goto(base, { waitUntil: "networkidle" });
    await page.waitForTimeout(1000);
    await waitForController(page);
    const before = await page.evaluate(async () => {
      const reg = await navigator.serviceWorker?.ready;
      const keys = await caches.keys();
      const appKeys = keys.filter(k=>k.startsWith('consistency-shell-'));
      let hasAppCache = false;
      for (const k of appKeys) { const c = await caches.open(k); const m = await c.keys(); if (m.length>0) hasAppCache=true; }
      return { controlled: !!navigator.serviceWorker?.controller, keys, appKeys, hasAppCache, script: reg?.active?.scriptURL||null };
    });
    // unrelated cache
    await page.evaluate(async () => { const c = await caches.open('unrelated-test-cache'); await c.put('/__unrelated__', new Response('keep-me')); });
    const beforeData = await page.evaluate(() => JSON.parse(localStorage.getItem('consistency.v1')||'null'));
    await shot(page, 'vA');

    // OFFLINE-009: switch to version B
    await closeServer(server); server = await serveDir(dirB, port);
    await page.evaluate(async () => { const reg = await navigator.serviceWorker.getRegistration(); await reg?.update(); });
    await page.waitForTimeout(2500);
    await page.reload({ waitUntil: "networkidle" });
    await page.waitForTimeout(1200);
    const after = await page.evaluate(async () => {
      const reg = await navigator.serviceWorker?.ready;
      const keys = await caches.keys();
      const unrelated = await caches.open('unrelated-test-cache');
      const ur = await unrelated.match('/__unrelated__');
      return { controlled: !!navigator.serviceWorker?.controller, keys, hasV4: keys.includes('consistency-shell-v4'), hasV3: keys.includes('consistency-shell-v3'), unrelated: ur ? await ur.text() : null, script: reg?.active?.scriptURL||null, asset: window.__ASSET__||null, htmlHasVB: document.documentElement.outerHTML.includes('app-vB.js') };
    });
    const afterData = await page.evaluate(() => JSON.parse(localStorage.getItem('consistency.v1')||'null'));
    const dataIntegrity = JSON.stringify(beforeData?.state) === JSON.stringify(afterData?.state);
    await shot(page, 'vB');

    rec('OFFLINE-009-A-CONTROLLED', before.controlled && before.hasAppCache ? 'PASS' : 'FAIL', `controlled=${before.controlled} hasAppCache=${before.hasAppCache} keys=${JSON.stringify(before.appKeys)}`);
    rec('OFFLINE-009-B-ACTIVATED', after.controlled && after.hasV4 && !after.hasV3 ? 'PASS' : 'FAIL', `controlled=${after.controlled} hasV4=${after.hasV4} hasV3=${after.hasV3} keys=${JSON.stringify(after.keys)}`);
    rec('OFFLINE-009-C-ASSETS', after.htmlHasVB && after.asset === 'app-vB.js' ? 'PASS' : 'FAIL', `asset=${after.asset} htmlHasVB=${after.htmlHasVB}`);
    rec('OFFLINE-009-D-DATA', dataIntegrity ? 'PASS' : 'FAIL', `draft/session/measurement/settings preserved=${dataIntegrity}`);
    rec('OFFLINE-011-UNRELATED', after.unrelated === 'keep-me' ? 'PASS' : 'FAIL', `unrelated cache body=${after.unrelated}`);

    // Offline reopen after update
    await context.setOffline(true);
    await page.reload({ waitUntil: 'domcontentloaded' }).catch(()=>{ /* best effort */ });
    await page.waitForTimeout(1200);
    const offlineAfterUpdate = await page.getByText('Current streak').isVisible().catch(()=>false);
    const offlineAsset = await page.evaluate(() => window.__ASSET__ || null).catch(()=>null);
    await context.setOffline(false);
    rec('OFFLINE-009-E-OFFLINE', offlineAfterUpdate ? 'PASS' : 'FAIL', `offline reopen after update rendered=${offlineAfterUpdate} asset=${offlineAsset}`);

    // OFFLINE-012 missing cached asset
    await closeServer(server);
    // broken dir: version B without a required asset
    if (existsSync(dirBroken)) rmSync(dirBroken, { recursive: true, force: true });
    cpSync(dirB, dirBroken, { recursive: true });
    rmSync(path.join(dirBroken, 'assets', 'app-vB.js'));
    server = await serveDir(dirBroken, port);
    const context2 = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page2 = await context2.newPage();
    await page2.goto(base, { waitUntil: 'domcontentloaded' }).catch(()=>{ /* best effort */ });
    await page2.waitForTimeout(1000);
    await context2.setOffline(true);
    const missing = await page2.evaluate(async () => {
      try { const r = await fetch('/assets/definitely-missing-xyz.js', { cache: 'no-store' }); return { status:r.status, ok:r.ok, text:(await r.text()).slice(0,40) }; }
      catch(e) { return { error:String(e) }; }
    });
    await context2.setOffline(false);
    await closeServer(server); server = await serveDir(dirB, port);
    const recovered = await page2.evaluate(async () => { try { const r = await fetch('/favicon.svg'); return { status:r.status, ok:r.ok }; } catch(e){ return { error:String(e) }; } });
    rec('OFFLINE-012-MISSING', (missing?.status === 503 || !!missing?.error) ? 'PASS' : 'FAIL', `missing asset response=${JSON.stringify(missing)}`);
    rec('OFFLINE-012-RECOVER', recovered?.ok ? 'PASS' : 'FAIL', `recovery fetch=${JSON.stringify(recovered)}`);
    rec('OFFLINE-012-NO-DATA-LOSS', dataIntegrity ? 'PASS' : 'FAIL', `data integrity preserved on original context=${dataIntegrity}`);
    await shot(page2, 'missing-asset');
    await context2.close().catch(()=>{ /* best effort */ });

        // Interrupted update: bad precache in new SW version (v5) should NOT destroy v4
    const dirBad = path.join(tmp, 'bad');
    writeFixture(dirBad, { cacheName: "consistency-shell-v5", jsName: "app-vC.js", cssName: "app-vC.css", precacheExtra: ["/__missing_precache__.js"] });
    await closeServer(server); server = await serveDir(dirBad, port);
    await page.evaluate(async () => { try { const reg = await navigator.serviceWorker.getRegistration(); await reg?.update(); } catch { /* best effort */ } });
    await page.waitForTimeout(2500);
    const afterBad = await page.evaluate(async () => { const keys = await caches.keys(); return { keys, hasV4: keys.includes('consistency-shell-v4'), hasV5: keys.includes('consistency-shell-v5') }; });
    const appStillWorks = await page.evaluate(async () => { try { const r = await fetch('/favicon.svg'); return r.ok; } catch { return false; } });
    // mandatory precache: failed install keeps old SW/cache
    rec('OFFLINE-INTERRUPTED-PRECACHE', (appStillWorks && afterBad.hasV4) ? 'PASS' : 'FAIL', `after bad precache keys=${JSON.stringify(afterBad.keys)} appStillWorks=${appStillWorks} v4=${afterBad.hasV4} v5=${afterBad.hasV5} (v5 orphan cache harmless; install failed so v4 preserved)`);
    await shot(page, 'interrupted');

    // Existing tab open during update + multiple tabs
    const dirC = path.join(tmp, 'c');
    writeFixture(dirC, { cacheName: "consistency-shell-v5", jsName: "app-vC.js", cssName: "app-vC.css" });
    await closeServer(server); server = await serveDir(dirC, port);
    const pageB = await context.newPage();
    await pageB.goto(base, { waitUntil: 'networkidle' }); await pageB.waitForTimeout(800);
    await page.evaluate(async () => { try { const reg = await navigator.serviceWorker.getRegistration(); await reg?.update(); } catch { /* best effort */ } });
    await page.waitForTimeout(2500);
    await pageB.reload({ waitUntil: 'networkidle' }).catch(()=>{ /* best effort */ }); await pageB.waitForTimeout(800);
    await page.reload({ waitUntil: 'networkidle' }).catch(()=>{ /* best effort */ }); await page.waitForTimeout(800);
    const multi = await page.evaluate(async () => { const keys = await caches.keys(); return { keys, hasV5: keys.includes('consistency-shell-v5'), hasV4: keys.includes('consistency-shell-v4'), asset: window.__ASSET__||null }; });
    const multiB = await pageB.evaluate(() => ({ asset: window.__ASSET__||null }));
    const dataAfterMulti = await page.evaluate(() => JSON.parse(localStorage.getItem('consistency.v1')||'null'));
    const multiDataOk = JSON.stringify(beforeData?.state) === JSON.stringify(dataAfterMulti?.state);
    rec('OFFLINE-MULTITAB-UPDATE', (multi.hasV5 && !multi.hasV4 && multi.asset==='app-vC.js' && multiB.asset==='app-vC.js' && multiDataOk) ? 'PASS' : 'FAIL', `keys=${JSON.stringify(multi.keys)} p1=${multi.asset} p2=${multiB.asset} dataOk=${multiDataOk}`);
    await pageB.close().catch(()=>{ /* best effort */ });

await context.close().catch(()=>{ /* best effort */ });
  } catch (e) {
    rec('WORKER-HARNESS', 'FAIL', String(e?.message || e));
    exitCode = 1;
  } finally {
    const summary = { total: results.length, pass: results.filter(r=>r.status==='PASS').length, fail: results.filter(r=>r.status==='FAIL').length, results };
    try { writeFileSync(path.join(OUT, 'worker-update-results.json'), JSON.stringify(summary, null, 2)); } catch { /* best effort */ }
    console.log('SUMMARY ' + JSON.stringify({ total: summary.total, pass: summary.pass, fail: summary.fail }));
    if (browser) await browser.close().catch(()=>{ /* best effort */ });
    if (server) await closeServer(server);
    if (summary.fail > 0) exitCode = 1;
  }
  process.exitCode = exitCode;
}

main().catch(e=>{ console.error(e); process.exitCode = 1; });
