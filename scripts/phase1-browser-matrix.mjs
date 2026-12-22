import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";
import path from "node:path";
const ROOT = process.cwd();
const SHOTS = path.join(ROOT, "docs/phase1.2/screenshots/browser");
mkdirSync(SHOTS, { recursive: true });
const BASE = "http://127.0.0.1:4179/";
const VIEWPORTS = [
  { name: "360x800", width: 360, height: 800 },
  { name: "390x844", width: 390, height: 844 },
  { name: "768x1024", width: 768, height: 1024 },
  { name: "1366x768", width: 1366, height: 768 },
];
const PLAN={goal:"general",level:"beginner",equipment:["bodyweight","dumbbells"],daysPerWeek:3,minutes:45,days:[{name:"Legs",rest:false,exerciseIds:["goblet-squat","dumbbell-rdl","walking-lunge"]},{name:"Push",rest:false,exerciseIds:["dumbbell-bench","push-up","dumbbell-shoulder-press"]},{name:"Pull",rest:false,exerciseIds:["one-arm-dumbbell-row","biceps-curl","plank"]},{name:"Rest",rest:true,exerciseIds:[]}]};
const SETTINGS={unit:"kg",weeklyGoal:3,restSeconds:90};
const BASE_STATE={sessions:[],measurements:[],plan:null,settings:SETTINGS,seenBadges:[],draft:null};
const results=[];
const rec=(id,viewport,status,detail,assertions=[])=>{ const r={id,viewport,status,detail,assertions}; results.push(r); console.log(`[${status}] ${id} @ ${viewport} :: ${detail}`); return r; };
async function startServer(){
  const child = spawn(process.execPath, ["scripts/with-app-env.mjs","node","node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4179","--strictPort"], { cwd: ROOT, env:{...process.env, DATABASE_URL:""}, stdio:["ignore","pipe","pipe"] });
  const deadline=Date.now()+90000; while(Date.now()<deadline){ try{ const r=await fetch(BASE); if(r.ok) break; } catch { /* not ready */ } await delay(500); }
  return child;
}
async function stopServer(child){ if(!child||child.exitCode!=null) return; if(process.platform==='win32') spawn('taskkill',['/pid',String(child.pid),'/T','/F'],{stdio:'ignore'}); else child.kill('SIGTERM'); await delay(800); }
async function fresh(page){ await page.goto(BASE,{waitUntil:'domcontentloaded'}); await page.evaluate(()=>{localStorage.clear(); sessionStorage.clear();}); await page.goto(BASE,{waitUntil:'networkidle'}); await page.waitForTimeout(400); }
async function shot(page,name){ await page.screenshot({path:path.join(SHOTS,`${name}.png`),fullPage:true}); }
async function tab(page,name){ await page.getByRole('button',{name,exact:true}).click(); await page.waitForTimeout(200); }
async function noOverflow(page){ const o=await page.evaluate(()=>{const e=document.documentElement; return e.scrollWidth-e.clientWidth;}); if(o>2) throw new Error('horizontal overflow '+o+'px'); }
async function getState(page){ return page.evaluate(()=>JSON.parse(localStorage.getItem('consistency.v1')||'null')); }
async function setState(page,state){ await page.evaluate((s)=>localStorage.setItem('consistency.v1',JSON.stringify({state:s,version:0})), state); }

