// 舊站作答草稿：重新整理或關頁後回到同一關原本的題目與作答（u2-06、u2-07）。
// 只用合成資料與離線替身；不連 Firebase。
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {Element} from './fixtures/activity-dom.mjs';
import {source as u206Source} from './fixtures/u2-06-sheet.mjs';
import {source as u207Source,globals as u207Globals} from './fixtures/u2-07-local.mjs';
import {ANSWERS} from '../shared/activities/u2-07/local-data.mjs';

const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const PREFIX='ybs:draft:v1:';

// 一次「開頁」：同一個 stored 代表同一台電腦的 localStorage。
function open(activity,{stored=new Map(),login=false,failStorage=false,patch=x=>x}={}){
  const body=new Element('body');let profile=null,onButton=null,whoami=null;
  const storage={getItem:k=>stored.has(k)?stored.get(k):null,
    setItem:(k,v)=>{if(failStorage)throw Error('QuotaExceededError');stored.set(k,String(v));},
    removeItem:k=>{stored.delete(k);},key:n=>[...stored.keys()][n]??null,get length(){return stored.size;}};
  const YBS={enabled:()=>login,profile:()=>profile,button:(el,cb)=>{onButton=cb;},whoami:async()=>whoami,
    flush(){},status(){},submit(){},guest(){},leaveGuest(){},logout(){profile=null;},retry(){}};
  const context=vm.createContext({...u207Globals,TextEncoder,document:{body,addEventListener(){},createElement:t=>new Element(t),getElementById:id=>body.querySelector('#'+id)},
    window:new EventTarget(),CustomEvent,localStorage:storage,sessionStorage:{setItem(){},getItem:()=>null,removeItem(){}},
    TEACHER:{remembered:()=>false,remember(){}},YBS,setTimeout:()=>0,clearTimeout(){},requestAnimationFrame:()=>0,matchMedia:()=>({matches:true})});
  const run=s=>vm.runInContext(s,context,{timeout:5000});
  run(patch(activity==='u2-06'?read('assets/xp.js')+'\n'+u206Source({shell:true}):u207Source({shell:true})));
  const get=id=>body.querySelector('#'+id);
  return {run,get,body,stored,context,
    guest(cls,seat){get('in-cls').value=String(cls);get('in-seat').value=String(seat);get('g-next').click();get('g-go').click();},
    async account(uid,cls,seat){profile={uid,email:uid+'@example.test'};whoami={ok:true,student:{cls,seat}};await onButton(profile);get('g-isme').click();},
    logout(){get('b-swap').click();},
    inst:()=>run('JSON.stringify(APP.inst)'),ri:()=>run('APP.ri'),
    send:()=>get('b-send').onclick()};
}
const drafts=stored=>[...stored.keys()].filter(k=>k.startsWith(PREFIX));
const choose=(h,id,value)=>{const el=h.get(id);el.value=value;el.onchange();};

test('u2-06：重新整理後回到同一關、同一題與已選答案；草稿不含題目資料或正解',()=>{
  const stored=new Map();let h=open('u2-06',{stored});h.guest(901,12);
  h.run('APP.load(0)');const inst=h.inst(),option=h.run('APP.inst.flowOptions[1]');
  choose(h,'flow',option);choose(h,'class-0','完全重複');
  assert.equal(drafts(stored).length,1,'作答時要存一份草稿');
  const raw=stored.get(drafts(stored)[0]);
  assert.ok(drafts(stored)[0].includes('seat-901-12'));
  for(const secret of ['examples','flowOptions','backups','rows','"answer":"'])assert.ok(!raw.includes(secret+'"')&&!raw.includes(secret),'不可存 '+secret);
  h=open('u2-06',{stored});h.guest(901,12);
  assert.equal(h.ri(),0);assert.equal(h.inst(),inst,'同一題');
  assert.equal(h.get('flow').value,option);assert.equal(h.get('class-0').value,'完全重複');
});

