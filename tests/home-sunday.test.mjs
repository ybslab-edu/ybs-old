import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const root=new URL('../',import.meta.url);
const html=readFileSync(new URL('index.html',root),'utf8');
const script=html.match(/<script>\s*([\s\S]*?)<\/script>/)[1];
const curriculum=readFileSync(new URL('assets/curriculum.js',root),'utf8');
function render(date){
 const nodes=new Map();
 const get=id=>{
  if(!nodes.has(id))nodes.set(id,{innerHTML:'',textContent:'',hidden:true,
   style:{setProperty(){}},classList:{add(){}},querySelectorAll:()=>[],setAttribute(){}});
  return nodes.get(id);
 };
 const [y,m,d]=date.split('-').map(Number);
 class Today extends Date {constructor(...args){super(...(args.length?args:[y,m-1,d]));}}
 const context=vm.createContext({Date:Today,document:{getElementById:get},location:{hash:''},requestAnimationFrame(){}});
 vm.runInContext(curriculum,context);
 vm.runInContext(`
  COURSES.splice(0,COURSES.length,{id:'synthetic',open:true,year:115,short:'合成課程'});
  const ACTIVITIES=['2026-12-05','2026-12-06','2026-12-07'].map(date=>({
   course:'synthetic',date,title:date,href:'synthetic/',codes:[],track:'主線'}));
  const datesOf=a=>[a.date];
 `,context);
 vm.runInContext(script,context);
 return {get,context};
}

for(const [date,week] of [['2026-12-05',14],['2026-12-06',15],['2026-12-07',15],['2026-12-12',15],['2026-12-13',16]]){
 test(`${date}：副標、主角、進度與課表同週日切換`,()=>{
  const {get}=render(date);
  assert.match(get('prog-sub').textContent,new RegExp(`第 ${week} 週`));
  assert.match(get('log').innerHTML,new RegExp(`q-when"><span class="num">${week}</span>`));
  assert.match(get('pace-no').innerHTML,new RegExp(`num">${week}</span>`));
  assert.match(get('grid').innerHTML,new RegExp(`gh cur" id="wk-${week-1}"`));
  if(date==='2026-12-06'){
   const hero=get('log').innerHTML.split('</article>')[0];
   assert.match(hero,/2026-12-07/);
   assert.match(get('past').innerHTML,/2026-12-06/,'活動仍依原本星期一分欄，不改活動日期');
   assert.match(get('prog-sub').textContent,/12\/7–12\/11/);
  }
 });
}

for(const [date,expected,week] of [
 ['2026-08-30',/還沒開始/,null],['2026-08-31',/第 1 週/,1],['2026-09-05',/第 1 週/,1],
 ['2026-09-06',/第 2 週/,2],['2027-01-16',/第 20 週/,20],['2027-01-17',/第 21 週/,21],
 ['2027-01-20',/第 21 週（1\/18–1\/20）/,21],['2027-01-21',/還沒開始/,null],
 ['2027-02-10',/還沒開始/,null],['2027-02-11',/第 1 週（2\/11–2\/12）/,1],
 ['2027-02-13',/第 1 週/,1],['2027-02-14',/第 2 週/,2],
 ['2027-06-26',/第 20 週/,20],['2027-06-27',/第 21 週/,21],
 ['2027-06-30',/第 21 週（6\/28–6\/30）/,21],['2027-07-01',/已結束/,null]
])test(`${date}：學期邊界`,()=>{
 const {get}=render(date);
 assert.match(get('prog-sub').textContent,expected);
 assert.equal(get('log').innerHTML.includes('q-now"'),week!==null);
 if(week!==null)assert.match(get('pace-no').innerHTML,new RegExp(`num">${week}</span>`));
 if(date==='2027-01-21')assert.match(get('prog-sub').textContent,/下學期/);
});

test('u2-07 首頁與活動共用設定同名同關卡，保留活動 ID 與日期',async()=>{
 const {CORE_CONFIG}=await import('../shared/activities/u2-07/presentation.mjs');
 const context=vm.createContext({});
 vm.runInContext(readFileSync(new URL('assets/activities.js',root),'utf8'),context);
 const entry=vm.runInContext("ACTIVITIES.find(a=>a.course==='115-g9'&&a.week===9)",context);
 assert.equal(entry.title,CORE_CONFIG.title);
 assert.deepEqual(Array.from(entry.rounds.slice(0,2)),CORE_CONFIG.rounds.map(r=>r.name));
 assert.equal(entry.date,'2026-12-07');
 assert.equal(CORE_CONFIG.termWeek,15);
 assert.match(readFileSync(new URL('115-g9/u2-07/index.html',root),'utf8'),/<title>志工成果展｜第 15 週<\/title>/);
});
