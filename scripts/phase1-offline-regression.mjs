import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";
import path from "node:path";

const ROOT = process.cwd();
const SHOTS = path.join(ROOT, "docs/phase1.2/screenshots/offline");
mkdirSync(SHOTS, { recursive: true });
const PORT = Number(process.env.OFFLINE_PORT || 4182);
const BASE = `http://127.0.0.1:${PORT}/`;
const PLAN = { goal: "general", level: "beginner", equipment: ["bodyweight", "dumbbells"], daysPerWeek: 3, minutes: 45, days: [{ name: "Legs", rest: false, exerciseIds: ["goblet-squat", "dumbbell-rdl", "walking-lunge"] }, { name: "Push", rest: false, exerciseIds: ["dumbbell-bench", "push-up", "dumbbell-shoulder-press"] }, { name: "Pull", rest: false, exerciseIds: ["one-arm-dumbbell-row", "biceps-curl", "plank"] }, { name: "Rest", rest: true, exerciseIds: [] }] };
const SETTINGS = { unit: "kg", weeklyGoal: 3, restSeconds: 90 };
const results = [];
const rec = (id, status, detail) => { results.push({ id, status, detail }); console.log(`[${status}] ${id} :: ${detail}`); };

async function startServer() {
  const child = spawn(process.execPath, ["scripts/with-app-env.mjs", "node", "node_modules/vite/bin/vite.js", "preview", "--host", "127.0.0.1", "--port", String(PORT), "--strictPort"], {
    cwd: ROOT, env: { ...process.env, DATABASE_URL: "" }, stdio: "ignore", detached: false,
  });
  const deadline = Date.now() + 90000;
  while (Date.now() < deadline) {
    if (child.exitCode != null) throw new Error(`preview server exited early (${child.exitCode})`);
    try { const r = await fetch(BASE); if (r.ok) return child; } catch { /* not ready */ }
    await delay(500);
  }
  await stopServer(child);
  throw new Error(`preview server did not become ready on 127.0.0.1:${PORT}`);
}

async function stopServer(child) {
  if (!child || child.exitCode != null) return;
  try {
    if (process.platform === "win32") {
      await new Promise((resolve) => {
        const k = spawn("taskkill", ["/pid", String(child.pid), "/T", "/F"], { stdio: "ignore" });
        k.on("exit", resolve); k.on("error", resolve);
      });
    } else {
      child.kill("SIGTERM");
    }
  } catch { /* best effort */ }
  const deadline = Date.now() + 5000;
  while (Date.now() < deadline && child.exitCode == null) await delay(100);
}

async function shot(page, name) { try { await page.screenshot({ path: path.join(SHOTS, name + ".png"), fullPage: true }); } catch { /* evidence best effort */ } }

async function waitForSwControl(page) {
  await page.evaluate(async () => {
    if (!("serviceWorker" in navigator)) return;
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) {
      await new Promise((r) => { navigator.serviceWorker.addEventListener("controllerchange", () => r(), { once: true }); setTimeout(r, 5000); });
    }
  });
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForTimeout(1500);
}