test('u2-06：換關後重開回到最後作答的關卡，各關草稿分開保存',()=>{
  const stored=new Map();let h=open('u2-06',{stored});h.guest(901,12);
  h.run('APP.load(0)');choose(h,'flow',h.run('APP.inst.flowOptions[0]'));
  h.run('APP.load(2)');const inst2=h.inst();choose(h,'concept',h.run('Q.conceptOptions[1]'));
  h=open('u2-06',{stored});h.guest(901,12);
  assert.equal(h.ri(),2);assert.equal(h.inst(),inst2);assert.equal(h.get('concept').value,h.run('Q.conceptOptions[1]'));
  h.run('APP.load(0)');assert.notEqual(h.get('flow').value,'','回到第 1 關也還原該關草稿');
});

test('u2-06：累積答對 1/2 與錯答待修改狀態重整後保留',async()=>{
  const stored=new Map();let h=open('u2-06',{stored});h.guest(901,12);h.run('APP.load(1)');
  h.run('APP.handle.fill()');await h.send();assert.match(h.get('streak').textContent,/1\/2/);
  const first=h.inst();
  h=open('u2-06',{stored});h.guest(901,12);
  assert.equal(h.ri(),1);assert.match(h.get('streak').textContent,/1\/2/,'累積答對保留');
  assert.notEqual(h.inst(),first,'已答對的那組不再出現');
  h.run('APP.handle.fill()');
  const box=h.get('reason-0');box.checked=!box.checked;box.onchange();
  await h.send();assert.match(h.get('verdict').textContent,/還不對/);const wrong=h.inst();
  h=open('u2-06',{stored});h.guest(901,12);
  assert.equal(h.inst(),wrong);assert.match(h.get('streak').textContent,/1\/2/);
  assert.equal(h.get('b-send').disabled,true,'未修改的錯答不能重送');assert.match(h.get('answer-status').textContent,/還不對/);
});

test('u2-06：過關後清除該關草稿；重開回到預設關卡與新題',async()=>{
  const stored=new Map();let h=open('u2-06',{stored});h.guest(901,12);h.run('APP.load(2)');
  h.run('APP.handle.fill()');await h.send();h.get('b-next-group').click();h.run('APP.handle.fill()');await h.send();
  assert.match(h.get('verdict').textContent,/過關/);
  const rec=JSON.parse(stored.get(drafts(stored)[0]));
  assert.equal(rec.rounds[2],undefined,'送出過關後清除該關草稿');assert.deepEqual(Object.keys(rec.rounds),['0']);
  h=open('u2-06',{stored});h.guest(901,12);assert.equal(h.ri(),0,'過關的關卡不再續作，回到預設關卡');
});

test('u2-06：換人登入看不到前一位的草稿且會清掉；登出也清除',async()=>{
  const stored=new Map();let h=open('u2-06',{stored,login:true});await h.account('uidA',901,12);
  h.run('APP.load(0)');const instA=h.inst();choose(h,'flow',h.run('APP.inst.flowOptions[2]'));
  assert.ok(drafts(stored).some(k=>k.endsWith(':uid-uidA')),'帳號以 uid 隔離');
  h=open('u2-06',{stored,login:true});await h.account('uidB',901,13);
  assert.notEqual(h.inst(),instA);assert.equal(h.get('flow').value,'');
  assert.ok(!drafts(stored).some(k=>k.endsWith(':uid-uidA')),'換人登入後清除前一位');
  choose(h,'flow',h.run('APP.inst.flowOptions[0]'));assert.equal(drafts(stored).length,1);
  h.logout();assert.equal(drafts(stored).length,0,'登出清除自己的草稿');
});

test('u2-06：題目版本或題目雜湊不符時丟棄舊草稿',()=>{
  const stored=new Map();let h=open('u2-06',{stored});h.guest(901,12);h.run('APP.load(0)');
  const inst=h.inst();choose(h,'flow',h.run('APP.inst.flowOptions[1]'));
  const key=drafts(stored)[0],rec=JSON.parse(stored.get(key));rec.rounds[0].qh='changed';stored.set(key,JSON.stringify(rec));
  h=open('u2-06',{stored});h.guest(901,12);
  assert.notEqual(h.inst(),inst);assert.equal(h.get('flow').value,'');
  // 版本隔離：progressVersion 不同的鍵不會被讀取，並在開始時清掉。
  stored.set(key.replace(':sheet-v2:',':sheet-v1:'),stored.get(drafts(stored)[0]));
  h=open('u2-06',{stored});h.guest(901,12);
  assert.ok(!drafts(stored).some(k=>k.includes(':sheet-v1:')));
});

