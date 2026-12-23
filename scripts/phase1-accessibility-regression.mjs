import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";
import path from "node:path";

const ROOT = process.cwd();
const PORT = 4185;
const BASE = `http://127.0.0.1:${PORT}/`;
const OUT = path.join(ROOT, "docs/phase1-final/batch-c/evidence");
const SHOTS = path.join(OUT, "screenshots");
mkdirSync(SHOTS, { recursive: true });
const results = [];
const rec = (id, status, detail) => { results.push({ id, status, detail }); console.log(`[${status}] ${id} :: ${detail}`); };
const shot = async (page, name) => { try { await page.screenshot({ path: path.join(SHOTS, name + ".png"), fullPage: true }); } catch { /* best effort */ } };

const PLAN = { goal: "general", level: "beginner", equipment: ["bodyweight", "dumbbells"], daysPerWeek: 3, minutes: 45, days: [{ name: "Legs", rest: false, exerciseIds: ["goblet-squat", "dumbbell-rdl", "walking-lunge"] }, { name: "Push", rest: false, exerciseIds: ["dumbbell-bench", "push-up", "dumbbell-shoulder-press"] }, { name: "Pull", rest: false, exerciseIds: ["one-arm-dumbbell-row", "biceps-curl", "plank"] }, { name: "Rest", rest: true, exerciseIds: [] }] };
const SETTINGS = { unit: "kg", weeklyGoal: 3, restSeconds: 90 };

async function startServer() {
  const child = spawn(process.execPath, ["scripts/with-app-env.mjs", "node", "node_modules/vite/bin/vite.js", "preview", "--host", "127.0.0.1", "--port", String(PORT), "--strictPort"], { cwd: ROOT, env: { ...process.env, DATABASE_URL: "" }, stdio: "ignore" });
  const deadline = Date.now() + 90000;
  while (Date.now() < deadline) { if (child.exitCode != null) throw new Error("preview exited early"); try { const r = await fetch(BASE); if (r.ok) return child; } catch { /* wait */ } await delay(500); }
  throw new Error("preview did not start");
}
async function stopServer(child) { if (!child || child.exitCode != null) return; try { if (process.platform === "win32") await new Promise((res) => { const k = spawn("taskkill", ["/pid", String(child.pid), "/T", "/F"], { stdio: "ignore" }); k.on("exit", res); k.on("error", res); }); else child.kill("SIGTERM"); } catch { /* best effort */ } const d = Date.now() + 5000; while (Date.now() < d && child.exitCode == null) await delay(100); }

function contrast(hex1, hex2) {
  const lum = (hex) => { hex = hex.replace("#","" ); const [r,g,b]=[0,2,4].map(i=>{let c=parseInt(hex.slice(i,i+2),16)/255; return c<=0.03928?c/12.92:Math.pow((c+0.055)/1.055,2.4);}); return 0.2126*r+0.7152*g+0.0722*b; };
  const L1=lum(hex1), L2=lum(hex2); const [hi,lo]=L1>L2?[L1,L2]:[L2,L1]; return (hi+0.05)/(lo+0.05);
}