async function main(){
  const server = await startServer();
  const browser = await chromium.launch({headless:true});
  try {
    for (const vp of VIEWPORTS) {
      // BROWSER-001
      { const context = await browser.newContext({viewport:vp}); const page=await context.newPage();
        try { await fresh(page); await page.getByText('Current streak').waitFor({timeout:10000}); for(const n of ['Home','Train','Progress','Library','You']) await tab(page,n); await tab(page,'Home'); await noOverflow(page); await shot(page,'001-'+vp.name); rec('BROWSER-001',vp.name,'PASS','loaded, 5 tabs navigable, no overflow',['renders','5 tabs','no overflow']); }
        catch(e){ await shot(page,'001-'+vp.name+'-fail').catch(()=>{}); rec('BROWSER-001',vp.name,'FAIL',String(e.message||e)); }
        await context.close(); }

      // BROWSER-002
      { const context = await browser.newContext({viewport:vp}); const page=await context.newPage();
        try { await fresh(page); await tab(page,'Train'); await page.getByRole('button',{name:'Build muscle'}).click(); await page.getByRole('button',{name:'beginner',exact:true}).click();
          for(const g of ['bodyweight','dumbbells','barbell','machines','bands']){ const btn=page.getByRole('button',{name:g,exact:true}); const p=await btn.getAttribute('aria-pressed'); const want=(g==='bodyweight'||g==='dumbbells'); if(want && p!=='true') await btn.click(); if(!want && p==='true') await btn.click(); }
          await page.getByLabel('Days per week').fill('3'); await page.getByLabel('Session length').selectOption('45'); await page.getByRole('button',{name:'Save plan'}).click(); await page.waitForTimeout(500);
          const st=await getState(page); const plan=st?.state?.plan; if(!plan) throw new Error('plan not saved');
          const ids=plan.days.flatMap(d=>d.exerciseIds); const bad=ids.filter(id=>['back-squat','front-squat','romanian-deadlift','conventional-deadlift','bench-press','overhead-press','barbell-row','barbell-curl','skull-crusher','close-grip-bench','good-morning','landmine-press','landmine-row','hip-thrust','lat-pulldown','leg-press','seated-cable-row','cable-fly','chest-press-machine','shoulder-press-machine','leg-extension','hamstring-curl','triceps-pushdown','face-pull','band-pull-apart'].includes(id));
          if(bad.length) throw new Error('equipment mismatch '+bad.join(','));
          await page.reload({waitUntil:'networkidle'}); await page.waitForTimeout(400); await tab(page,'Train'); await page.getByText('This week').waitFor();
          await shot(page,'002-'+vp.name); rec('BROWSER-002',vp.name,'PASS','plan saved '+ids.length+' exercises persisted',['plan saved','equipment respected','persisted']); }
        catch(e){ await shot(page,'002-'+vp.name+'-fail').catch(()=>{}); rec('BROWSER-002',vp.name,'FAIL',String(e.message||e)); }
        await context.close(); }

      // BROWSER-003
      { const context = await browser.newContext({viewport:vp}); const page=await context.newPage();
        try { await fresh(page); await tab(page,'Train'); await page.getByRole('button',{name:'General fitness'}).click(); await page.getByRole('button',{name:'beginner',exact:true}).click();
          for(const g of ['bodyweight','dumbbells','barbell','machines','bands']){ const btn=page.getByRole('button',{name:g,exact:true}); const p=await btn.getAttribute('aria-pressed'); if(g==='barbell' && p!=='true') await btn.click(); if(g!=='barbell' && p==='true') await btn.click(); }
          await page.getByLabel('Days per week').fill('3'); await page.getByLabel('Session length').selectOption('45'); await page.getByRole('button',{name:'Save plan'}).click(); await page.waitForTimeout(500);
          const st=await getState(page); const plan=st?.state?.plan; let ok=false; let detail='';
          const allowed=new Set(['back-squat','front-squat','romanian-deadlift','conventional-deadlift','bench-press','overhead-press','barbell-row','barbell-curl','skull-crusher','close-grip-bench','good-morning','landmine-press','landmine-row','hip-thrust']);
          if(plan){ const bad=plan.days.flatMap(d=>d.exerciseIds).filter(id=>!allowed.has(id)); ok=bad.length===0; detail=ok?('barbell-only plan '+plan.days.flatMap(d=>d.exerciseIds).length+' exercises'):('unsafe '+bad.join(',')); }
          else { const feedback=await page.getByText(/No plan was saved|could not be built|no beginner-safe/i).first().isVisible().catch(()=>false); ok=feedback; detail=feedback?'blocked with feedback':'no plan no feedback'; }
          await shot(page,'003-'+vp.name); rec('BROWSER-003',vp.name,ok?'PASS':'FAIL',detail,['restricted equipment','no unsafe fallback']); }
        catch(e){ await shot(page,'003-'+vp.name+'-fail').catch(()=>{}); rec('BROWSER-003',vp.name,'FAIL',String(e.message||e)); }
        await context.close(); }

      // BROWSER-004
      { const context = await browser.newContext({viewport:vp}); const page=await context.newPage();
        try { await fresh(page); await setState(page,{...BASE_STATE,plan:PLAN}); await page.goto(BASE,{waitUntil:'networkidle'}); await page.waitForTimeout(400); await tab(page,'Train'); await page.getByRole('button',{name:'Start',exact:true}).first().click();
          await page.getByRole('button',{name:'Finish workout'}).click(); await page.waitForTimeout(300);
          let st=await getState(page); const empty=(st?.state?.sessions||[]).length;
          const err=await page.getByText(/Add at least one working set|reps/i).first().isVisible().catch(()=>false);
          await page.getByLabel('Set 1 reps').first().fill('5.5'); await page.getByRole('button',{name:'Finish workout'}).click(); await page.waitForTimeout(200);
          st=await getState(page); const frac=(st?.state?.sessions||[]).length;
          await page.getByLabel('Set 1 type').first().selectOption('warmup'); await page.getByLabel('Set 1 reps').first().fill('8'); await page.getByRole('button',{name:'Finish workout'}).click(); await page.waitForTimeout(200);
          st=await getState(page); const warm=(st?.state?.sessions||[]).length;
          await shot(page,'004-'+vp.name); const ok=empty===0&&frac===0&&warm===0&&err; rec('BROWSER-004',vp.name,ok?'PASS':'FAIL',`empty=${empty} frac=${frac} warmup=${warm} error=${err}`,['empty blocked','fractional blocked','warmup-only blocked']); }
        catch(e){ await shot(page,'004-'+vp.name+'-fail').catch(()=>{}); rec('BROWSER-004',vp.name,'FAIL',String(e.message||e)); }
        await context.close(); }

      // BROWSER-005
      { const context = await browser.newContext({viewport:vp}); const page=await context.newPage();
        try { await fresh(page); await setState(page,{...BASE_STATE,plan:PLAN}); await page.goto(BASE,{waitUntil:'networkidle'}); await page.waitForTimeout(400); await tab(page,'Train'); await page.getByRole('button',{name:'Start',exact:true}).first().click();
          await page.getByLabel('Set 1 weight').first().fill('62.5'); await page.getByLabel('Set 1 reps').first().fill('8'); await page.getByRole('button',{name:'Add set'}).first().click(); await page.getByLabel('Set 2 reps').first().fill('7'); await page.getByLabel('Set 2 type').first().selectOption('warmup');
          await tab(page,'Home'); await tab(page,'Progress'); await tab(page,'Train');
          const v1=await page.getByLabel('Set 1 weight').first().inputValue(); const r1=await page.getByLabel('Set 1 reps').first().inputValue(); const r2=await page.getByLabel('Set 2 reps').first().inputValue(); const t2=await page.getByLabel('Set 2 type').first().inputValue();
          await shot(page,'005-'+vp.name); const ok=v1==='62.5'&&r1==='8'&&r2==='7'&&t2==='warmup'; rec('BROWSER-005',vp.name,ok?'PASS':'FAIL',`w=${v1} r1=${r1} r2=${r2} t2=${t2}`,['draft values preserved after tab nav']); }
        catch(e){ await shot(page,'005-'+vp.name+'-fail').catch(()=>{}); rec('BROWSER-005',vp.name,'FAIL',String(e.message||e)); }
        await context.close(); }

      // BROWSER-006
      { const context = await browser.newContext({viewport:vp}); const page=await context.newPage();
        try { await fresh(page); await setState(page,{...BASE_STATE,plan:PLAN,sessions:[{id:'hist1',date:new Date(2026,11,20,10,0,0).toISOString(),kind:'workout',title:'Old',exercises:[{exerciseId:'goblet-squat',sets:[{id:'s1',type:'working',weight:30,reps:8}]}]}]});
          await page.goto(BASE,{waitUntil:'networkidle'}); await page.waitForTimeout(400); await tab(page,'Train'); await page.getByRole('button',{name:'Start',exact:true}).first().click(); await page.getByLabel('Set 1 weight').first().fill('40'); await page.getByLabel('Set 1 reps').first().fill('10');
          await page.reload({waitUntil:'networkidle'}); await page.waitForTimeout(500); await tab(page,'Train');
          const v1=await page.getByLabel('Set 1 weight').first().inputValue();
          const page2=await context.newPage(); await page2.goto(BASE,{waitUntil:'networkidle'}); await page2.waitForTimeout(500); await tab(page2,'Train'); const v2=await page2.getByLabel('Set 1 weight').first().inputValue();
          const st=await getState(page2); const hist=(st?.state?.sessions||[]).some(s=>s.id==='hist1');
          await shot(page2,'006-'+vp.name); const ok=v1==='40'&&v2==='40'&&hist; rec('BROWSER-006',vp.name,ok?'PASS':'FAIL',`reload=${v1} reopen=${v2} hist=${hist}`,['reload recovery','reopen recovery','history preserved']); await page2.close(); }
        catch(e){ await shot(page,'006-'+vp.name+'-fail').catch(()=>{}); rec('BROWSER-006',vp.name,'FAIL',String(e.message||e)); }
        await context.close(); }

      // BROWSER-007
      { const context = await browser.newContext({viewport:vp}); const page=await context.newPage();
        try { await page.clock.install({time:new Date(2026,11,21,10,0,0)}); await fresh(page); await setState(page,{...BASE_STATE,plan:PLAN,settings:{...SETTINGS,restSeconds:90}}); await page.goto(BASE,{waitUntil:'networkidle'}); await page.waitForTimeout(400);
          await tab(page,'Train'); await page.getByRole('button',{name:'Start',exact:true}).first().click(); await page.getByRole('button',{name:'Rest 90s'}).first().click(); await page.getByRole('dialog',{name:'Rest timer'}).waitFor();
          await page.clock.fastForward(5000); await page.waitForTimeout(200); const t1=Number(await page.locator('.num.text-6xl').textContent());
          await page.getByRole('button',{name:'+30s'}).click(); await page.waitForTimeout(100); const t2=Number(await page.locator('.num.text-6xl').textContent());
          await page.reload({waitUntil:'networkidle'}); await page.waitForTimeout(500); await tab(page,'Train'); const visible=await page.getByRole('dialog',{name:'Rest timer'}).isVisible().catch(()=>false);
          const t3=visible?Number(await page.locator('.num.text-6xl').textContent()):null; if(visible) await page.getByRole('button',{name:'Skip'}).click(); await page.waitForTimeout(200); const gone=!(await page.getByRole('dialog',{name:'Rest timer'}).isVisible().catch(()=>false));
          await shot(page,'007-'+vp.name); const ok=t1<90&&t2>t1&&visible&&gone; rec('BROWSER-007',vp.name,ok?'PASS':'FAIL',`t1=${t1} t2=${t2} t3=${t3} visible=${visible} gone=${gone}`,['countdown','+30s','reload restore','skip']); }
        catch(e){ await shot(page,'007-'+vp.name+'-fail').catch(()=>{}); rec('BROWSER-007',vp.name,'FAIL',String(e.message||e)); }
        await context.close(); }

      // BROWSER-008
      { const context = await browser.newContext({viewport:vp}); const page=await context.newPage();
        try { await fresh(page); await setState(page,{...BASE_STATE,plan:PLAN}); await page.goto(BASE,{waitUntil:'networkidle'}); await page.waitForTimeout(400); await tab(page,'Train'); await page.getByRole('button',{name:'Start',exact:true}).first().click();
          await page.getByLabel('Set 1 weight').first().fill('40'); await page.getByLabel('Set 1 reps').first().fill('8'); await page.getByRole('button',{name:'Finish workout'}).click(); await page.waitForTimeout(700);
          let st=await getState(page); const count=(st?.state?.sessions||[]).length; const draftGone=!st?.state?.draft;
          const finishVisible=await page.getByRole('button',{name:'Finish workout'}).isVisible().catch(()=>false);
          await shot(page,'008-'+vp.name); const ok=count===1&&draftGone&&!finishVisible; rec('BROWSER-008',vp.name,ok?'PASS':'FAIL',`sessions=${count} draftGone=${draftGone} finishVisible=${finishVisible}`,['saved once','draft cleared','no double submit']); }
        catch(e){ await shot(page,'008-'+vp.name+'-fail').catch(()=>{}); rec('BROWSER-008',vp.name,'FAIL',String(e.message||e)); }
        await context.close(); }

      // BROWSER-009
      { const context = await browser.newContext({viewport:vp}); const page=await context.newPage();
        try { await fresh(page); await setState(page,{...BASE_STATE,plan:PLAN,settings:{...SETTINGS,unit:'kg'},sessions:[{id:'kg1',date:new Date(2026,11,20,10,0,0).toISOString(),kind:'workout',title:'Legs',exercises:[{exerciseId:'goblet-squat',sets:[{id:'a',type:'working',weight:50,reps:8}]}]}]});
          await page.goto(BASE,{waitUntil:'networkidle'}); await page.waitForTimeout(400); await tab(page,'Progress'); await page.getByRole('button',{name:'Switch units'}).click(); await page.waitForTimeout(200);
          await tab(page,'Train'); await page.getByRole('button',{name:'Start',exact:true}).first().click(); await page.waitForTimeout(300);
          const placeholder=await page.getByLabel('Set 1 weight').first().getAttribute('placeholder'); const inputVal=await page.getByLabel('Set 1 weight').first().inputValue(); const showsLb=placeholder==='110.2'||inputVal==='110.2';
          await page.getByLabel('Set 1 weight').first().fill('110.2'); await page.getByLabel('Set 1 reps').first().fill('8'); await page.getByRole('button',{name:'Finish workout'}).click(); await page.waitForTimeout(700);
          const st=await getState(page); const saved=(st?.state?.sessions||[]).find(s=>s.id!=='kg1'); const savedKg=saved?.exercises?.[0]?.sets?.[0]?.weight; const ok=showsLb && savedKg && Math.abs(savedKg-50)<0.2;
          await shot(page,'009-'+vp.name); rec('BROWSER-009',vp.name,ok?'PASS':'FAIL',`placeholder=${placeholder} input=${inputVal} savedKg=${savedKg}`,['lb display','canonical kg saved']); }
        catch(e){ await shot(page,'009-'+vp.name+'-fail').catch(()=>{}); rec('BROWSER-009',vp.name,'FAIL',String(e.message||e)); }
        await context.close(); }

      // BROWSER-010
      { const context = await browser.newContext({viewport:vp}); const page=await context.newPage();
        try { await fresh(page); await setState(page,{...BASE_STATE,plan:PLAN,sessions:[{id:'s1',date:new Date(2026,11,20,10,0,0).toISOString(),kind:'workout',title:'Legs',exercises:[{exerciseId:'goblet-squat',sets:[{id:'st1',type:'working',weight:40,reps:10}]}]}],measurements:[{id:'m1',date:new Date(2026,11,20,8,0,0).toISOString(),weightKg:80,bodyFat:20}],seenBadges:['first'],settings:SETTINGS});
          await page.goto(BASE,{waitUntil:'networkidle'}); await page.waitForTimeout(400); await tab(page,'You');
          const [download]=await Promise.all([page.waitForEvent('download'), page.getByRole('button',{name:'Export JSON'}).click()]); const dlPath=path.join(SHOTS,'backup-'+vp.name+'.json'); await download.saveAs(dlPath);
          const context2=await browser.newContext({viewport:vp}); const page2=await context2.newPage(); await fresh(page2); await tab(page2,'You');
          const chooserPromise=page2.waitForEvent('filechooser'); await page2.getByLabel('Import JSON backup').click(); const chooser=await chooserPromise; page2.once('dialog',async d=>await d.accept()); await chooser.setFiles(dlPath); await page2.waitForTimeout(700);
          const st2=await getState(page2); const okRestore=st2?.state?.sessions?.length===1 && st2?.state?.measurements?.length===1;
          const badPath=path.join(SHOTS,'bad-'+vp.name+'.json'); writeFileSync(badPath,'{nope'); const before=await getState(page2); const chooserP=page2.waitForEvent('filechooser'); await page2.getByLabel('Import JSON backup').click(); const ch=await chooserP; page2.once('dialog',async d=>await d.dismiss()); await ch.setFiles(badPath); await page2.waitForTimeout(400); const after=await getState(page2); const preserved=JSON.stringify(after?.state?.sessions)===JSON.stringify(before?.state?.sessions);
          await shot(page2,'010-'+vp.name); rec('BROWSER-010',vp.name,(okRestore&&preserved)?'PASS':'FAIL',`restore=${okRestore} badPreserved=${preserved}`,['export/import roundtrip','invalid backup rejected']); await context2.close(); }
        catch(e){ await shot(page,'010-'+vp.name+'-fail').catch(()=>{}); rec('BROWSER-010',vp.name,'FAIL',String(e.message||e)); }
        await context.close(); }

      // BROWSER-011
      { const context = await browser.newContext({viewport:vp, timezoneId:'Asia/Kolkata'}); const page=await context.newPage();
        try { await page.clock.install({time:new Date('2026-12-21T05:00:00+05:30')}); await fresh(page); await setState(page,{...BASE_STATE,plan:PLAN,settings:SETTINGS,sessions:[{id:'mon',date:'2026-12-20T23:30:00.000Z',kind:'workout',title:'Mon AM IST',exercises:[{exerciseId:'goblet-squat',sets:[{id:'a',type:'working',weight:40,reps:8}]}]},{id:'sun',date:'2026-12-20T18:29:00.000Z',kind:'workout',title:'Sun late IST',exercises:[{exerciseId:'goblet-squat',sets:[{id:'b',type:'working',weight:40,reps:8}]}]}]});
          await page.goto(BASE,{waitUntil:'networkidle'}); await page.waitForTimeout(500); await tab(page,'You'); const [download]=await Promise.all([page.waitForEvent('download'), page.getByRole('button',{name:'Export CSV'}).click()]); const csvPath=path.join(SHOTS,'timezone-'+vp.name+'.csv'); await download.saveAs(csvPath); const csv=await (await import('node:fs/promises')).readFile(csvPath,'utf8'); const ok=csv.includes('2026-12-21') && csv.includes('2026-12-20');
          await shot(page,'011-'+vp.name); rec('BROWSER-011',vp.name,ok?'PASS':'FAIL','localDates='+ok,['IST local dates in export']); }
        catch(e){ await shot(page,'011-'+vp.name+'-fail').catch(()=>{}); rec('BROWSER-011',vp.name,'FAIL',String(e.message||e)); }
        await context.close(); }

      // BROWSER-012
      { const context = await browser.newContext({viewport:vp}); const page=await context.newPage();
        try { await fresh(page); await setState(page,{...BASE_STATE,plan:PLAN}); await page.goto(BASE,{waitUntil:'networkidle'}); await page.waitForTimeout(800);
          await page.evaluate(async()=>{ if(!('serviceWorker' in navigator)) return; await navigator.serviceWorker.ready; if(!navigator.serviceWorker.controller){ await new Promise((resolve)=>{navigator.serviceWorker.addEventListener('controllerchange',()=>resolve(),{once:true}); setTimeout(resolve,3000);}); } });
          await page.reload({waitUntil:'networkidle'}); await page.waitForTimeout(800);
          const sw=await page.evaluate(async()=>{ if(!('serviceWorker' in navigator)) return {supported:false}; const reg=await navigator.serviceWorker.ready; return {supported:true,controlled:!!navigator.serviceWorker.controller,active:!!reg.active}; });
          await context.setOffline(true); await page.reload({waitUntil:'domcontentloaded'}).catch(()=>{}); await page.waitForTimeout(1500);
          const offlineLoaded=await page.getByText('Current streak').isVisible().catch(()=>false); let savedOffline=false; let persisted=false;
          if(offlineLoaded){ await tab(page,'Train'); await page.getByRole('button',{name:'Start',exact:true}).first().click(); await page.getByLabel('Set 1 weight').first().fill('30'); await page.getByLabel('Set 1 reps').first().fill('10'); await page.getByRole('button',{name:'Finish workout'}).click(); await page.waitForTimeout(700); const after=await getState(page); savedOffline=(after?.state?.sessions||[]).length>=1; await page.reload({waitUntil:'domcontentloaded'}).catch(()=>{}); await page.waitForTimeout(800); const afterReload=await getState(page); persisted=(afterReload?.state?.sessions||[]).length>=1; }
          await context.setOffline(false); await shot(page,'012-'+vp.name); const ok=offlineLoaded&&savedOffline&&persisted; rec('BROWSER-012',vp.name,ok?'PASS':'FAIL',`controlled=${sw.controlled} offlineLoaded=${offlineLoaded} saved=${savedOffline} persisted=${persisted}`,['offline reload','offline save','persisted']); }
        catch(e){ await shot(page,'012-'+vp.name+'-fail').catch(()=>{}); rec('BROWSER-012',vp.name,'FAIL',String(e.message||e)); }
        finally { await context.setOffline(false).catch(()=>{}); }
        await context.close(); }
    }
  } finally { await browser.close(); await stopServer(server); }
  const summary={total:results.length, pass:results.filter(r=>r.status==='PASS').length, fail:results.filter(r=>r.status==='FAIL').length, blocked:results.filter(r=>r.status==='BLOCKED').length, results};
  writeFileSync(path.join(ROOT,'docs/phase1.2/browser-matrix-results.json'), JSON.stringify(summary,null,2));
  console.log('SUMMARY '+JSON.stringify({total:summary.total,pass:summary.pass,fail:summary.fail,blocked:summary.blocked}));
  if(summary.fail>0) process.exit(1);
}
main().catch(e=>{ console.error(e); process.exit(1); });

