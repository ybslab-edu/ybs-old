// 真實 login／shell／XP 與瀏覽器 DOM；僅 Firebase I/O、60 秒時鐘替換成本機合成資料。
import {test, before, after} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {sessionFirebase} from './fixtures/login-session.mjs';
import {previewBase} from './fixtures/preview-site.mjs';
const {chromium} = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
let browser, server, base;
const html = `<!doctype html><meta charset="utf-8"><body><script>
const YBS_FULLREV_CONFIG={enabled:false};
const timers=[];
window.setInterval=(fn,ms)=>{if(ms!==60000)throw Error('unexpected timer');timers.push(fn)};
const TEACHER={remembered:()=>false,remember(){}};
const ACTIVITIES=[1,2].map(week=>({course:'115-g9',week,codes:['資S-IV-1'],rounds:['甲','乙','丙','丁']}));
const activityOpenAt=()=>Date.now()-864e5,isActivityOpen=()=>true;
document.cookie='ybslab_browser=1; path=/';
localStorage.setItem('mock:session-user',JSON.stringify({uid:'session-one',email:'cgjh9990001@ybslab-edu.github.io',isAnonymous:false,providerData:[{providerId:'password'}]}));
${sessionFirebase}
const mock=window.__sessionMock,db=firebase.apps[0].firestore();
const control={fail:false,cache:false,queries:[]};
const records=[0,1,2,3].map(round=>({uid:'session-one',activity:1,round,passedAt:Date.now()}));
firebase.firestore.FieldValue.serverTimestamp=()=>Date.now();
db.collection=path=>({where(field,op,uid){
  if(path!=='ybsCourses/115-g9/attempts'||field!=='uid'||op!=='=='||uid!==mock.auth.currentUser.uid)throw Error('unexpected query');
  return {async get(){control.queries.push(uid);if(control.fail)throw Error('synthetic offline');
    return {metadata:{fromCache:control.cache},docs:records.filter(r=>r.uid===uid).map(data=>({data:()=>data}))};
  }};
}});
const doc=db.doc;
db.doc=path=>{const ref=doc(path);return {...ref,async set(data){await ref.set(data);records.push({...data})}}};
window.tick=()=>{for(const fn of timers)fn()};
</script><script src="/ybs-old/assets/login.js"></script><script src="/ybs-old/assets/shell.js"></script><script>
let n=0;const APP=SHELL({course:'115-g9',week:2,title:'合成刷新測試',rounds:[0,1,2,3].map(i=>({name:'關'+i,lv:1,gen:()=>({n:++n}),view:()=>({get:()=>null}),check:()=>true}))});
window.pass=()=>{APP.load(0);document.getElementById('b-send').click();document.getElementById('b-next-group').click();document.getElementById('b-send').click()};
</script>`;
before(async () => {
  server = createServer(async (req, res) => {
    const path = new URL(req.url, 'http://localhost').pathname;
    if (path === '/115-g9/u2-06/') return res.writeHead(200, {'Content-Type':'text/html; charset=utf-8'}).end(html);
    if (!['/assets/login.js','/assets/shell.js','/assets/xp.js'].includes(path)) return res.writeHead(404).end();
    res.writeHead(200, {'Content-Type':'text/javascript; charset=utf-8'}).end(await readFile(new URL('..' + path, import.meta.url)));
  });
  base = await previewBase(server, {external:false});
  browser = await chromium.launch({headless:true});
});
after(async () => { await browser?.close(); if (server?.listening) await new Promise(resolve => server.close(resolve)); });
async function open(t) {
  const page = await browser.newPage(); t.after(() => page.close());
  await page.route('**/*', route => {
    const url = route.request().url();
    if (url.startsWith(base + '/')) return route.continue();
    if (url.startsWith('https://www.gstatic.com/firebasejs/10.14.1/')) return route.fulfill({contentType:'text/javascript',body:'// offline SDK already injected'});
    return route.abort();
  });
  await page.goto(base + '/115-g9/u2-06/');
  await page.click('#g-isme');
  await page.waitForFunction(() => document.getElementById('xp-total').textContent === '80 XP');
  return page;
}
// evaluate 後再跨一個瀏覽器工作，讓真正 flush／refresh 的 Promise 全部完成。
async function flush(page, online = false) {
  await page.evaluate(online => online ? dispatchEvent(new Event('online')) : tick(), online);
  await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 0)));
}
for (const cache of [false, true]) test(`真實 tick／online：寫入後 XP ${cache ? '僅快取' : '失敗'}可補讀，最多 5 次且換帳號隔離`, async t => {
  const page = await open(t);
  await flush(page);
  assert.equal(await page.evaluate(() => control.queries.length), 1);
  await page.evaluate(cache => {control.fail=!cache;control.cache=cache;pass()}, cache);
  await page.waitForFunction(() => control.queries.length === 2);
  assert.equal(await page.evaluate(() => mock.writes.length), 1);
  assert.equal(await page.evaluate(() => YBS.hasPending()), false);
  assert.equal(await page.locator('#xp-total').textContent(), '80 XP');
  await page.evaluate(() => {control.fail=false;control.cache=false});
  await flush(page);
  assert.equal(await page.locator('#xp-total').textContent(), '95 XP');
  assert.equal(await page.evaluate(() => control.queries.length), 3);
  await flush(page, true); await flush(page);
  assert.equal(await page.evaluate(() => control.queries.length), 3);
  await page.evaluate(cache => {
    control.fail=!cache;control.cache=cache;
    APP.load(1);document.getElementById('b-send').click();document.getElementById('b-next-group').click();document.getElementById('b-send').click();
  }, cache);
  await page.waitForFunction(() => control.queries.length === 4);
  for (let i=0;i<5;i++) {await flush(page, !!(i%2));assert.equal(await page.evaluate(() => control.queries.length), 5+i)}
  for (let i=0;i<45;i++) {await flush(page);await flush(page,true)}
  assert.equal(await page.evaluate(() => control.queries.length), 9);
  assert.equal(await page.locator('#xp-total').textContent(), '95 XP');
  // 新上傳重新標記待確認；換帳號前仍無法確認。
  await page.evaluate(() => {APP.load(2);document.getElementById('b-send').click();document.getElementById('b-next-group').click();document.getElementById('b-send').click()});
  await page.waitForFunction(() => control.queries.length === 10);
  await page.evaluate(async () => {
    control.fail=false;control.cache=false;
    await mock.auth.signInWithEmailAndPassword('cgjh9990002@ybslab-edu.github.io');
  });
  await page.click('#g-isme');
  await page.waitForFunction(() => document.getElementById('xp-total').textContent === '0 XP');
  assert.equal(await page.evaluate(() => control.queries.at(-1)), 'session-two');
  const count = await page.evaluate(() => control.queries.length);
  await flush(page);await flush(page,true);
  assert.equal(await page.evaluate(() => control.queries.length), count);
  assert.equal(await page.locator('#xp-total').textContent(), '0 XP');
});