test('u2-06：瀏覽器不允許儲存時靜默降級，照常作答',()=>{
  const h=open('u2-06',{failStorage:true});h.guest(901,12);h.run('APP.load(0)');
  assert.doesNotThrow(()=>choose(h,'flow',h.run('APP.inst.flowOptions[1]')));
  assert.equal(h.get('flow').value,h.run('APP.inst.flowOptions[1]'));
});

test('u2-07：重新整理後回到同一份資料與已選結果；累積答對保留且換下一份',async()=>{
  const stored=new Map();let h=open('u2-07',{stored});h.guest(902,5);
  const inst=h.inst(),id=h.run('APP.inst.id'),field=h.run('APP.inst.cards[0].field');
  const select=h.body.querySelectorAll('select')[0];select.value=h.run('APP.inst.cards[0].options[1].value');select.onchange();
  const raw=stored.get(drafts(stored)[0]);
  assert.ok(!raw.includes('"cards"')&&!raw.includes('"id"')&&!raw.includes('"title"'),'不存題目資料');
  for(const v of Object.values(ANSWERS[id]))if(v!==select.value)assert.ok(!raw.includes(v),'不存正解');
  h=open('u2-07',{stored});h.guest(902,5);
  assert.equal(h.inst(),inst);assert.equal(h.run(`APP.handle.get()[${JSON.stringify(field)}]`),select.value);
  h.run('APP.handle.fill()');await h.send();assert.match(h.get('streak').textContent,/1\/2/);
  h=open('u2-07',{stored});h.guest(902,5);
  assert.match(h.get('streak').textContent,/1\/2/);assert.notEqual(h.run('APP.inst.id'),id);
  h.run('APP.handle.fill()');await h.send();assert.match(h.get('verdict').textContent,/過關/);
  assert.equal(drafts(stored).length,0);
});

test('同一學生開另一活動不會刪掉原活動草稿；只清同活動舊版本與其他身分',()=>{
  const stored=new Map();let h=open('u2-06',{stored});h.guest(901,12);h.run('APP.load(0)');
  choose(h,'flow',h.run('APP.inst.flowOptions[1]'));const k206=drafts(stored)[0];
  stored.set(k206.replace(':sheet-v2:',':sheet-v1:'),stored.get(k206));
  stored.set(k206.replace('seat-901-12','seat-901-13'),stored.get(k206));
  h=open('u2-07',{stored});h.guest(901,12);
  assert.ok(stored.has(k206),'本人 u2-06 草稿保留');
  assert.ok(!drafts(stored).some(k=>k.includes('seat-901-13')),'其他身分清除');
  assert.ok(drafts(stored).some(k=>k.includes(':sheet-v1:')),'其他活動的版本不受影響');
  h=open('u2-06',{stored});h.guest(901,12);
  assert.ok(!drafts(stored).some(k=>k.includes(':sheet-v1:')),'同活動舊版本清除');
  assert.notEqual(h.get('flow').value,'','u2-06 草稿仍可續作');
});

for(const round of [2,3])test(`u2-07：第 ${round+1} 關重新整理後回到同一題與已填答案`,()=>{
  const stored=new Map();let h=open('u2-07',{stored});h.guest(902,6);h.run(`APP.load(${round})`);
  const inst=h.inst(),fields=h.body.querySelectorAll('#stage [data-answer]');
  const values=fields.map(f=>f.tagName==='SELECT'?f.querySelectorAll('option')[1].value:'17');
  fields.forEach((f,k)=>{f.value=values[k];(f.onchange||f.oninput)();});
  h=open('u2-07',{stored});h.guest(902,6);
  assert.equal(h.ri(),round);assert.equal(h.inst(),inst);
  assert.deepEqual(h.body.querySelectorAll('#stage [data-answer]').map(f=>f.value),values);
});

test('u2-07：同一份資料內容改變（id 不變）時丟棄舊草稿',()=>{
  const stored=new Map();let h=open('u2-07',{stored});h.guest(902,7);
  const select=h.body.querySelectorAll('select')[0];select.value=h.run('APP.inst.cards[0].options[1].value');select.onchange();
  const title=h.run('APP.inst.cards[0].title');
  h=open('u2-07',{stored,patch:src=>src.replaceAll(JSON.stringify(title),JSON.stringify(title+'（更新）'))});h.guest(902,7);
  assert.equal(h.run('APP.inst.cards[0].title').endsWith('（更新）'),true);
  assert.equal(h.body.querySelectorAll('select')[0].value,'','內容改變不還原');
});

