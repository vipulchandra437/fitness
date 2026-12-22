import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";
import path from "node:path";
const ROOT=process.cwd(); const SHOTS=path.join(ROOT,"docs/phase1.2/screenshots/offline"); mkdirSync(SHOTS,{recursive:true});
const BASE="http://127.0.0.1:4182/";
const PLAN={goal:"general",level:"beginner",equipment:["bodyweight","dumbbells"],daysPerWeek:3,minutes:45,days:[{name:"Legs",rest:false,exerciseIds:["goblet-squat","dumbbell-rdl","walking-lunge"]},{name:"Push",rest:false,exerciseIds:["dumbbell-bench","push-up","dumbbell-shoulder-press"]},{name:"Pull",rest:false,exerciseIds:["one-arm-dumbbell-row","biceps-curl","plank"]},{name:"Rest",rest:true,exerciseIds:[]}]};
const SETTINGS={unit:"kg",weeklyGoal:3,restSeconds:90};
const results=[]; const rec=(id,status,detail)=>{results.push({id,status,detail}); console.log(`[${status}] ${id} :: ${detail}`);};
async function startServer(){ const child=spawn(process.execPath,["scripts/with-app-env.mjs","node","node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4182","--strictPort"],{cwd:ROOT,env:{...process.env,DATABASE_URL:""},stdio:["ignore","pipe","pipe"]}); const d=Date.now()+90000; while(Date.now()<d){try{const r=await fetch(BASE); if(r.ok) break;}catch { /* not ready */ } await delay(500);} return child; }
async function stopServer(child){ if(!child||child.exitCode!=null) return; if(process.platform==='win32') spawn('taskkill',['/pid',String(child.pid),'/T','/F'],{stdio:'ignore'}); else child.kill('SIGTERM'); await delay(1000); }
async function shot(page,name){ await page.screenshot({path:path.join(SHOTS,name+'.png'),fullPage:true}); }

