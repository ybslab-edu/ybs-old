// F1 parity flow applied to installed files under /ybs-old/, with zero pixel tolerance.
// Synthetic identity boundaries only; every external request is aborted.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir,mkdtemp,writeFile} from 'node:fs/promises';
import {join,extname} from 'node:path';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {tmpdir} from 'node:os';
import {createHash} from 'node:crypto';
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const root=fileURLToPath(new URL('..',import.meta.url));
const baseline=path=>execFileSync('git',['-C',root,'show','a38519a:'+path],{maxBuffer:8*1024*1024});
import {SheetModel as Q} from '../shared/activities/u2-06/generator-check.mjs';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
async function harness(t,{cloud=false,fixedSite=null}={}){
 const output=root;
 const server=createServer(async(req,res)=>{try{
  const path=new URL(req.url,'http://127.0.0.1').pathname;
  if(path.endsWith('/assets/warmup.js')){res.setHeader('Content-Type','text/javascript');return res.end('export function mountWarmup(){}');}
  let bytes;
  const name=path.split('/').at(-1);
  if(name==='teacher.js')bytes=(await readFile(join(root,'assets/teacher.js'),'utf8')).replace(/async function check\(code\) \{[\s\S]*?\n  \}/,'async function check(){return true;}');
  else if(name==='login.js'&&!cloud)bytes='';
  else if(name==='activities.js'&&!cloud)bytes='const ACTIVITIES=[];';
  else if(name==='xp.js')bytes=(cloud?(path.startsWith('/baseline/')?baseline('assets/xp.js'):await readFile(join(root,'assets/xp.js'))).toString():'')+'\nwindow.syntheticXPReady=true;';
  else if(name==='lock.js'||['fullrev-config.js','curriculum.js'].includes(name)&&!cloud)bytes='';
  else {const file=cloud?path.replace(/^\/ybs-old\//,''):path.replace(/^\/(?:baseline|old)\/ybs-old\//,'');bytes=(fixedSite==='baseline'||path.startsWith('/baseline/'))?baseline(file):await readFile(join(root,file));}
  if(extname(path)==='.html')bytes=bytes.toString().replace(/<link[^>]+https:\/\/fonts\.googleapis\.com[^>]*>/g,'');
  if(extname(path)==='.css')bytes=bytes.toString().replace(/^@import.*$/gm,'');
  res.setHeader('Content-Type',({'.html':'text/html; charset=utf-8','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css'})[extname(path)]||'text/plain');res.end(bytes);
 }catch{res.statusCode=404;res.end();}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>new Promise(r=>{server.closeAllConnections();server.close(r);}));
 const base='http://127.0.0.1:'+server.address().port,browser=await chromium.launch({headless:true});t.after(()=>browser.close());
 async function open(site,width=1280,dir='u2-06'){
  const context=await browser.newContext({serviceWorkers:'block',deviceScaleFactor:1,viewport:{width,height:({360:800,768:1024,1280:900})[width]},reducedMotion:'reduce'});t.after(()=>context.close());
  await context.route('**/*',async route=>{const url=new URL(route.request().url());
   if(cloud&&url.origin==='https://www.gstatic.com'&&url.pathname.startsWith('/firebasejs/'))return route.fulfill({contentType:'text/javascript',body:url.pathname.endsWith('firebase-app-compat.js')?await readFile(join(root,'tools/dev/firebase-mock.js'),'utf8'):'// mock SDK'});
   return url.origin===base?route.continue():route.abort();
  });
  const page=await context.newPage(),errors=[];page.setDefaultTimeout(5000);page.on('pageerror',e=>errors.push(e.message));t.after(()=>assert.deepEqual(errors,[]));
  await page.clock.setFixedTime(new Date('2026-11-30T12:00:00+08:00'));
  await page.goto(base+(cloud?'':'/'+site)+'/ybs-old/115-g9/'+dir+'/index.html',{timeout:30000});
  await page.addStyleTag({content:'*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}html{scroll-behavior:auto!important}'});
  await page.waitForFunction(()=>window.syntheticXPReady===true);
  if(cloud){
   if(fixedSite==='old'&&dir==='u2-06'){
    assert.equal(await page.locator('#activity-header').isVisible(),false);
    assert.equal(await page.locator('#gate > a').getAttribute('href'),'../../');
    assert.equal(await page.locator('#gate > h1').innerText(),'第 14 週｜志工回覆整理所');
    await loginCardShot(page,'logged-out',width);
   }
   await page.locator('#g-gbtn input[name=a]').fill('1100123');await page.locator('#g-gbtn input[name=p]').fill('CGJHa123456789');await page.locator('#g-gbtn button').click();
   await page.locator('#g-whobtns').waitFor({state:'visible'});await page.locator('#g-isme').click();await page.locator('#stage > *').first().waitFor();if(fixedSite==='old'&&dir==='u2-06'){assert.equal(await page.locator('#activity-header').isVisible(),true);await loginCardShot(page,'student',width);}return page;
  }
  await page.locator('#in-cls').fill('999');await page.locator('#in-seat').fill('1');await page.locator('#g-next').click();await page.locator('#g-go').click();await page.locator('#stage > *').first().waitFor();return page;
 }
 return {open,browser,base,output};
}
async function load(page,round,seed=7){const i=Q.generate(round,seed);await page.evaluate(({i,round})=>{APP.rounds[round].gen=()=>structuredClone(i);APP.load(round);},{i,round});return i;}
async function state(page){return page.evaluate(()=>{
 const body=document.body.cloneNode(true);body.querySelectorAll('script').forEach(el=>el.remove());
 // 僅正規化核准的登入文案與返回鈕差異；登入功能另有專項驗證。
 const manual=body.querySelector('#g-manual');if(manual)manual.textContent='訪客登入';
 const back=body.querySelector('#gate > a');if(back){back.previousSibling?.remove();back.remove();}
 // Inline bootstrapping leaves one trailing parser newline; module bootstrap
 // runs after parsing. Ignore only outer body formatting whitespace.
 return {body:body.innerHTML.trim(),
 task:document.querySelector('#task-instructions').outerHTML,
 work:document.querySelector('#original-work').outerHTML,
 hint:document.querySelector('#hint-ladder').outerHTML,
 rounds:document.querySelector('#rounds').outerHTML,
 controls:[...document.querySelectorAll('#main input,#main select')].map(e=>[e.id,e.value,e.checked,e.disabled]),
 focus:document.activeElement?.id,scroll:scrollY,answer:APP.handle.get()
};});}
async function same(a,b){const x=await state(a),y=await state(b);const different=Object.keys(x).filter(k=>JSON.stringify(x[k])!==JSON.stringify(y[k]));assert.equal(different.length,0,'differing state fields: '+different.join(','));}
// Settle fonts and geometry before any capture, including offscreen sticky cells.
async function settleLayout(page){
 await page.evaluate(async()=>{
  await document.fonts.ready;
  await Promise.all([...document.images].map(image=>image.decode().catch(()=>{})));
  let previous='',stable=0;
  for(let frame=0;frame<120;frame++){
   await new Promise(resolve=>requestAnimationFrame(resolve));
   const current=JSON.stringify([scrollX,scrollY,document.documentElement.scrollWidth,document.documentElement.scrollHeight,
    ...[...document.querySelectorAll('body *')].map(el=>{const r=el.getBoundingClientRect();return [r.x,r.y,r.width,r.height];})]);
   stable=current===previous?stable+1:0;
   if(stable===4)return;
   previous=current;
  }
  throw Error('layout must settle before screenshots');
 });
}
const screenshotOptions={timeout:30000,animations:'disabled',caret:'hide',scale:'css'};
// Independent page stability never retries a failed cross-site comparison.
async function stableShot(page,options){
 await settleLayout(page);
 let previous=await page.screenshot({...screenshotOptions,...options});
 for(let captures=2;captures<=4;captures++){
  const current=await page.screenshot({...screenshotOptions,...options});
  if(current.equals(previous))return {bytes:current,captures};
  previous=current;
 }
 assert.fail('screenshot must stabilize independently within four captures');
}
test('installed /ybs-old/ equals a38519a in DOM, controls, feedback, hints/demo, focus, scroll and two groups',async t=>{
 const h=await harness(t);
 const shots=process.env.OLDO1_SHOTS||await mkdtemp(join(tmpdir(),'oldo1-shots-')),evidence=[];
 async function capture(a,b,width,round,phase){
  await a.mouse.move(0,0);await b.mouse.move(0,0);
  for(const page of [a,b])await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  await same(a,b);
  const dir=join(shots,`${width}px`);await mkdir(dir,{recursive:true});
  const prefix=`round-${round+1}-${phase}`;
  const baseline=await stableShot(a,{fullPage:true}),candidate=await stableShot(b,{fullPage:true});
  const left=baseline.bytes,right=candidate.bytes;
  await writeFile(join(dir,prefix+'-baseline.png'),left);await writeFile(join(dir,prefix+'-candidate.png'),right);
  assert.equal(right.equals(left),true,prefix+' full-page PNG bytes must match');
  const baselineViewport=await stableShot(a,{}),candidateViewport=await stableShot(b,{}),lv=baselineViewport.bytes,rv=candidateViewport.bytes;
  await writeFile(join(dir,prefix+'-baseline-viewport.png'),lv);await writeFile(join(dir,prefix+'-candidate-viewport.png'),rv);
  assert.equal(rv.equals(lv),true,prefix+' viewport PNG bytes must match');
  await same(a,b);
  const snapshot=await state(b);evidence.push({width,round:round+1,phase,focus:snapshot.focus,scroll:snapshot.scroll,stateDigest:digest(JSON.stringify(snapshot)),baseline:digest(left),candidate:digest(right),baselineViewport:digest(lv),candidateViewport:digest(rv),stableFrames:{baseline:baseline.captures,candidate:candidate.captures,baselineViewport:baselineViewport.captures,candidateViewport:candidateViewport.captures}});
  const side=await h.browser.newPage({viewport:{width:width*2,height:900}});
  await side.setContent(`<body style="margin:0;display:flex;align-items:flex-start"><img alt="a38519a" width="${width}" src="data:image/png;base64,${left.toString('base64')}"><img alt="installed" width="${width}" src="data:image/png;base64,${right.toString('base64')}">`);
  await side.locator('img').evaluateAll(images=>Promise.all(images.map(i=>i.decode())));
  await side.screenshot({timeout:30000,path:join(dir,prefix+'-side-by-side.png'),fullPage:true});await side.close();
 }

 for(const width of [360,768,1280]){
  const a=await h.open('baseline',width),b=await h.open('old',width);
  for(const round of [3,0,2,1]){
   const i=await load(a,round);await load(b,round);await a.evaluate(()=>scrollTo(0,0));await b.evaluate(()=>scrollTo(0,0));await same(a,b);
   assert.equal(await b.locator('#rounds button:disabled').count(),0);
   await capture(a,b,width,round,'initial');
   // A complete but incorrect submission retains the original instance and gives the same first branch.
   for(const page of [a,b])await page.evaluate(round=>{APP.handle.fill();
    const el=document.querySelector(['#flow','#format-range','[data-column="0"]','#percent'][round]);
    if(round===2){el.checked=true;el.onchange();document.querySelector('#dedup-run').click();}
    else{el.value=round===3?'99':round===1?el.options[2].value:'';if(round===3)el.oninput();else if(el.onchange)el.onchange();if(round===1)document.querySelector('#format-apply').click();}
    // Incomplete selections are checked by direct submit as well as the normal ready gate.
    document.querySelector('#b-send').onclick();
   },round);
   await a.locator('.verdict.no').waitFor();await b.locator('.verdict.no').waitFor();await same(a,b);await capture(a,b,width,round,'wrong');
   // Hint example uses a deterministic distinct material instance.
   const example=Q.generate(round,13);
   for(const page of [a,b])await page.evaluate(({round,example})=>{APP.rounds[round].gen=()=>structuredClone(example);document.querySelector('#b-hint').click();document.querySelector('#b-hint').click();},{round,example});
   await a.locator('#b-demo').click();await b.locator('#b-demo').click();await same(a,b);await capture(a,b,width,round,'demo');
   assert.deepEqual(await b.evaluate(()=>APP.handle.get()),await a.evaluate(()=>APP.handle.get()));
   await a.locator('#b-demo-back').click();await b.locator('#b-demo-back').click();await same(a,b);await capture(a,b,width,round,'return');
   for(const page of [a,b])await page.evaluate(()=>{APP.handle.fill();document.querySelector('#b-send').onclick();});
   await a.locator('#b-next-group').waitFor();await b.locator('#b-next-group').waitFor();await same(a,b);await capture(a,b,width,round,'first-success');
   for(const page of [a,b])await page.locator('#b-next-group').click();
   await capture(a,b,width,round,'next-group');
   for(const page of [a,b]){await page.evaluate(()=>{APP.handle.fill();document.querySelector('#b-send').onclick();});}
   await a.locator('.verdict.ok').waitFor();await b.locator('.verdict.ok').waitFor();await same(a,b);await capture(a,b,width,round,'completed');
   assert.notDeepEqual(await b.evaluate(()=>APP.inst.rows),i.rows);
  }
  await a.close();await b.close();
 }
 await writeFile(join(shots,'u206-evidence.json'),JSON.stringify({baseline:'a38519a30a15e774046b73b2641290dbfdeced6d',sourceCommit:'18f63397135b713a6f4442db1454239656328a92',deviceScaleFactor:1,animations:'disabled',caret:'hide',viewports:[[360,800],[768,1024],[1280,900]],pairs:evidence},null,2)+'\n');
 console.log('behavioral parity: 3 widths × 4 rounds × initial/wrong/demo/return/next/completed; no DOM/control/focus/scroll differences');
});


test('three other activities retain exact DOM, behavior and pixels at three widths',async t=>{
 const h=await harness(t);
 for(const width of [360,768,1280])for(const dir of ['u2-04','u2-05','u2-07']){
  const a=await h.open('baseline',width,dir),b=await h.open('old',width,dir);
  for(const page of [a,b])await page.evaluate(()=>{
   let seed=7;const rnd=()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return(seed>>>0)/4294967296;};
   const gen=APP.rounds[0].gen;const instance=gen(rnd);APP.rounds[0].gen=()=>structuredClone(instance);APP.load(0);scrollTo(0,0);
  });
  await same(a,b);
  await a.mouse.move(0,0);await b.mouse.move(0,0);
  const left=(await stableShot(a,{fullPage:true})).bytes,right=(await stableShot(b,{fullPage:true})).bytes;
  assert.equal(right.equals(left),true,dir+' initial full-page PNG must match');
  if(process.env.OLDO1_SHOTS){
   const {writeFile}=await import('node:fs/promises'),out=join(process.env.OLDO1_SHOTS,'other-pages');await mkdir(out,{recursive:true});
   await writeFile(join(out,`${dir}-${width}-baseline.png`),left);await writeFile(join(out,`${dir}-${width}-candidate.png`),right);
  }
  for(const page of [a,b])await page.evaluate(async()=>{APP.handle.fill();await document.querySelector('#b-send').onclick();});
  await same(a,b);assert.equal((await stableShot(b,{fullPage:true})).bytes.equals((await stableShot(a,{fullPage:true})).bytes),true,dir+' submitted pixels must match');
  await a.close();await b.close();
 }
 console.log('other activities: u2-04/u2-05/u2-07 × 360/768/1280px; initial/submission state and pixels identical');
});

test('real legacy login/upload/XP remain equivalent with offline Firebase mock',async t=>{
 const old=await harness(t,{cloud:true,fixedSite:'baseline'}),installed=await harness(t,{cloud:true,fixedSite:'old'});
 const a=await old.open('baseline',1280),b=await installed.open('old',1280);
 for(const round of [3,0,2,1]){
  for(let slot=0;slot<2;slot++){
   for(const page of [a,b]){
    const instance=Q.generate(round,slot===0?7:13);
    if(slot===0)await load(page,round);
    else {await page.evaluate(({round,instance})=>{APP.rounds[round].gen=()=>structuredClone(instance);},{round,instance});await page.locator('#b-next-group').click();}
    await page.evaluate(async()=>{APP.handle.fill();await document.querySelector('#b-send').onclick();});
   }
   if(slot===0){for(const page of [a,b])await page.locator('#b-next-group').waitFor();}
   else {const count=[3,0,2,1].indexOf(round)+1;for(const page of [a,b])await page.waitForFunction(n=>__writes.length===n,count);}
  }
 }
 for(const page of [a,b])await page.waitForFunction(()=>__writes.length===4&&document.querySelector('#sync').textContent.includes('已上傳給老師'));
 const snapshot=page=>page.evaluate(()=>({writes:__writes,queue:sessionStorage.getItem('ybslab:fq'),progress:JSON.parse(localStorage.getItem('it9:w8:917-5:sheet-v2')),xp:document.querySelector('#xp-total').textContent,rounds:document.querySelectorAll('#rounds .passed').length}));
 const left=await snapshot(a),right=await snapshot(b);
 assert.equal(JSON.stringify(right),JSON.stringify(left),'mock records, local progress, upload queue and XP must match');
 assert.equal(right.writes.length,4);assert.equal(right.rounds,4);assert.equal(right.progress.mask,15);
 assert.equal(right.writes.every(([,data])=>data.activity===8&&data.termWeek===14&&data.uid==='U1'),true);
 console.log('real legacy login + 4 round uploads + local progress + XP match baseline; mock Firebase only');
});

async function loginCardShot(page,state,width){
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'no horizontal scrolling');
 const dir=process.env.YBS_LOGINCARD_SHOTS;
 if(dir){await mkdir(dir,{recursive:true});await page.screenshot({path:join(dir,`old-${state}-${width}.png`),fullPage:true});}
}
test('u2-06 login card hides chrome and restores it for student, guest and teacher',async t=>{
 const h=await harness(t,{cloud:true,fixedSite:'old'});
 for(const width of [360,1280]){
  const page=await h.open('old',width);
  await page.locator('#account-toggle').click();await page.locator('#b-swap').click();
  await page.locator('#gate').waitFor();assert.equal(await page.locator('#activity-header').isVisible(),false);
  await page.locator('#g-manual').click();await page.locator('#in-cls').fill('999');await page.locator('#in-seat').fill('1');
  await page.locator('#g-next').click();await page.locator('#g-go').click();
  assert.equal(await page.locator('#activity-header').isVisible(),true);await loginCardShot(page,'guest',width);
  await page.locator('#account-toggle').click();await page.locator('#b-swap').click();await page.locator('#gate').waitFor();
  await page.evaluate(()=>{TEACHER.check=async()=>true;});await page.locator('#t-open').click();await page.locator('#in-tcode').fill('synthetic-teacher');await page.locator('#t-go').click();
  await page.locator('#tbar').waitFor();assert.equal(await page.locator('#activity-header').isVisible(),true);await loginCardShot(page,'teacher',width);
  assert.equal(await page.evaluate(()=>TEACHER.remembered()),true);
  await page.reload();await page.locator('#tbar').waitFor();
  assert.equal(await page.locator('#activity-header').isVisible(),true);
  assert.equal(await page.locator('#rounds').isVisible(),true);
  await page.locator('#account-toggle').click();await page.locator('#b-swap').click();
  await page.locator('#gate').waitFor();assert.equal(await page.locator('#activity-header').isVisible(),false);
  assert.equal(await page.evaluate(()=>TEACHER.remembered()),false);
  await page.reload();await page.locator('#g-gbtn input[name=a]').waitFor();
  assert.equal(await page.locator('#activity-header').isVisible(),false);
  assert.equal(await page.locator('#tbar').isVisible(),false);
  assert.equal(await page.locator('#g-manual').innerText(),'訪客登入');
  assert.equal(await page.locator('#g-manual').evaluate(el=>!!(el.compareDocumentPosition(document.querySelector('#t-open'))&Node.DOCUMENT_POSITION_FOLLOWING)),true);
 }
});
