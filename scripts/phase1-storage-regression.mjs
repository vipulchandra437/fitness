import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";
import path from "node:path";

const ROOT = process.cwd();
const SHOTS = path.join(ROOT, "docs/phase1.2/screenshots");
mkdirSync(SHOTS, { recursive: true });
const BASE = "http://127.0.0.1:4178/";
const results = [];
const rec = (id, status, detail) => { results.push({ id, status, detail }); console.log(`[${status}] ${id} :: ${detail}`); };

async function startServer() {
  const child = spawn(process.execPath, ["scripts/with-app-env.mjs","node","node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4178","--strictPort"], { cwd: ROOT, env: { ...process.env, DATABASE_URL: "" }, stdio: ["ignore","pipe","pipe"] });
  const deadline = Date.now() + 90000;
  while (Date.now() < deadline) { try { const r = await fetch(BASE); if (r.ok) break; } catch { /* not ready */ } await delay(500); }
  return child;
}
async function stopServer(child) { if (!child || child.exitCode != null) return; if (process.platform === "win32") spawn("taskkill", ["/pid", String(child.pid), "/T", "/F"], { stdio: "ignore" }); else child.kill("SIGTERM"); await delay(800); }

const PLAN={goal:"general",level:"beginner",equipment:["bodyweight","dumbbells"],daysPerWeek:3,minutes:45,days:[{name:"Legs",rest:false,exerciseIds:["goblet-squat","dumbbell-rdl","walking-lunge"]},{name:"Push",rest:false,exerciseIds:["dumbbell-bench","push-up","dumbbell-shoulder-press"]},{name:"Pull",rest:false,exerciseIds:["one-arm-dumbbell-row","biceps-curl","plank"]},{name:"Rest",rest:true,exerciseIds:[]}]};
const SETTINGS={unit:"kg",weeklyGoal:3,restSeconds:90};
const GOOD_STATE={sessions:[{id:"h1",date:new Date(2026,11,20,10,0,0).toISOString(),kind:"workout",title:"Old",exercises:[{exerciseId:"goblet-squat",sets:[{id:"s1",type:"working",weight:30,reps:8}]}]}],measurements:[],plan:PLAN,settings:SETTINGS,seenBadges:[],draft:null};

async function shot(page, name) { await page.screenshot({ path: path.join(SHOTS, name), fullPage: true }); }

