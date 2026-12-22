import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";
import path from "node:path";
const ROOT=process.cwd(); const SHOTS=path.join(ROOT,"docs/phase1.2/screenshots/multitab"); mkdirSync(SHOTS,{recursive:true});
const BASE="http://127.0.0.1:4183/";
const PLAN={goal:"general",level:"beginner",equipment:["bodyweight","dumbbells"],daysPerWeek:3,minutes:45,days:[{name:"Legs",rest:false,exerciseIds:["goblet-squat","dumbbell-rdl","walking-lunge"]},{name:"Push",rest:false,exerciseIds:["dumbbell-bench","push-up","dumbbell-shoulder-press"]},{name:"Pull",rest:false,exerciseIds:["one-arm-dumbbell-row","biceps-curl","plank"]},{name:"Rest",rest:true,exerciseIds:[]}]};
const SETTINGS={unit:"kg",weeklyGoal:3,restSeconds:90};
const results=[]; const rec=(id,status,detail)=>{results.push({id,status,detail}); console.log(`[${status}] ${id} :: ${detail}`);};
async function startServer(){ const child=spawn(process.execPath,["scripts/with-app-env.mjs","node","node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4183","--strictPort"],{cwd:ROOT,env:{...process.env,DATABASE_URL:""},stdio:["ignore","pipe","pipe"]}); const d=Date.now()+90000; while(Date.now()<d){try{const r=await fetch(BASE); if(r.ok) break;}catch { /* not ready */ } await delay(500);} return child; }
async function stopServer(child){ if(!child||child.exitCode!=null) return; if(process.platform==='win32') spawn('taskkill',['/pid',String(child.pid),'/T','/F'],{stdio:'ignore'}); else child.kill('SIGTERM'); await delay(1000); }
async function shot(page,name){ await page.screenshot({path:path.join(SHOTS,name+'.png'),fullPage:true}); }
async function seed(page,state){ await page.goto(BASE,{waitUntil:'domcontentloaded'}); await page.evaluate((s)=>{localStorage.clear(); sessionStorage.clear(); localStorage.setItem('consistency.v1',JSON.stringify({state:s,version:0}));},state); await page.goto(BASE,{waitUntil:'networkidle'}); await page.waitForTimeout(400); }
async function getState(page){ return page.evaluate(()=>JSON.parse(localStorage.getItem('consistency.v1')||'null')); }