for(const activity of ['u2-06','u2-07'])test(`${activity}：瀏覽器重開的 uid:null 保留帳號草稿，同 UID 重新驗證後才還原`,async()=>{
  const stored=new Map();let h=open(activity,{stored,login:true});await h.account('uidC',901,14);
  h.run('APP.load(0)');
  const select=activity==='u2-06'?h.get('flow'):h.body.querySelectorAll('select')[0];
  const value=h.run(activity==='u2-06'?'APP.inst.flowOptions[1]':'APP.inst.cards[0].options[1].value');
  select.value=value;select.onchange();const inst=h.inst(),key=drafts(stored)[0],raw=stored.get(key);
  h=open(activity,{stored,login:true});
  h.context.window.dispatchEvent(new CustomEvent('ybs-report-auth',{detail:{uid:null}}));
  assert.equal(stored.get(key),raw,'自動失效不可刪除或改寫帳號草稿');
  assert.equal(h.run('APP.ident == null'),true,'未重新驗證不能進入作答');
  assert.equal(h.run('APP.handle == null'),true,'未重新驗證不能還原答案');
  await h.account('uidC',901,14);
  assert.equal(h.inst(),inst,'同 UID 驗證後還原同一題');
  assert.equal((activity==='u2-06'?h.get('flow'):h.body.querySelectorAll('select')[0]).value,value);
});

test('訪客換人仍清掉前一位帳號或班座草稿',async()=>{
  const stored=new Map();let h=open('u2-06',{stored,login:true});await h.account('uidC',901,14);
  choose(h,'flow',h.run('APP.inst.flowOptions[1]'));const accountKey=drafts(stored)[0];
  h=open('u2-06',{stored});h.guest(901,15);
  assert.equal(stored.has(accountKey),false);assert.equal(h.get('flow').value,'');
  choose(h,'flow',h.run('APP.inst.flowOptions[1]'));const guestKey=drafts(stored)[0];
  h=open('u2-06',{stored});h.guest(901,16);
  assert.equal(stored.has(guestKey),false);assert.equal(h.get('flow').value,'');
});

test('明確登出事件或跨頁登出清除帳號草稿，保留班座草稿',async()=>{
  for(const fire of [w=>w.dispatchEvent(new CustomEvent('ybs-report-auth',{detail:{uid:null,reason:'logout'}})),
    w=>{const e=new Event('storage');e.key='ybslab:account-logout';w.dispatchEvent(e);}]){
    const stored=new Map(),h=open('u2-06',{stored,login:true});await h.account('uidC',901,14);
    h.run('APP.load(0)');choose(h,'flow',h.run('APP.inst.flowOptions[0]'));
    stored.set(PREFIX+'115-g9:9:x::seat-901-14','{}');
    assert.equal(drafts(stored).filter(k=>k.endsWith(':uid-uidC')).length,1);
    fire(h.context.window);
    assert.equal(drafts(stored).filter(k=>k.includes(':uid-')).length,0,'帳號草稿清除');
    assert.equal(stored.has(PREFIX+'115-g9:9:x::seat-901-14'),true);
  }
});

test('草稿模組與外框由產生器統一加內容版本（import map）',()=>{
  for(const page of ['115-g9/u2-06/index.html','115-g9/u2-07/index.html']){
    const html=read(page),m=html.match(/<script type="importmap">([\s\S]*?)<\/script>/);
    assert.ok(m,page+' 需有 import map');const map=JSON.parse(m[1]).imports;
    assert.match(map['../../assets/dualsite-draft.mjs']||'',/dualsite-draft\.mjs\?v=[\w-]{8,}$/,page);
    if(page.includes('u2-07'))for(const f of ['dualsite-u207-shell.mjs','dualsite-u207-flow.mjs'])assert.match(map['../../assets/'+f]||'',/\?v=u207-[0-9a-f]{12}$/,f);
    assert.ok(html.indexOf('importmap')<html.indexOf('type="module"'),'import map 需在模組之前');
  }
});