async function main() {
  let browser;
  let server;
  let exitCode = 0;
  try {
    browser = await chromium.launch({ headless: true });

    // METHOD 1 browser network offline
    {
      server = await startServer();
      const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
      const page = await context.newPage();
      try {
        await page.goto(BASE, { waitUntil: "networkidle" });
        await page.evaluate((s) => { localStorage.clear(); localStorage.setItem("consistency.v1", JSON.stringify({ state: s, version: 0 })); }, { sessions: [], measurements: [], plan: PLAN, settings: SETTINGS, seenBadges: [], draft: null });
        await page.goto(BASE, { waitUntil: "networkidle" });
        await page.waitForTimeout(1000);
        await waitForSwControl(page);
        const sw = await page.evaluate(async () => { const reg = await navigator.serviceWorker?.ready; return { controlled: !!navigator.serviceWorker?.controller, active: !!reg?.active, scope: reg?.scope }; });
        await context.setOffline(true);
        await page.reload({ waitUntil: "domcontentloaded" }).catch(() => {});
        await page.waitForTimeout(1500);
        const loaded = await page.getByText("Current streak").isVisible().catch(() => false);
        let tabsOk = false, saved = false, persisted = false;
        if (loaded) {
          for (const n of ["Train", "Progress", "Library", "You", "Home"]) { await page.getByRole("button", { name: n, exact: true }).click(); await page.waitForTimeout(150); }
          tabsOk = true;
          await page.getByRole("button", { name: "Train", exact: true }).click();
          await page.getByRole("button", { name: "Start", exact: true }).first().click();
          await page.getByLabel("Set 1 weight").first().fill("30");
          await page.getByLabel("Set 1 reps").first().fill("10");
          await page.getByRole("button", { name: "Finish workout" }).click();
          await page.waitForTimeout(700);
          const st = await page.evaluate(() => JSON.parse(localStorage.getItem("consistency.v1") || "null"));
          saved = (st?.state?.sessions || []).length === 1;
          await page.reload({ waitUntil: "domcontentloaded" }).catch(() => {});
          await page.waitForTimeout(800);
          const st2 = await page.evaluate(() => JSON.parse(localStorage.getItem("consistency.v1") || "null"));
          persisted = (st2?.state?.sessions || []).length === 1;
        }
        await shot(page, "method1-browser-offline");
        await context.setOffline(false);
        rec("OFFLINE-M1-RELOAD", loaded ? "PASS" : "FAIL", `sw=${JSON.stringify(sw)} loaded=${loaded}`);
        rec("OFFLINE-M1-TABS", tabsOk ? "PASS" : "FAIL", "all tabs navigable offline=" + tabsOk);
        rec("OFFLINE-M1-SAVE", saved ? "PASS" : "FAIL", "saved offline=" + saved);
        rec("OFFLINE-M1-PERSIST", persisted ? "PASS" : "FAIL", "persisted after offline reload=" + persisted);
      } catch (e) { rec("OFFLINE-M1", "FAIL", String(e?.message || e)); }
      finally { await context.close().catch(() => {}); }
      await stopServer(server); server = null;
    }

    // METHOD 2 actual server unavailable
    {
      server = await startServer();
      const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
      const page = await context.newPage();
      try {
        await page.goto(BASE, { waitUntil: "networkidle" });
        await page.evaluate((s) => { localStorage.clear(); localStorage.setItem("consistency.v1", JSON.stringify({ state: s, version: 0 })); }, { sessions: [], measurements: [], plan: PLAN, settings: SETTINGS, seenBadges: [], draft: null });
        await page.goto(BASE, { waitUntil: "networkidle" });
        await page.waitForTimeout(1000);
        await waitForSwControl(page);
        const sw = await page.evaluate(async () => { const reg = await navigator.serviceWorker?.ready; return { controlled: !!navigator.serviceWorker?.controller, active: !!reg?.active }; });
        await stopServer(server); server = null;
        await delay(1000);
        // verify server is genuinely unavailable
        let serverDown = false;
        try { await fetch(BASE, { signal: AbortSignal.timeout(1500) }); } catch { serverDown = true; }
        let loaded = false, tabsOk = false, saved = false, persisted = false;
        await page.reload({ waitUntil: "domcontentloaded", timeout: 15000 }).catch(() => {});
        await page.waitForTimeout(1000);
        loaded = await page.getByText("Current streak").isVisible().catch(() => false);
        if (loaded) {
          for (const n of ["Train", "Progress", "Library", "You", "Home"]) { await page.getByRole("button", { name: n, exact: true }).click(); await page.waitForTimeout(150); }
          tabsOk = true;
          await page.getByRole("button", { name: "Train", exact: true }).click();
          await page.getByRole("button", { name: "Start", exact: true }).first().click();
          await page.getByLabel("Set 1 weight").first().fill("35");
          await page.getByLabel("Set 1 reps").first().fill("8");
          await page.getByRole("button", { name: "Finish workout" }).click();
          await page.waitForTimeout(700);
          const st = await page.evaluate(() => JSON.parse(localStorage.getItem("consistency.v1") || "null"));
          saved = (st?.state?.sessions || []).length === 1;
          await page.reload({ waitUntil: "domcontentloaded", timeout: 15000 }).catch(() => {});
          await page.waitForTimeout(800);
          const st2 = await page.evaluate(() => JSON.parse(localStorage.getItem("consistency.v1") || "null"));
          persisted = (st2?.state?.sessions || []).length === 1;
        }
        await shot(page, "method2-server-down");
        rec("OFFLINE-M2-SERVER-DOWN", serverDown ? "PASS" : "FAIL", "server unavailable confirmed=" + serverDown);
        rec("OFFLINE-M2-RELOAD", loaded ? "PASS" : "FAIL", `sw=${JSON.stringify(sw)} loaded=${loaded}`);
        rec("OFFLINE-M2-TABS", tabsOk ? "PASS" : "FAIL", "all tabs navigable server-down=" + tabsOk);
        rec("OFFLINE-M2-SAVE", saved ? "PASS" : "FAIL", "saved server-down=" + saved);
        rec("OFFLINE-M2-PERSIST", persisted ? "PASS" : "FAIL", "persisted after server-down reload=" + persisted);
      } catch (e) { rec("OFFLINE-M2", "FAIL", String(e?.message || e)); }
      finally { await context.close().catch(() => {}); }
      if (server) { await stopServer(server); server = null; }
    }
  } catch (e) {
    rec("OFFLINE-HARNESS", "FAIL", String(e?.message || e));
    exitCode = 1;
  } finally {
    const summary = { total: results.length, pass: results.filter(r => r.status === "PASS").length, fail: results.filter(r => r.status === "FAIL").length, results };
    try { writeFileSync(path.join(ROOT, "docs/phase1.2/offline-results.json"), JSON.stringify(summary, null, 2)); } catch { /* evidence best effort */ }
    console.log("SUMMARY " + JSON.stringify({ total: summary.total, pass: summary.pass, fail: summary.fail }));
    if (browser) await browser.close().catch(() => {});
    if (server) await stopServer(server);
    if (summary.fail > 0) exitCode = 1;
  }
  process.exitCode = exitCode;
}

main().catch((e) => { console.error(e); process.exitCode = 1; });