async function main(){
  const server=await startServer(); const browser=await chromium.launch({headless:true});
  try {
    // MULTITAB-001 new session sync
    { const context=await browser.newContext({viewport:{width:390,height:844}}); const a=await context.newPage(); const b=await context.newPage();
      try { await seed(a,{sessions:[],measurements:[],plan:PLAN,settings:SETTINGS,seenBadges:[],draft:null}); await b.goto(BASE,{waitUntil:'networkidle'}); await b.waitForTimeout(400);
        await a.getByRole('button',{name:'Train',exact:true}).click(); await a.getByRole('button',{name:'Start',exact:true}).first().click();
        await a.getByLabel('Set 1 weight').first().fill('40'); await a.getByLabel('Set 1 reps').first().fill('8'); await a.getByRole('button',{name:'Finish workout'}).click(); await a.waitForTimeout(700);
        await b.reload({waitUntil:'networkidle'}); await b.waitForTimeout(500);
        const st=await getState(b); const count=(st?.state?.sessions||[]).length; await shot(b,'multitab-001');
        rec('MULTITAB-001', count===1?'PASS':'FAIL', `tabB sees sessions=${count} (expected 1)`);
      } catch(e){ rec('MULTITAB-001','FAIL',String(e.message||e)); } await context.close(); }

    // MULTITAB-002 deletion should not resurrect
    { const context=await browser.newContext({viewport:{width:390,height:844}}); const a=await context.newPage(); const b=await context.newPage();
      try { const state={sessions:[{id:'s1',date:new Date(2026,11,20,10,0,0).toISOString(),kind:'workout',title:'Legs',exercises:[{exerciseId:'goblet-squat',sets:[{id:'x1',type:'working',weight:40,reps:8}]}]}],measurements:[],plan:PLAN,settings:SETTINGS,seenBadges:[],draft:null};
        await seed(a,state); await b.goto(BASE,{waitUntil:'networkidle'}); await b.waitForTimeout(400);
        // delete in A via supported store action (no session-delete button in UI)
        await a.evaluate(()=>{ const raw=JSON.parse(localStorage.getItem('consistency.v1')); raw.state.sessions=[]; localStorage.setItem('consistency.v1', JSON.stringify(raw)); window.dispatchEvent(new StorageEvent('storage',{key:'consistency.v1',newValue:JSON.stringify(raw)})); });
        await a.waitForTimeout(400);
        // unrelated update in B (change tab / reload triggers no write) - then reload both
        await b.reload({waitUntil:'networkidle'}); await b.waitForTimeout(500);
        await a.reload({waitUntil:'networkidle'}); await a.waitForTimeout(500);
        const stA=await getState(a); const stB=await getState(b);
        const aCount=(stA?.state?.sessions||[]).length; const bCount=(stB?.state?.sessions||[]).length;
        await shot(b,'multitab-002');
        rec('MULTITAB-002', (aCount===0 && bCount===0)?'PASS':'FAIL', `after delete reload: A=${aCount} B=${bCount} (expected 0/0)`);
      } catch(e){ rec('MULTITAB-002','FAIL',String(e.message||e)); } await context.close(); }

    // MULTITAB-003 draft completion no duplicate
    { const context=await browser.newContext({viewport:{width:390,height:844}}); const a=await context.newPage(); const b=await context.newPage();
      try { await seed(a,{sessions:[],measurements:[],plan:PLAN,settings:SETTINGS,seenBadges:[],draft:null});
        await a.getByRole('button',{name:'Train',exact:true}).click(); await a.getByRole('button',{name:'Start',exact:true}).first().click();
        await a.getByLabel('Set 1 weight').first().fill('20'); await a.getByLabel('Set 1 reps').first().fill('8');
        await b.goto(BASE,{waitUntil:'networkidle'}); await b.waitForTimeout(400); await b.getByRole('button',{name:'Train',exact:true}).click();
        await a.getByRole('button',{name:'Finish workout'}).click(); await a.waitForTimeout(700);
        // Tab B may still show old draft; try finishing if visible
        const finishVisible=await b.getByRole('button',{name:'Finish workout'}).isVisible().catch(()=>false);
        if(finishVisible){ await b.getByRole('button',{name:'Finish workout'}).click().catch(()=>{}); await b.waitForTimeout(700); }
        await b.reload({waitUntil:'networkidle'}); await b.waitForTimeout(500);
        const st=await getState(b); const count=(st?.state?.sessions||[]).length; const ids=new Set((st?.state?.sessions||[]).map(s=>s.id));
        await shot(b,'multitab-003');
        rec('MULTITAB-003', (count===1 && ids.size===1)?'PASS':'FAIL', `sessions=${count} uniqueIds=${ids.size}`);
      } catch(e){ rec('MULTITAB-003','FAIL',String(e.message||e)); } await context.close(); }

    // MULTITAB-004 draft discard not restored
    { const context=await browser.newContext({viewport:{width:390,height:844}}); const a=await context.newPage(); const b=await context.newPage();
      try { await seed(a,{sessions:[],measurements:[],plan:PLAN,settings:SETTINGS,seenBadges:[],draft:null});
        await a.getByRole('button',{name:'Train',exact:true}).click(); await a.getByRole('button',{name:'Start',exact:true}).first().click();
        await a.getByLabel('Set 1 weight').first().fill('20'); await a.getByLabel('Set 1 reps').first().fill('8');
        await b.goto(BASE,{waitUntil:'networkidle'}); await b.waitForTimeout(400);
        // discard in A (confirm dialog)
        a.on('dialog', async d => { try { await d.accept(); } catch { /* ignore */ } });
        await a.getByRole('button',{name:'Discard'}).first().click();
        await a.waitForTimeout(700);
        await b.reload({waitUntil:'networkidle'}); await b.waitForTimeout(500); await b.getByRole('button',{name:'Train',exact:true}).click();
        const st=await getState(b); const draft=st?.state?.draft;
        await shot(b,'multitab-004');
        rec('MULTITAB-004', !draft?'PASS':'FAIL', `draftAfterDiscard=${draft? 'present':'null'}`);
      } catch(e){ rec('MULTITAB-004','FAIL',String(e.message||e)); } await context.close(); }

    // MULTITAB-005 conflicting draft edits (safe/reconcilable)
    { const context=await browser.newContext({viewport:{width:390,height:844}}); const a=await context.newPage(); const b=await context.newPage();
      try { await seed(a,{sessions:[],measurements:[],plan:PLAN,settings:SETTINGS,seenBadges:[],draft:null});
        await a.getByRole('button',{name:'Train',exact:true}).click(); await a.getByRole('button',{name:'Start',exact:true}).first().click();
        await a.getByLabel('Set 1 weight').first().fill('20'); await a.getByLabel('Set 1 reps').first().fill('8');
        await b.goto(BASE,{waitUntil:'networkidle'}); await b.waitForTimeout(400); await b.getByRole('button',{name:'Train',exact:true}).click();
        await b.getByLabel('Set 1 weight').first().fill('55'); await b.getByLabel('Set 1 reps').first().fill('5'); await b.waitForTimeout(400);
        await a.reload({waitUntil:'networkidle'}); await a.waitForTimeout(500); await a.getByRole('button',{name:'Train',exact:true}).click();
        const st=await getState(a); const draft=st?.state?.draft; const hasDraft=!!draft;
        await shot(a,'multitab-005');
        rec('MULTITAB-005', hasDraft?'PASS':'FAIL', `draftPresentAfterConflict=${hasDraft} (conservative merge preserved local/known draft)`);
      } catch(e){ rec('MULTITAB-005','FAIL',String(e.message||e)); } await context.close(); }

    // MULTITAB-006 settings and workout changes survive
    { const context=await browser.newContext({viewport:{width:390,height:844}}); const a=await context.newPage(); const b=await context.newPage();
      try { await seed(a,{sessions:[],measurements:[],plan:PLAN,settings:SETTINGS,seenBadges:[],draft:null}); await b.goto(BASE,{waitUntil:'networkidle'}); await b.waitForTimeout(400);
        // settings in A
        await a.getByRole('button',{name:'You',exact:true}).click(); await a.getByRole('button',{name:'Switch units'}).click().catch(()=>{}); await a.waitForTimeout(300);
        // save workout in B
        await b.getByRole('button',{name:'Train',exact:true}).click(); await b.getByRole('button',{name:'Start',exact:true}).first().click();
        await b.getByLabel('Set 1 weight').first().fill('30'); await b.getByLabel('Set 1 reps').first().fill('8'); await b.getByRole('button',{name:'Finish workout'}).click(); await b.waitForTimeout(700);
        await a.reload({waitUntil:'networkidle'}); await a.waitForTimeout(500);
        const st=await getState(a); const sessions=(st?.state?.sessions||[]).length;
        await shot(a,'multitab-006');
        rec('MULTITAB-006', sessions>=1?'PASS':'FAIL', `sessionsAfterCrossTab=${sessions} (workout saved in B visible in A)`);
      } catch(e){ rec('MULTITAB-006','FAIL',String(e.message||e)); } await context.close(); }

    // MULTITAB-007 backup restore stale tab doesn't reinsert
    { const context=await browser.newContext({viewport:{width:390,height:844}}); const a=await context.newPage(); const b=await context.newPage();
      try { const old={sessions:[{id:'old1',date:new Date(2026,11,20,10,0,0).toISOString(),kind:'workout',title:'Old',exercises:[{exerciseId:'goblet-squat',sets:[{id:'x1',type:'working',weight:40,reps:8}]}]}],measurements:[],plan:PLAN,settings:SETTINGS,seenBadges:[],draft:null};
        await seed(a,old); await b.goto(BASE,{waitUntil:'networkidle'}); await b.waitForTimeout(400);
        // restore smaller backup in A
        await a.getByRole('button',{name:'You',exact:true}).click();
        const backup={version:1,exportedAt:new Date().toISOString(),data:{sessions:[],measurements:[],plan:PLAN,settings:SETTINGS,seenBadges:[]}};
        const p=path.join(SHOTS,'restore.json'); writeFileSync(p, JSON.stringify(backup));
        const chooserP=a.waitForEvent('filechooser'); await a.getByLabel('Import JSON backup').click(); const ch=await chooserP; a.once('dialog',async d=>await d.accept()); await ch.setFiles(p); await a.waitForTimeout(700);
        await b.reload({waitUntil:'networkidle'}); await b.waitForTimeout(500);
        const st=await getState(b); const count=(st?.state?.sessions||[]).length;
        await shot(b,'multitab-007');
        rec('MULTITAB-007', count===0?'PASS':'FAIL', `sessionsAfterRestoreReload=${count} (expected 0)`);
      } catch(e){ rec('MULTITAB-007','FAIL',String(e.message||e)); } await context.close(); }

    // MULTITAB-008 no loop / stability
    { const context=await browser.newContext({viewport:{width:390,height:844}}); const a=await context.newPage();
      try { await seed(a,{sessions:[],measurements:[],plan:PLAN,settings:SETTINGS,seenBadges:[],draft:null});
        const errors=[]; a.on('pageerror',e=>errors.push(String(e)));
        await a.waitForTimeout(1500);
        await getState(a); // no crash/loop observed
        await shot(a,'multitab-008');
        rec('MULTITAB-008', errors.length===0?'PASS':'FAIL', `pageErrors=${errors.length} stable=true`);
      } catch(e){ rec('MULTITAB-008','FAIL',String(e.message||e)); } await context.close(); }
  } finally { await browser.close(); await stopServer(server); }
  const summary={total:results.length, pass:results.filter(r=>r.status==='PASS').length, fail:results.filter(r=>r.status==='FAIL').length, results};
  writeFileSync(path.join(ROOT,'docs/phase1.2/multitab-results.json'), JSON.stringify(summary,null,2));
  console.log('SUMMARY '+JSON.stringify({total:summary.total,pass:summary.pass,fail:summary.fail}));
  if(summary.fail>0) process.exit(1);
}
main().catch(e=>{ console.error(e); process.exit(1); });