async function main(){
  const browser=await chromium.launch({headless:true});
  // METHOD 1 browser network offline
  { const server=await startServer(); const context=await browser.newContext({viewport:{width:390,height:844}}); const page=await context.newPage();
    try {
      await page.goto(BASE,{waitUntil:'networkidle'}); await page.evaluate((s)=>{localStorage.clear(); localStorage.setItem('consistency.v1',JSON.stringify({state:s,version:0}));},{sessions:[],measurements:[],plan:PLAN,settings:SETTINGS,seenBadges:[],draft:null}); await page.goto(BASE,{waitUntil:'networkidle'}); await page.waitForTimeout(1000);
      await page.evaluate(async()=>{ if(!('serviceWorker' in navigator)) return; await navigator.serviceWorker.ready; if(!navigator.serviceWorker.controller){ await new Promise((r)=>{navigator.serviceWorker.addEventListener('controllerchange',()=>r(),{once:true}); setTimeout(r,3000);}); } });
      await page.reload({waitUntil:'networkidle'}); await page.waitForTimeout(800);
      const sw=await page.evaluate(async()=>{const reg=await navigator.serviceWorker?.ready; return {controlled:!!navigator.serviceWorker?.controller,active:!!reg?.active,scope:reg?.scope};});
      await context.setOffline(true);
      await page.reload({waitUntil:'domcontentloaded'}).catch(()=>{}); await page.waitForTimeout(1500);
      const loaded=await page.getByText('Current streak').isVisible().catch(()=>false);
      let tabsOk=false, saved=false, persisted=false;
      if(loaded){
        for(const n of ['Train','Progress','Library','You','Home']){ await page.getByRole('button',{name:n,exact:true}).click(); await page.waitForTimeout(150);} tabsOk=true;
        await page.getByRole('button',{name:'Train',exact:true}).click(); await page.getByRole('button',{name:'Start',exact:true}).first().click();
        await page.getByLabel('Set 1 weight').first().fill('30'); await page.getByLabel('Set 1 reps').first().fill('10'); await page.getByRole('button',{name:'Finish workout'}).click(); await page.waitForTimeout(700);
        const st=await page.evaluate(()=>JSON.parse(localStorage.getItem('consistency.v1')||'null')); saved=(st?.state?.sessions||[]).length===1;
        await page.reload({waitUntil:'domcontentloaded'}).catch(()=>{}); await page.waitForTimeout(800); const st2=await page.evaluate(()=>JSON.parse(localStorage.getItem('consistency.v1')||'null')); persisted=(st2?.state?.sessions||[]).length===1;
      }
      await shot(page,'method1-browser-offline'); await context.setOffline(false);
      rec('OFFLINE-M1-RELOAD', loaded?'PASS':'FAIL', `sw=${JSON.stringify(sw)} loaded=${loaded}`);
      rec('OFFLINE-M1-TABS', tabsOk?'PASS':'FAIL', 'all tabs navigable offline='+tabsOk);
      rec('OFFLINE-M1-SAVE', saved?'PASS':'FAIL', 'saved offline='+saved);
      rec('OFFLINE-M1-PERSIST', persisted?'PASS':'FAIL', 'persisted after offline reload='+persisted);
    } catch(e){ rec('OFFLINE-M1', 'FAIL', String(e.message||e)); }
    await context.close(); await stopServer(server);
  }

  // METHOD 2 server down
  { const server=await startServer(); const context=await browser.newContext({viewport:{width:390,height:844}}); const page=await context.newPage();
    try {
      await page.goto(BASE,{waitUntil:'networkidle'}); await page.evaluate((s)=>{localStorage.clear(); localStorage.setItem('consistency.v1',JSON.stringify({state:s,version:0}));},{sessions:[],measurements:[],plan:PLAN,settings:SETTINGS,seenBadges:[],draft:null}); await page.goto(BASE,{waitUntil:'networkidle'}); await page.waitForTimeout(1000);
      await page.evaluate(async()=>{ if(!('serviceWorker' in navigator)) return; await navigator.serviceWorker.ready; if(!navigator.serviceWorker.controller){ await new Promise((r)=>{navigator.serviceWorker.addEventListener('controllerchange',()=>r(),{once:true}); setTimeout(r,3000);}); } });
      await page.reload({waitUntil:'networkidle'}); await page.waitForTimeout(800);
      const sw=await page.evaluate(async()=>{const reg=await navigator.serviceWorker?.ready; return {controlled:!!navigator.serviceWorker?.controller,active:!!reg?.active};});
      await stopServer(server); await delay(1000);
      let loaded=false,tabsOk=false,saved=false,persisted=false;
      await page.reload({waitUntil:'domcontentloaded', timeout:15000}).catch(()=>{}); await page.waitForTimeout(1000);
      loaded=await page.getByText('Current streak').isVisible().catch(()=>false);
      if(loaded){
        for(const n of ['Train','Progress','Library','You','Home']){ await page.getByRole('button',{name:n,exact:true}).click(); await page.waitForTimeout(150);} tabsOk=true;
        await page.getByRole('button',{name:'Train',exact:true}).click(); await page.getByRole('button',{name:'Start',exact:true}).first().click();
        await page.getByLabel('Set 1 weight').first().fill('35'); await page.getByLabel('Set 1 reps').first().fill('8'); await page.getByRole('button',{name:'Finish workout'}).click(); await page.waitForTimeout(700);
        const st=await page.evaluate(()=>JSON.parse(localStorage.getItem('consistency.v1')||'null')); saved=(st?.state?.sessions||[]).length===1;
        await page.reload({waitUntil:'domcontentloaded', timeout:15000}).catch(()=>{}); await page.waitForTimeout(800); const st2=await page.evaluate(()=>JSON.parse(localStorage.getItem('consistency.v1')||'null')); persisted=(st2?.state?.sessions||[]).length===1;
      }
      await shot(page,'method2-server-down');
      rec('OFFLINE-M2-RELOAD', loaded?'PASS':'FAIL', `sw=${JSON.stringify(sw)} loaded=${loaded}`);
      rec('OFFLINE-M2-TABS', tabsOk?'PASS':'FAIL', 'all tabs navigable server-down='+tabsOk);
      rec('OFFLINE-M2-SAVE', saved?'PASS':'FAIL', 'saved server-down='+saved);
      rec('OFFLINE-M2-PERSIST', persisted?'PASS':'FAIL', 'persisted after server-down reload='+persisted);
    } catch(e){ rec('OFFLINE-M2', 'FAIL', String(e.message||e)); }
    await context.close(); // server already stopped
  }

  const summary={total:results.length, pass:results.filter(r=>r.status==='PASS').length, fail:results.filter(r=>r.status==='FAIL').length, results};
  writeFileSync(path.join(ROOT,'docs/phase1.2/offline-results.json'), JSON.stringify(summary,null,2));
  console.log('SUMMARY '+JSON.stringify({total:summary.total,pass:summary.pass,fail:summary.fail}));
  if(summary.fail>0) process.exit(1);
  process.exit(0);
}
main().catch(e=>{ console.error(e); process.exit(1); });