async function run() {
  const server = await startServer();
  const browser = await chromium.launch({ headless: true });
  try {
    // STORAGE-A denied localStorage
    {
      const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
      await context.addInitScript(() => {
        Object.defineProperty(window, "localStorage", { get() { throw new Error("Denied"); } });
      });
      const page = await context.newPage();
      try {
        await page.goto(BASE, { waitUntil: "domcontentloaded" });
        await page.getByText("Storage notice").waitFor({ timeout: 5000 }).catch(() => {});
        const visible = await page.getByText("Storage notice").isVisible().catch(() => false);
        const loaded = await page.getByText("Current streak").isVisible().catch(() => false);
        await shot(page, "storage-a-denied.png");
        rec("STORAGE-A", visible && loaded ? "PASS" : "FAIL", `notice=${visible} appRendered=${loaded}`);
      } catch (e) { rec("STORAGE-A", "FAIL", String(e.message || e)); }
      await context.close();
    }

    // STORAGE-B quota exhaustion on save
    {
      const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
      const page = await context.newPage();
      try {
        await page.goto(BASE, { waitUntil: "domcontentloaded" });
        await page.evaluate((s) => { localStorage.clear(); localStorage.setItem("consistency.v1", JSON.stringify({ state: s, version: 0 })); }, GOOD_STATE);
        await page.goto(BASE, { waitUntil: "networkidle" });
        await page.waitForTimeout(400);
        // make setItem throw quota after load
        await page.evaluate(() => {
          const orig = Storage.prototype.setItem.bind(localStorage);
          let count = 0;
          Storage.prototype.setItem = (k, v) => { count++; if (count > 1) { const e = new Error("Quota"); e.name = "QuotaExceededError"; throw e; } return orig(k, v); };
        });
        await page.getByRole("button", { name: "Train", exact: true }).click();
        await page.getByRole("button", { name: "Start", exact: true }).first().click();
        await page.getByLabel("Set 1 weight").first().fill("40");
        await page.getByLabel("Set 1 reps").first().fill("8");
        await page.getByRole("button", { name: "Finish workout" }).click();
        await page.waitForTimeout(800);
        const notice = await page.getByText(/Storage notice|could not store|Export a backup|memory only/i).first().isVisible().catch(() => false);
        const draftStillThere = await page.getByText(/Draft saved on this phone|Resume workout|unfinished workout/i).first().isVisible().catch(() => false);
        const state = await page.evaluate(() => JSON.parse(localStorage.getItem("consistency.v1") || "null"));
        const historyPreserved = (state?.state?.sessions || []).length >= 1;
        await shot(page, "storage-b-quota.png");
        rec("STORAGE-B", (notice || draftStillThere) && historyPreserved ? "PASS" : "FAIL", `notice=${notice} draftStillThere=${draftStillThere} historyPreserved=${historyPreserved}`);
      } catch (e) { rec("STORAGE-B", "FAIL", String(e.message || e)); }
      await context.close();
    }

    // STORAGE-C corrupted JSON
    {
      const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
      const page = await context.newPage();
      try {
        await page.goto(BASE, { waitUntil: "domcontentloaded" });
        await page.evaluate(() => { localStorage.clear(); localStorage.setItem("consistency.v1", "{broken"); });
        await page.goto(BASE, { waitUntil: "networkidle" });
        await page.waitForTimeout(1000);
        const stuck = await page.getByText("Opening your log...").isVisible().catch(() => false);
        const notice = await page.getByText(/Storage notice|could not be read/i).first().isVisible().catch(() => false);
        const resetBtn = await page.getByRole("button", { name: "Reset local data" }).isVisible().catch(() => false);
        await shot(page, "storage-c-corrupt.png");
        rec("STORAGE-C", !stuck && notice && resetBtn ? "PASS" : "FAIL", `stuck=${stuck} notice=${notice} resetBtn=${resetBtn}`);
      } catch (e) { rec("STORAGE-C", "FAIL", String(e.message || e)); }
      await context.close();
    }

    // STORAGE-D old supported data shape
    {
      const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
      const page = await context.newPage();
      try {
        await page.goto(BASE, { waitUntil: "domcontentloaded" });
        const old = { state: { sessions: GOOD_STATE.sessions, measurements: [], plan: null, settings: { unit: "kg", weeklyGoal: 3, restSeconds: 90 }, seenBadges: [] }, version: 0 };
        await page.evaluate((s) => { localStorage.clear(); localStorage.setItem("consistency.v1", JSON.stringify(s)); }, old);
        await page.goto(BASE, { waitUntil: "networkidle" });
        await page.waitForTimeout(800);
        const loaded = await page.getByText("Current streak").isVisible().catch(() => false);
        const state = await page.evaluate(() => JSON.parse(localStorage.getItem("consistency.v1") || "null"));
        const hasSession = (state?.state?.sessions || []).length === 1;
        await shot(page, "storage-d-old-shape.png");
        rec("STORAGE-D", loaded && hasSession ? "PASS" : "FAIL", `loaded=${loaded} hasSession=${hasSession}`);
      } catch (e) { rec("STORAGE-D", "FAIL", String(e.message || e)); }
      await context.close();
    }

    // STORAGE-E import fails while storage broken
    {
      const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
      const page = await context.newPage();
      try {
        await page.goto(BASE, { waitUntil: "domcontentloaded" });
        await page.evaluate((s) => { localStorage.clear(); localStorage.setItem("consistency.v1", JSON.stringify({ state: s, version: 0 })); }, GOOD_STATE);
        await page.goto(BASE, { waitUntil: "networkidle" }); await page.waitForTimeout(400);
        // make setItem fail during import
        await page.evaluate(() => { const orig = Storage.prototype.setItem.bind(localStorage); Storage.prototype.setItem = (k,v) => { if (k==="consistency.v1" && v.includes('"imported"')) { const e=new Error("Quota"); e.name="QuotaExceededError"; throw e; } return orig(k,v); }; });
        await page.getByRole("button", { name: "You", exact: true }).click();
        const backup = { version: 1, exportedAt: new Date().toISOString(), data: { sessions:[{id:"imported",date:new Date().toISOString(),kind:"rest",title:"Rest",exercises:[]}], measurements:[], plan:null, settings:SETTINGS, seenBadges:[] } };
        const p = path.join(SHOTS, "storage-e-backup.json");
        writeFileSync(p, JSON.stringify(backup));
        const chooserP = page.waitForEvent("filechooser");
        await page.getByLabel("Import JSON backup").click();
        const ch = await chooserP;
        page.once("dialog", async d => await d.accept());
        await ch.setFiles(p);
        await page.waitForTimeout(800);
        const state = await page.evaluate(() => JSON.parse(localStorage.getItem("consistency.v1") || "null"));
        const originalStillThere = (state?.state?.sessions || []).some((s) => s.id === "h1");
        await shot(page, "storage-e-import-fail.png");
        rec("STORAGE-E", originalStillThere ? "PASS" : "FAIL", `originalStillThere=${originalStillThere}`);
      } catch (e) { rec("STORAGE-E", "FAIL", String(e.message || e)); }
      await context.close();
    }

    // STORAGE-F retry after failure
    {
      const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
      const page = await context.newPage();
      try {
        await page.goto(BASE, { waitUntil: "domcontentloaded" });
        await page.evaluate((s) => { localStorage.clear(); localStorage.setItem("consistency.v1", JSON.stringify({ state: s, version: 0 })); }, { ...GOOD_STATE, sessions: [] });
        await page.goto(BASE, { waitUntil: "networkidle" }); await page.waitForTimeout(400);
        // Fail once then recover
        await page.evaluate(() => { const orig = Storage.prototype.setItem.bind(localStorage); let n=0; Storage.prototype.setItem = (k,v)=>{ n++; if(n<=2) { const e=new Error("Quota"); e.name="QuotaExceededError"; throw e; } return orig(k,v); }; window.__restoreStorage = ()=>{ Storage.prototype.setItem = orig; }; });
        await page.getByRole("button", { name: "Train", exact: true }).click();
        await page.getByRole("button", { name: "Start", exact: true }).first().click();
        await page.getByLabel("Set 1 weight").first().fill("20");
        await page.getByLabel("Set 1 reps").first().fill("8");
        await page.getByRole("button", { name: "Finish workout" }).click();
        await page.waitForTimeout(700);
        await page.evaluate(() => window.__restoreStorage());
        await page.getByRole("button", { name: "Retry save" }).click().catch(()=>{});
        await page.waitForTimeout(500);
        // retry by finishing draft again if still there
        const finishVisible = await page.getByRole("button", { name: "Finish workout" }).isVisible().catch(()=>false);
        if (finishVisible) { await page.getByRole("button", { name: "Finish workout" }).click(); await page.waitForTimeout(700); }
        const state = await page.evaluate(() => JSON.parse(localStorage.getItem("consistency.v1") || "null"));
        const count = (state?.state?.sessions || []).length;
        await shot(page, "storage-f-retry.png");
        rec("STORAGE-F", count === 1 ? "PASS" : "FAIL", `savedCount=${count}`);
      } catch (e) { rec("STORAGE-F", "FAIL", String(e.message || e)); }
      await context.close();
    }

    // STORAGE-G two tabs
    {
      const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
      const page1 = await context.newPage();
      const page2 = await context.newPage();
      try {
        await page1.goto(BASE, { waitUntil: "domcontentloaded" });
        await page1.evaluate((s) => { localStorage.clear(); localStorage.setItem("consistency.v1", JSON.stringify({ state: s, version: 0 })); }, { ...GOOD_STATE, sessions: [] });
        await page1.goto(BASE, { waitUntil: "networkidle" }); await page1.waitForTimeout(400);
        await page2.goto(BASE, { waitUntil: "networkidle" }); await page2.waitForTimeout(400);
        // save in tab 1
        await page1.getByRole("button", { name: "Train", exact: true }).click();
        await page1.getByRole("button", { name: "Start", exact: true }).first().click();
        await page1.getByLabel("Set 1 weight").first().fill("30");
        await page1.getByLabel("Set 1 reps").first().fill("8");
        await page1.getByRole("button", { name: "Finish workout" }).click();
        await page1.waitForTimeout(700);
        // reload tab 2 to see storage
        await page2.reload({ waitUntil: "networkidle" }); await page2.waitForTimeout(500);
        const state2 = await page2.evaluate(() => JSON.parse(localStorage.getItem("consistency.v1") || "null"));
        const count2 = (state2?.state?.sessions || []).length;
        await shot(page2, "storage-g-two-tabs.png");
        rec("STORAGE-G", count2 >= 1 ? "PASS" : "FAIL", `tab2SawSessions=${count2}`);
      } catch (e) { rec("STORAGE-G", "FAIL", String(e.message || e)); }
      await context.close();
    }
  } finally {
    await browser.close();
    await stopServer(server);
  }
  const summary = { total: results.length, pass: results.filter(r=>r.status==="PASS").length, fail: results.filter(r=>r.status==="FAIL").length, results };
  writeFileSync(path.join(ROOT, "docs/phase1.2/storage-regression-results.json"), JSON.stringify(summary, null, 2));
  console.log("SUMMARY " + JSON.stringify(summary));
  if (summary.fail > 0) process.exit(1);
}
run().catch((e)=>{ console.error(e); process.exit(1); });