async function main() {
  let browser; let server; let exitCode = 0;
  try {
    server = await startServer();
    browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await context.newPage();

    const seed = async () => {
      await page.goto(BASE, { waitUntil: "networkidle" });
      await page.evaluate((s) => { localStorage.clear(); localStorage.setItem("consistency.v1", JSON.stringify({ state: s, version: 0 })); }, { sessions: [], measurements: [], plan: PLAN, settings: SETTINGS, seenBadges: [], draft: null });
      await page.goto(BASE, { waitUntil: "networkidle" });
      await page.waitForTimeout(600);
    };

    await seed();

    // A11Y-001 primary nav landmark/name
    { const nav = page.getByRole('navigation', { name: 'Primary' }); rec('A11Y-001', await nav.isVisible() ? 'PASS' : 'FAIL', 'Primary nav landmark present'); }

    // A11Y-002 nav buttons have accessible names and aria-current
    { const names = await page.locator('nav[aria-label="Primary"] button').evaluateAll((els)=>els.map(e=>({t:e.textContent?.trim(), cur:e.getAttribute('aria-current')}))); const ok = names.length===5 && names.every(n=>n.t) && names.filter(n=>n.cur==='page').length===1; rec('A11Y-002', ok?'PASS':'FAIL', `nav items=${JSON.stringify(names)}`); }

    // A11Y-003 keyboard tab reaches nav buttons
    { await page.keyboard.press('Tab'); await page.keyboard.press('Tab'); await page.keyboard.press('Tab'); const focused = await page.evaluate(()=>document.activeElement?.textContent?.trim()||''); rec('A11Y-003', focused.length>0?'PASS':'FAIL', `focus after tabs="${focused}"`); }

    // A11Y-004 nav keyboard activation changes page
    { await page.getByRole('button', { name: 'Train', exact: true }).focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(200); const cur = await page.getByRole('button',{name:'Train',exact:true}).getAttribute('aria-current'); rec('A11Y-004', cur==='page'?'PASS':'FAIL', `Train aria-current=${cur}`); }

    // A11Y-005 filter controls expose pressed state
    { await page.getByRole('button',{name:'Library',exact:true}).click(); await page.waitForTimeout(200); const pressed = await page.locator('button[aria-pressed]').count(); rec('A11Y-005', pressed>5?'PASS':'FAIL', `aria-pressed filter buttons=${pressed}`); }

    // A11Y-006 search input has accessible label
    { const search = page.getByLabel('Search exercises'); rec('A11Y-006', await search.isVisible()?'PASS':'FAIL', 'Search exercises labeled'); }

    // A11Y-007 exercise detail dialog has aria-modal and traps focus / escape closes
    { const search = page.getByLabel('Search exercises'); await search.fill('Goblet'); await page.getByRole('button',{name:/Goblet squat/i}).first().click(); await page.waitForTimeout(200); const dialog = page.getByRole('dialog',{name:'Goblet squat'}); const visible = await dialog.isVisible(); const modal = await dialog.getAttribute('aria-modal'); await page.keyboard.press('Tab'); await page.keyboard.press('Tab'); const inDialog = await page.evaluate(()=>{ const d=document.querySelector('[role="dialog"][aria-label="Goblet squat"]'); return !!d && d.contains(document.activeElement); }); await page.keyboard.press('Escape'); await page.waitForTimeout(200); const closed = !(await dialog.isVisible().catch(()=>false)); rec('A11Y-007', (visible && modal==='true' && inDialog && closed)?'PASS':'FAIL', `visible=${visible} aria-modal=${modal} focusInDialog=${inDialog} escapeClosed=${closed}`); }

    // A11Y-008 start workout shows logger with accessible controls
    { await page.getByRole('button',{name:'Train',exact:true}).click(); await page.getByRole('button',{name:'Start',exact:true}).first().click(); await page.waitForTimeout(300); const finish = page.getByRole('button',{name:'Finish workout'}); const visible = await finish.isVisible().catch(()=>false); const addSet = await page.getByRole('button',{name:'Add set'}).first().isVisible().catch(()=>false); rec('A11Y-008', (visible && addSet)?'PASS':'FAIL', `finishVisible=${visible} addSetVisible=${addSet}`); }

    // A11Y-009 rest timer dialog accessible and Escape skips
    { await page.getByRole('button',{name:/Rest 90s/i}).first().click(); await page.waitForTimeout(200); const dialog = page.getByRole('dialog',{name:'Rest timer'}); const visible = await dialog.isVisible(); const liveOff = await page.locator('[role="dialog"][aria-label="Rest timer"] .num').getAttribute('aria-live'); await page.keyboard.press('Escape'); await page.waitForTimeout(200); const closed = !(await dialog.isVisible().catch(()=>false)); rec('A11Y-009', (visible && liveOff==='off' && closed)?'PASS':'FAIL', `visible=${visible} countdownAriaLive=${liveOff} escapeClosed=${closed}`); }

    // A11Y-010 swap dialog opens, has aria-modal, closes
    { await page.getByRole('button',{name:'Swap',exact:true}).first().click(); await page.waitForTimeout(200); const dialog = page.getByRole('dialog',{name:'Swap exercise'}); const visible = await dialog.isVisible(); const modal = await dialog.getAttribute('aria-modal'); await page.keyboard.press('Escape'); await page.waitForTimeout(200); const closed = !(await dialog.isVisible().catch(()=>false)); rec('A11Y-010', (visible && modal==='true' && closed)?'PASS':'FAIL', `visible=${visible} aria-modal=${modal} escapeClosed=${closed}`); }

    // A11Y-011 inputs have labels (set rows)
    { const labels = await page.evaluate(()=>['Set 1 weight','Set 1 reps','Set 1 type'].map(l=>!!document.querySelector(`[aria-label="${l}"]`))); rec('A11Y-011', labels.every(Boolean)?'PASS':'FAIL', `set input labels=${JSON.stringify(labels)}`); }

    // A11Y-012 validation/status messages use role alert
    { await page.getByRole('button',{name:'Finish workout'}).click(); await page.waitForTimeout(300); const alert = await page.locator('[role="alert"]').first().isVisible().catch(()=>false); rec('A11Y-012', alert?'PASS':'FAIL', `validation alert visible=${alert}`); }

    // A11Y-013 complete workout flow still works
    { await page.getByLabel('Set 1 weight').first().fill('20'); await page.getByLabel('Set 1 reps').first().fill('10'); await page.getByRole('button',{name:'Finish workout'}).click(); await page.waitForTimeout(700); const badge = page.getByRole('dialog',{name:'Badge unlocked'}); if(await badge.isVisible().catch(()=>false)) { await page.getByRole('button',{name:'Nice'}).click(); await page.waitForTimeout(200); } const saved = await page.evaluate(()=> (JSON.parse(localStorage.getItem('consistency.v1')||'null')?.state?.sessions||[]).length); rec('A11Y-013', saved===1?'PASS':'FAIL', `saved sessions=${saved}`); }

    // A11Y-014 body form labels and invalid input alert
    { await page.getByRole('button',{name:'You',exact:true}).click(); await page.getByRole('button',{name:'Progress',exact:true}).click(); await page.waitForTimeout(200); const hasWeight = await page.getByLabel('Body weight').isVisible(); await page.getByLabel('Body weight').fill('1'); await page.getByRole('button',{name:'Log today'}).click(); await page.waitForTimeout(200); const alert = await page.locator('[role="alert"]').first().isVisible().catch(()=>false); rec('A11Y-014', (hasWeight && alert)?'PASS':'FAIL', `weightLabel=${hasWeight} invalidAlert=${alert}`); }

    // A11Y-015 chart has text alternative
    { await seed(); await page.evaluate(()=>{ const raw=JSON.parse(localStorage.getItem('consistency.v1')); raw.state.measurements=[{id:'m1',date:'2026-12-20T10:00:00Z',weightKg:80},{id:'m2',date:'2026-12-21T10:00:00Z',weightKg:79.5}]; localStorage.setItem('consistency.v1',JSON.stringify(raw)); }); await page.goto(BASE,{waitUntil:'networkidle'}); await page.getByRole('button',{name:'Progress',exact:true}).click(); await page.waitForTimeout(300); const hasImg = await page.locator('[role="img"][aria-label*="Body weight trend chart"]').count(); rec('A11Y-015', hasImg>0?'PASS':'FAIL', `chart role=img count=${hasImg}`); }

    // A11Y-016 settings inputs labeled
    { await page.getByRole('button',{name:'You',exact:true}).click(); const goal = await page.getByLabel('Weekly session goal').isVisible(); const rest = await page.getByLabel('Rest timer seconds').isVisible(); rec('A11Y-016', (goal && rest)?'PASS':'FAIL', `weeklyGoal=${goal} restSeconds=${rest}`); }

    // A11Y-017 import control labeled
    { const imp = await page.getByLabel('Import JSON backup').count(); rec('A11Y-017', imp===1?'PASS':'FAIL', `import label count=${imp}`); }

    // A11Y-018 focus visible on keyboard tab
    { await page.goto(BASE,{waitUntil:'networkidle'}); await page.keyboard.press('Tab'); const outline = await page.evaluate(()=>{ const el=document.activeElement; if(!el) return null; const s=getComputedStyle(el); return {outlineStyle:s.outlineStyle, outlineWidth:s.outlineWidth, outlineColor:s.outlineColor}; }); const ok = !!outline && outline.outlineStyle !== 'none' && parseFloat(outline.outlineWidth) > 0; rec('A11Y-018', ok?'PASS':'FAIL', `focus outline=${JSON.stringify(outline)}`); }

    // A11Y-019 reduced motion preference
    { const reduced = await browser.newContext({ viewport:{width:390,height:844}, reducedMotion:'reduce' }); const p2 = await reduced.newPage(); await p2.goto(BASE,{waitUntil:'networkidle'}); const dur = await p2.evaluate(()=>{ const s=getComputedStyle(document.body); return {anim:s.animationDuration, trans:s.transitionDuration}; }); await reduced.close(); const animMs = parseFloat(dur.anim); const ok = Number.isFinite(animMs) && animMs <= 0.1; rec('A11Y-019', ok?'PASS':'FAIL', `reduced-motion durations=${JSON.stringify(dur)}`); }

    // A11Y-020 no horizontal overflow at 320px
    { const c320 = await browser.newContext({ viewport:{width:320,height:568} }); const p = await c320.newPage(); await p.goto(BASE,{waitUntil:'networkidle'}); await p.waitForTimeout(300); const overflow = await p.evaluate(()=>{ const el=document.documentElement; return {scrollWidth:el.scrollWidth, clientWidth:el.clientWidth, diff:el.scrollWidth-el.clientWidth}; }); await shot(p,'overflow-320'); await c320.close(); rec('A11Y-020', overflow.diff <= 2 ? 'PASS':'FAIL', `320px overflow=${JSON.stringify(overflow)}`); }

    // A11Y-021 no horizontal overflow at 390px
    { const c390 = await browser.newContext({ viewport:{width:390,height:844} }); const p = await c390.newPage(); await p.goto(BASE,{waitUntil:'networkidle'}); const overflow = await p.evaluate(()=>{ const el=document.documentElement; return el.scrollWidth-el.clientWidth; }); await c390.close(); rec('A11Y-021', overflow <= 2 ? 'PASS':'FAIL', `390px diff=${overflow}`); }

    // A11Y-022 no horizontal overflow at 768px
    { const c768 = await browser.newContext({ viewport:{width:768,height:1024} }); const p = await c768.newPage(); await p.goto(BASE,{waitUntil:'networkidle'}); const overflow = await p.evaluate(()=>{ const el=document.documentElement; return el.scrollWidth-el.clientWidth; }); await c768.close(); rec('A11Y-022', overflow <= 2 ? 'PASS':'FAIL', `768px diff=${overflow}`); }

    // A11Y-023 200% zoom / larger text simulation no clipped controls
    { const cZoom = await browser.newContext({ viewport:{width:640,height:800}, deviceScaleFactor:2 }); const p = await cZoom.newPage(); await p.goto(BASE,{waitUntil:'networkidle'}); await p.waitForTimeout(300); const overflow = await p.evaluate(()=>{ const el=document.documentElement; return el.scrollWidth-el.clientWidth; }); await shot(p,'zoom-200'); await cZoom.close(); rec('A11Y-023', overflow <= 4 ? 'PASS':'FAIL', `zoomed diff=${overflow}`); }

    // A11Y-024 contrast tokens meet WCAG AA
    { const pairs = [['#f6f1e8','#100e0c',4.5],['#a89b8c','#100e0c',4.5],['#a89b8c','#1c1916',4.5],['#e39a3c','#100e0c',4.5],['#1a1208','#e39a3c',4.5],['#6fbf8a','#100e0c',4.5],['#e07a5f','#100e0c',4.5]]; const fails = pairs.filter(([a,b,min])=>contrast(a,b)<min); rec('A11Y-024', fails.length===0?'PASS':'FAIL', fails.length===0?'all token pairs >= 4.5:1':`fails=${JSON.stringify(fails)}`); }

    await context.close();
  } catch (e) {
    rec('A11Y-HARNESS', 'FAIL', String(e?.message || e));
    exitCode = 1;
  } finally {
    const summary = { total: results.length, pass: results.filter(r=>r.status==='PASS').length, fail: results.filter(r=>r.status==='FAIL').length, blocked: results.filter(r=>r.status==='BLOCKED').length, notRun: results.filter(r=>r.status==='NOT RUN').length, results };
    try { writeFileSync(path.join(OUT, 'accessibility-results.json'), JSON.stringify(summary, null, 2)); } catch { /* best effort */ }
    console.log('SUMMARY ' + JSON.stringify(summary));
    if (browser) await browser.close().catch(() => { /* best effort */ });
    if (server) await stopServer(server);
    if (summary.fail > 0 || summary.blocked > 0) exitCode = 1;
  }
  process.exitCode = exitCode;
}

main().catch((e) => { console.error(e); process.exitCode = 1; });
