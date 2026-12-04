// Synthetic identities and Firebase only. Every non-local request is intercepted.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import {join,extname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {UPLOAD_MARKER} from '../shared/activities/u2-07/local-data.mjs';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=fileURLToPath(new URL('..',import.meta.url));
async function harness(t){
 const server=createServer(async(req,res)=>{try{
  const path=new URL(req.url,'http://127.0.0.1').pathname.replace(/^\/ybs-old\//,'').replace(/\/$/,'/index.html');
  let bytes=path==='assets/warmup.js'?'export function mountWarmup(){}':path==='assets/lock.js'?'':await readFile(join(root,path));
  if(extname(path)==='.html')bytes=bytes.toString().replace(/<link[^>]+https:\/\/fonts\.googleapis\.com[^>]*>/g,'');
  if(extname(path)==='.css')bytes=bytes.toString().replace(/^@import.*$/gm,'');
  res.setHeader('Content-Type',({'.html':'text/html; charset=utf-8','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.wav':'audio/wav'})[extname(path)]||'application/octet-stream');res.end(bytes);
 }catch{res.statusCode=404;res.end();}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>new Promise(r=>{server.closeAllConnections();server.close(r);}));
 const origin='http://127.0.0.1:'+server.address().port,browser=await chromium.launch({headless:true});t.after(()=>browser.close());
 async function open(width){
  const context=await browser.newContext({serviceWorkers:'block',viewport:{width,height:900},deviceScaleFactor:1});t.after(()=>context.close());
  // --unshare-net 沒有對外網卡時 Chromium 會回報離線；本套以本機 Firebase
  // mock 模擬可用服務，連線狀態也須明確控制，所有非本機請求仍由下方攔截。
  await context.addInitScript(()=>{
   window.__mockOnline=true;
   Object.defineProperty(navigator,'onLine',{get:()=>window.__mockOnline});
   window.__audioNodesSeen=0;
   new MutationObserver(records=>{
    for(const record of records)for(const node of record.addedNodes){
     if(node.nodeType===1)window.__audioNodesSeen+=(node.matches('audio')?1:0)+node.querySelectorAll('audio').length;
    }
   }).observe(document,{childList:true,subtree:true});
  });
  const wavRequests=[];context.on('request',request=>{if(/\.wav(?:[?#]|$)/i.test(request.url()))wavRequests.push(request.url());});
  t.after(()=>assert.deepEqual(wavRequests,[],'no WAV requests throughout the flow'));
  await context.route('**/*',async route=>{
   const url=new URL(route.request().url());
   if(url.origin==='https://www.gstatic.com'&&url.pathname.startsWith('/firebasejs/'))return route.fulfill({contentType:'text/javascript',body:url.pathname.endsWith('firebase-app-compat.js')?await readFile(join(root,'tools/dev/firebase-mock.js'),'utf8'):'// offline mock SDK'});
   return url.origin===origin?route.continue():route.abort();
  });
  const page=await context.newPage(),errors=[];page.setDefaultTimeout(10000);page.on('pageerror',e=>errors.push(e.message));t.after(()=>assert.deepEqual(errors,[]));
  await page.goto(origin+'/ybs-old/115-g9/u2-07/');await page.waitForFunction(()=>!!window.APP);return page;
 }
 return {open};
}
async function entryCard(page){
 assert.equal(await page.locator('#main').isVisible(),false);
 assert.equal(await page.locator('#rounds').isVisible(),false);
 assert.equal(await page.locator('#activity-subtitle').isVisible(),false);
 assert.equal(await page.locator('#activity-header .activity-week').isVisible(),false);
 assert.equal(await page.locator('#activity-header h1').isVisible(),false);
 assert.equal(await page.locator('#activity-header .header-back').isVisible(),true);
 assert.equal(await page.locator('#gate h1').innerText(),'第 15 週｜志工成果展：一起把資訊交付好');
}
async function login(page){
 await page.locator('#g-gbtn input[name=a]').fill('1100123');await page.locator('#g-gbtn input[name=p]').fill('CGJHa123456789');await page.locator('#g-gbtn button').click();await page.locator('#g-isme').waitFor({state:'visible'});await entryCard(page);await page.locator('#g-isme').click();await page.locator('#stage > *').first().waitFor();
}
async function correct(page){await page.evaluate(()=>{APP.handle.fill();document.querySelector('#b-send').onclick();});}
async function shot(page,name,width){
 assert.equal(await page.locator('audio').count(),0,'no audio player');
 assert.equal(await page.evaluate(()=>window.__audioNodesSeen),0,'no audio player at any earlier step');
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'no horizontal overflow');
 const dir=process.env.U207_SHOTS;if(dir){await mkdir(dir,{recursive:true});await page.screenshot({path:join(dir,`${name}-${width}.png`),fullPage:true});}
}
test('four local rounds: wrong, distinct confirmations, upload marker, refresh and identity change',async t=>{
 const {open}=await harness(t);
 for(const width of [360,1280]){
  const page=await open(width);await entryCard(page);await shot(page,'login',width);await login(page);assert.equal(await page.locator('#rounds').isVisible(),true);
  assert.equal(await page.locator('.u207-study > details').count(),6);await page.locator('.u207-study > details').first().locator('summary').click();
  const copy=await page.locator('.u207-study').innerText();assert.match(copy,/36～45 分個人/);assert.doesNotMatch(copy,/第 33 分|第33分|開始獨立後測/);await shot(page,'sources',width);
  await page.evaluate(()=>APP.load(0));const id=await page.evaluate(()=>APP.inst.id);
  await page.evaluate(()=>{APP.handle.fill();const s=document.querySelector('#stage select');s.value=[...s.options].find(o=>o.value&&o.value!==s.value).value;s.onchange();document.querySelector('#b-send').onclick();});
  await page.locator('.verdict.no').waitFor();assert.equal(await page.evaluate(()=>APP.inst.id),id);assert.equal(await page.evaluate(()=>__writes.length),0);await shot(page,'wrong',width);
  await page.locator('#b-hint').click();await page.locator('#b-hint').click();await page.locator('#b-demo').click();assert.match(await page.locator('#demo-content').innerText(),/另一份資料|名額加|5 加 2/);await shot(page,'hint-example',width);await page.locator('#b-demo-back').click();
  for(const round of [0,1,2,3]){
   if(round)await page.evaluate(r=>APP.load(r),round);
   assert.doesNotMatch(await page.locator('#stage').innerText(),/第 33 分|第33分|開始獨立後測/);
   const beforeWrites=await page.evaluate(()=>__writes.length);
   if(round===0){
    assert.equal(await page.locator('#stage .u207-reading-script').count(),2);
    assert.match(await page.locator('#stage').innerText(),/朗讀稿與中文對照/);
   }
   const first=await page.evaluate(()=>JSON.stringify(APP.inst));await correct(page);await page.locator('#b-next-group').waitFor();assert.equal(await page.evaluate(()=>__writes.length),beforeWrites);
   await page.evaluate(()=>document.querySelector('#b-send').onclick());assert.equal(await page.evaluate(()=>__writes.length),beforeWrites,'resubmission cannot earn second confirmation');
   await page.locator('#b-next-group').click();assert.notEqual(await page.evaluate(()=>JSON.stringify(APP.inst)),first);await correct(page);
   await page.waitForFunction(n=>__writes.length===n,beforeWrites+1);await page.locator('#sync.ok').waitFor();
   if(round===1){
    assert.equal(await page.locator('#rounds .passed').count(),2);
    assert.equal(await page.locator('#b-next').count(),0,'core completion does not lead into extensions');
    await page.getByRole('button',{name:'完成今天的任務',exact:true}).click();
    await page.getByText('今天的任務已結束',{exact:true}).waitFor();
    assert.match(await page.locator('#u207-completion').innerText(),/核心 2／2；整個活動 2／4/);
    assert.match(await page.locator('#u207-completion').innerText(),/另排時間|另節安排/);
    assert.equal(await page.locator('#stage').isVisible(),false);
    await shot(page,'core-two-of-four',width);
    await page.reload();await page.locator('#g-isme').click();
    assert.equal(await page.locator('#rounds .passed').count(),2);
    await page.getByRole('button',{name:'完成今天的任務',exact:true}).waitFor();
   }
  }
  const writes=await page.evaluate(()=>__writes);assert.equal(writes.every(([p,d])=>p.startsWith('ybsCourses/115-g9/attempts/U1_9_')&&d.activity===9&&d.app===UPLOAD_MARKER),true);
  await shot(page,'four-complete',width);
  await page.reload();await page.locator('#g-isme').click();assert.equal(await page.locator('#rounds .passed').count(),4);await shot(page,'restored',width);
  await page.locator('#account-toggle').click();await page.locator('#b-swap').click();await page.locator('#g-manual').click();await page.locator('#in-cls').fill('999');await page.locator('#in-seat').fill('2');await page.locator('#g-next').click();await page.locator('#g-go').click();assert.equal(await page.locator('#rounds .passed').count(),0);assert.equal(await page.locator('#stage select').evaluateAll(s=>s.every(x=>x.value==='')),true);
  await correct(page);await page.locator('#b-next-group').click();await correct(page);await page.waitForFunction(()=>__writes.some(([p])=>p.includes('/guestAttempts/')));assert.equal((await page.evaluate(()=>__writes.find(([p])=>p.includes('/guestAttempts/'))))[1].app,UPLOAD_MARKER);await shot(page,'guest',width);
  await page.close();
 }
});
test('historical local progress never exempts new release; existing old cloud row stays pending',async t=>{
 const {open}=await harness(t),page=await open(1280);
 await page.evaluate(()=>localStorage.setItem('it9:w9:917-5',JSON.stringify({mask:15,tries:[1,1,1,1,0,0],time:Date.now()})));
 await login(page);assert.equal(await page.locator('#rounds .passed').count(),0);
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('it9:w9:917-5')).mask),15,'historical progress remains intact');
 await page.evaluate(()=>__firebaseMock.documents.set('ybsCourses/115-g9/attempts/U1_9_0',{uid:'U1',activity:9,round:0,app:'ybs'}));
 await correct(page);await page.locator('#b-next-group').click();await correct(page);
 await page.waitForFunction(()=>document.querySelector('#sync').textContent.includes('舊版紀錄已存在'));
 assert.equal(await page.evaluate(()=>__writes.length),0);assert.equal(await page.evaluate(marker=>JSON.parse(sessionStorage.getItem('ybslab:fq:'+marker)).length,UPLOAD_MARKER),1);assert.equal(await page.evaluate(()=>__firebaseMock.documents.get('ybsCourses/115-g9/attempts/U1_9_0').app),'ybs');await shot(page,'version-conflict',1280);
 await page.locator('#account-toggle').click();await page.locator('#b-swap').click();
 assert.equal(await page.locator('#gate').isVisible(),false,'first logout click warns about pending work');
 await page.locator('#b-swap').click();await page.locator('#gate').waitFor();
 assert.equal(await page.evaluate(marker=>sessionStorage.getItem('ybslab:fq:'+marker),UPLOAD_MARKER),null,'explicit logout removes this release queue');
});
test('failed upload retains the versioned queue, retries, and recognizes same-version permission denial',async t=>{
 const {open}=await harness(t),page=await open(360);await login(page);
 await page.evaluate(()=>__firebaseMock.plan.push({code:'unavailable'}));
 await correct(page);await page.locator('#b-next-group').click();await correct(page);
 await page.locator('#b-retry').waitFor();assert.equal(await page.evaluate(()=>__writes.length),0);
 assert.equal(await page.evaluate(marker=>JSON.parse(sessionStorage.getItem('ybslab:fq:'+marker)).length,UPLOAD_MARKER),1);
 await page.locator('#b-retry').click();await page.locator('#sync.ok').waitFor();assert.equal(await page.evaluate(()=>__writes.length),1);
 // Older browsers without Web Locks still need an actual matching-version receipt.
 await page.evaluate(marker=>{
  Object.defineProperty(navigator,'locks',{value:undefined});
  __firebaseMock.documents.set('ybsCourses/115-g9/attempts/U1_9_1',{uid:'U1',activity:9,round:1,app:marker});
  __firebaseMock.plan.push({code:'permission-denied'});APP.load(1);
 },UPLOAD_MARKER);
 await correct(page);await page.locator('#b-next-group').click();await correct(page);await page.locator('#sync.ok').waitFor();
 assert.equal(await page.evaluate(marker=>JSON.parse(sessionStorage.getItem('ybslab:fq:'+marker)).length,UPLOAD_MARKER),0);
});
test('anonymous already-exists cannot confirm the version of an unreadable historical row',async t=>{
 const {open}=await harness(t),page=await open(360);
 await page.locator('#g-manual').click();await page.locator('#in-cls').fill('999');await page.locator('#in-seat').fill('3');await page.locator('#g-next').click();await page.locator('#g-go').click();
 await page.evaluate(()=>__firebaseMock.plan.push({code:'already-exists'}));
 await correct(page);await page.locator('#b-next-group').click();await correct(page);
 await page.locator('#b-retry').waitFor();assert.equal(await page.evaluate(()=>__writes.length),0);assert.equal(await page.evaluate(()=>YBS.hasPending()),true);
 await page.locator('#b-retry').click();await page.locator('#sync.ok').waitFor();assert.equal(await page.evaluate(()=>__writes.length),1);
});
test('anonymous offline completion keeps its queue until an online event uploads exactly once',async t=>{
 const {open}=await harness(t),page=await open(360);
 await page.locator('#g-manual').click();await page.locator('#in-cls').fill('999');await page.locator('#in-seat').fill('4');await page.locator('#g-next').click();await page.locator('#g-go').click();
 await page.evaluate(()=>{window.__mockOnline=false;window.dispatchEvent(new Event('offline'));});
 assert.equal(await page.evaluate(()=>navigator.onLine),false);
 await correct(page);await page.locator('#b-next-group').click();await correct(page);
 await page.locator('#b-retry').waitFor();
 assert.equal(await page.locator('#rounds .passed').count(),1,'offline completion still earns local progress');
 assert.equal(await page.evaluate(()=>__firebaseMock.attempts.length),0,'offline does not try a write');
 assert.equal(await page.evaluate(()=>YBS.hasPending()),true);
 const queued=await page.evaluate(marker=>JSON.parse(localStorage.getItem('ybslab:guest:'+marker+':115-g9')),UPLOAD_MARKER);
 assert.equal(queued.queue.length,1);assert.equal(queued.receipts.length,0);
 assert.equal(await page.locator('#sync.ok').count(),0,'pending must not look uploaded');
 await page.evaluate(()=>{window.__mockOnline=true;window.dispatchEvent(new Event('online'));});
 await page.locator('#sync.ok').waitFor();
 assert.equal(await page.evaluate(()=>YBS.hasPending()),false);
 const completed=await page.evaluate(marker=>JSON.parse(localStorage.getItem('ybslab:guest:'+marker+':115-g9')),UPLOAD_MARKER);
 assert.equal(completed.queue.length,0);assert.equal(completed.receipts.length,1);
 assert.equal(await page.evaluate(()=>__writes.length),1);
 const [path,data]=await page.evaluate(()=>__writes[0]);
 assert.match(path,/^ybsCourses\/115-g9\/guestAttempts\/guest\d+_9_0$/);
 assert.equal(data.app,UPLOAD_MARKER);assert.equal(data.cls,'999');assert.equal(data.seat,4);assert.equal(data.verified,false);
 await page.evaluate(async()=>{window.dispatchEvent(new Event('online'));await YBS.retry();});
 assert.equal(await page.evaluate(()=>__firebaseMock.attempts.length),1,'online and retry cannot duplicate the upload');
});


test('u207 card: confirmation, not-me, guest and synthetic teacher retain their entry flows',async t=>{
 const {open}=await harness(t);
 for(const width of [360,1280]){
  const page=await open(width);await entryCard(page);
  const confirm=async()=>{
   await page.locator('#g-gbtn input[name=a]').fill('1100123');await page.locator('#g-gbtn input[name=p]').fill('CGJHa123456789');await page.locator('#g-gbtn button').click();await page.locator('#g-isme').waitFor({state:'visible'});await entryCard(page);
  };
  await confirm();assert.equal(await page.locator('#g-whotext').innerText(),'917 班 5 號，準備好開始了嗎？');assert.equal(await page.locator('#account-name').innerText(),'917 班 5 號');assert.equal(await page.locator('#account-name').isVisible(),true);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  if(process.env.U207CARD_SHOTS){await mkdir(process.env.U207CARD_SHOTS,{recursive:true});await page.screenshot({path:join(process.env.U207CARD_SHOTS,`old-before-${width}.png`),fullPage:true});}
  await page.locator('#g-notme').click();await page.locator('#g-gbtn input[name=a]').waitFor({state:'visible'});await entryCard(page);
  await confirm();await page.locator('#g-isme').click();assert.equal(await page.locator('#rounds').isVisible(),true);
  await page.locator('#account-toggle').click();await page.locator('#b-swap').click();await page.locator('#g-manual').click();await page.locator('#in-cls').fill('999');await page.locator('#in-seat').fill('2');await page.locator('#g-next').click();await entryCard(page);await page.locator('#g-go').click();assert.equal(await page.locator('#rounds').isVisible(),true);
  await page.locator('#account-toggle').click();await page.locator('#b-swap').click();await entryCard(page);
  await page.evaluate(()=>{TEACHER.check=async value=>value==='synthetic-only';});await page.locator('#t-open').click();await page.locator('#in-tcode').fill('synthetic-only');await page.locator('#t-go').click();await page.locator('#tbar').waitFor({state:'visible'});assert.equal(await page.locator('#rounds').isVisible(),true);
  await page.locator('#account-toggle').click();await page.locator('#b-swap').click();await entryCard(page);
 }
});
