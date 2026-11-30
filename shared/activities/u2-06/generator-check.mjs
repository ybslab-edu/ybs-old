import {CHART_CODES} from "./preview.mjs";
// Canonical extraction: ybs-old a38519a, 115-g9/u2-06/index.html.
// Local adapter / offline Worker import only. NEVER ship to the new public site.
import {SheetModel as M} from "./model.mjs";
const {VERSION,heads,jobs,groups,slots,reasonOptions,copy,ids,sameSet,dedup,filter,gaps,integers,marked,initial,applyFormat,exclude,restore,runDedup,invalidate,applyFilter,clearFilter,percentages,same}=M;
  const business = [1,2,3,4,5,6,7,8,9];
  const source = "本組清理、去重並篩選後的統計表";
  const title = i => i.group+" "+i.slot+"場第一志願分布";
  const range = i => "A2:J"+(i.rows.length+1);
  function makeChart(i,s,selectedSource,selectedTitle){
    invalidate(s);
    if(!s.filter)return "請先套用篩選，再建立統計圖。";
    if(selectedSource!==source)return "原始表單摘要沒有這份整理結果。請改用本組篩選後的統計表。";
    if(selectedTitle!==title(i)||selectedTitle!==title(s.filter))return "請核對圖表標題的組別與場次，並確認符合任務與目前套用的篩選。";
    if(!integers(s.stats))return "三個職務都要填非負整數；沒有回覆可填 0。";
    s.chart={source:selectedSource,title:selectedTitle,filter:copy(s.filter),counts:s.stats.map(Number)};return true;
  }
  const flow = "停止接受回應 → 備份原始資料 → 清理工作副本";
  const concept = "兩筆暫留並交窗口核對";
  const rationale = "比較有效回覆筆數與需求，優先補足最大缺口";
  function rng(seed) { let x = (seed >>> 0) || 0x9e3779b9; return () => {x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return (x >>> 0)/4294967296;}; }
  function shuffle(rnd, list) { const out=[...list]; for(let k=out.length-1;k>0;k--){const j=Math.floor(rnd()*(k+1));[out[k],out[j]]=[out[j],out[k]];} return out; }
  function reasons(row) {
    const c=row.cells, out=[];
    if(c[3]==="不同意"||c[4]==="未滿18歲"&&c[5]!=="已取得")out.push(reasonOptions[0]);
    // A～I 必填；J 合法空白。生成器不引入未說明的格式錯誤。
    if(c.slice(0,9).some(v=>v===""||v===null))out.push(reasonOptions[1]);
    if(c[8]!==""&&c[8]!==null&&(!Number.isInteger(c[8])||c[8]<1||c[8]>5))out.push(reasonOptions[2]);
    return out;
  }
  const clean = rows => rows.filter(r=>reasons(r).length===0);
  const unique = rows => {const keep=new Set(dedup(rows,business).kept);return rows.filter(r=>keep.has(r.id));};
  const count = rows => jobs.map(j=>rows.filter(r=>r.cells[6]===j).length);
  function generate(round,seed) {
    const rnd=rng(seed),pick=list=>list[Math.floor(rnd()*list.length)];
    const codes=shuffle(rnd,Array.from({length:70},(_,k)=>"V"+String(k+1).padStart(2,"0")));
    const rows=[];
    const add=(overrides={})=>{const cells=["09:00",codes[rows.length],pick(groups),"同意","已滿18歲","不適用",pick(jobs),pick(["上午","下午","上午、下午"]),1+Math.floor(rnd()*5),pick(["初學","熟悉",""])];for(const [k,v] of Object.entries(overrides))cells[k]=v;const row={id:"r"+seed+"-"+rows.length,origin:0,cells};rows.push(row);return row;};
    const duplicate=r=>add(Object.fromEntries(r.cells.map((v,k)=>[k,v])));
    let missing,abnormal,optional,pair,multi;
    const group=pick(groups),slot=pick(slots),otherGroup=groups.find(g=>g!==group),otherSlot=slots.find(s=>s!==slot);
    if(round<2){
      optional=add({9:""});const minor=add({4:"未滿18歲",5:"已取得"});
      add({8:1});add({8:5});add();add();
      const twin=duplicate(minor);pair=[minor.id,twin.id];
      add({3:"不同意"});add({4:"未滿18歲",5:"未取得"});
      missing=add({6:""});abnormal=add({8:pick([0,6,2.5])});
      multi=add({3:"不同意",7:"",8:6,9:""});
    }else if(round===2){
      optional=add({7:"上午、下午",9:""});const b=add({4:"未滿18歲",5:"已取得"});
      add({...Object.fromEntries(optional.cells.map((v,k)=>[k,v])),7:optional.cells[7]==="上午"?"下午":"上午"});
      const c=add();add({...Object.fromEntries(c.cells.map((v,k)=>[k,v])),1:codes[4]});
      add({8:1});add({8:5});add();duplicate(optional);duplicate(b);
    }else{
      // 八筆有效、唯一回覆；目標交集固定五筆，雙時段計一次。
      const jobOrder=shuffle(rnd,[0,1,2]);
      const distribution=shuffle(rnd,[jobOrder[0],jobOrder[1],jobOrder[1],jobOrder[2],jobOrder[2]]);
      distribution.forEach((job,k)=>add({2:group,6:jobs[job],7:k===0?"上午、下午":slot,8:1+k,9:k===0?"":"初學"}));
      add({2:group,7:otherSlot});add({2:otherGroup,7:slot});add({2:otherGroup,7:"上午、下午"});
    }
    const arranged=shuffle(rnd,rows),times=shuffle(rnd,Array.from({length:arranged.length},(_,k)=>(9+Math.floor(k/6))+":"+String(1+(k*7)%60).padStart(2,"0")));
    arranged.forEach((r,k)=>{r.origin=k+2;r.cells[0]=times[k].padStart(5,"0");});
    const i={version:VERSION,round,seed,t:(round+1)+"-"+(100+seed%900),rows:arranged,group,slot};
    if(round===0){
      i.flowOptions=shuffle(rnd,[flow,"先備份 → 停止接受回應 → 清理工作副本","先清理 → 停止接受回應 → 備份剩餘資料"]);
      const first=arranged[0],last=arranged.at(-1),good={size:arranged.length,first:first.cells[6],last:last.cells[1]};
      i.backups=shuffle(rnd,[{...good},{...good,first:first.cells[6]==="入口引導"?"遊戲體驗":"入口引導"},{...good,size:arranged.length-1}]).map((b,k)=>({...b,label:["甲","乙","丙"][k]}));
      i.examples=shuffle(rnd,[{label:"原第 "+missing.origin+" 列 G 第一志願",answer:"必填缺失"},{label:"原第 "+abnormal.origin+" 列 I 期待程度",answer:"數值異常"},{label:pair.map(id=>"原第 "+arranged.find(r=>r.id===id).origin+" 列").join("與")+"（比較 B～J）",answer:"完全重複"},{label:"原第 "+optional.origin+" 列 J 選填熟悉度",answer:"可保留的選填空白"}]);
    }
    if(round===1)i.reasonRow=multi.id;
    if(round===3){
      const counts=count(filter(arranged,group,slot)),priority=Math.floor(rnd()*3);
      i.demand=counts.map((c,k)=>c+(k===priority?4:Math.floor(rnd()*3)));
      i.titleOptions=shuffle(rnd,[title(i),group+" "+otherSlot+"場第一志願分布",otherGroup+" "+slot+"場第一志願分布"]);
    }
    return i;
  }
  function solution(i){
    const s=initial(i);
    if(i.round===0){s.flow=flow;const first=i.rows[0].cells[6],last=i.rows.at(-1).cells[1];s.backup=i.backups.find(b=>b.size===i.rows.length&&b.first===first&&b.last===last).label;s.classes=i.examples.map(e=>e.answer);}
    if(i.round===1){applyFormat(i,s,range(i),"blank");exclude(i,s,ids(i.rows.filter(r=>reasons(r).length)));s.reasons=reasons(i.rows.find(r=>r.id===i.reasonRow));}
    if(i.round===2){runDedup(i,s,business,true);s.concept=concept;}
    if(i.round===3){applyFilter(i,s,i.group,i.slot);s.stats=count(filter(i.rows,i.group,i.slot)).map(String);makeChart(i,s,source,title(i));s.percent=String(Math.round(percentages(s.chart.counts)[2]));const g=gaps(i.demand,s.chart.counts);s.priority=jobs[g.indexOf(Math.max(...g))];s.rationale=rationale;}
    return s;
  }
  function check(i,s){
    if(!s||typeof s!=="object")return "請先完成本組操作。";
    if(i.round===0){const e=solution(i);if(s.flow!==e.flow)return "先確認是否還會收到新回覆，再核對截止時的完整封存流程。";if(s.backup!==e.backup)return "請同時核對資料筆數、首列指定欄位與末列代號。";if(!same(s.classes,e.classes))return "請區分必填與選填，並比較時間以外的內容。";return true;}
    if(i.round===1){
      if(s.format?.range!==range(i)||s.format?.rule!=="blank")return "格式範圍或規則需再確認；選好後要實際套用。";
      const expected=ids(i.rows.filter(r=>reasons(r).length));
      if(!Array.isArray(s.excluded)||s.excluded.some(id=>!expected.includes(id)))return "有符合規格的列遭誤刪；請從已排除區恢復，再核對規格。";
      if(!sameSet(s.excluded,expected))return "仍有不符合規格的列；請核對同意、必填與數值。";
      if(!sameSet(s.reasons,reasons(i.rows.find(r=>r.id===i.reasonRow))))return "指定列可能有多項原因，請逐項核對；選填空白不構成排除原因。";return true;
    }
    if(i.round===2){
      const a=s.result;if(!a)return "請先執行移除重複資料。";
      if(!a.header)return "請重新核對操作範圍與欄名設定。";
      if(!sameSet(a.columns,business))return "請比較哪些欄位代表回覆內容，哪些只是系統送出紀錄。";
      const e=dedup(i.rows,business);if(!sameSet(a.kept,e.kept)||!sameSet(a.removed,e.removed))return "實際保留及移除的資料需再確認；可以復原後重做。";
      if(s.concept!==concept)return "同代號內容不同仍須窗口確認，請核對處理方式。";return true;
    }
    const rows=filter(i.rows,i.group,i.slot),expected=count(rows),f=s.filter;
    if(!f||f.group!==i.group||f.slot!==i.slot||!sameSet(f.visible,ids(rows)))return "請核對組別與時段，並實際套用兩個篩選條件。";
    if(!integers(s.stats)||!same(s.stats.map(Number),expected))return "請逐一核對三個職務的有效回覆筆數，不能只看總和。";
    const c=s.chart;
    if(!c)return "請用目前的篩選與統計，實際產生圓餅圖。";
    if(c.source!==source)return "請核對圖表資料來源。";
    if(c.title!==title(i))return "請核對圖表標題的組別、場次及第一志願分布。";
    if(!same(c.filter,f)||!same(c.counts,expected))return "圖表已過期；請用目前的篩選與統計重新產生。";
    if(!/^\d+(?:\.\d+)?$/.test(String(s.percent))||Math.abs(Number(s.percent)-Math.round(percentages(expected)[2]))>0.00001)return "請從圖例讀取舞台支援比例，四捨五入至整數。";
    const g=gaps(i.demand,expected),job=jobs[g.indexOf(Math.max(...g))];
    if(s.priority!==job||s.rationale!==rationale)return "請比較有效回覆與需求的差距，選出優先補招職務及理由。";return true;
  }
export const SheetModel={...M,business,source,title,range,makeChart,rng,generate,reasons,clean,unique,count,solution,check};

// Projection and replay belong on the trusted side of the adapter boundary.
import {MODE,LIMITS,replayControls,validateProjection} from "./submission.mjs";
const bytes=value=>new TextEncoder().encode(JSON.stringify(value)).length;
const requireThat=ok=>{if(!ok)throw Error("invalid_u206_submission");};
function publicIds(original){
 const i=copy(original),ids=new Map(i.rows.map((r,k)=>[r.id,"row-"+k]));
 i.rows=i.rows.map(r=>({...r,id:ids.get(r.id)}));
 if(i.reasonRow)i.reasonRow=ids.get(i.reasonRow);
 return i;
}
export function projectInstance(original,datasetToken){
 requireThat(/^[\w-]{22}$/.test(datasetToken)&&original.rows.length<=LIMITS.rows);
 const i=publicIds(original);
 const instance=Object.fromEntries(["round","t","rows","group","slot","flowOptions","backups","examples","reasonRow","demand","titleOptions"].filter(k=>Object.hasOwn(i,k)).map(k=>[k,i[k]]));
 if(i.examples)instance.examples=i.examples.map(({label})=>({label}));
 const value={mode:MODE,schema:1,datasetToken,instance};
 requireThat(bytes(value)<=LIMITS.projectionBytes);return validateProjection(value);
}
export function replaySubmission(original,datasetToken,a){
 const i=publicIds(original),s=replayControls(i,datasetToken,a,{previewChart:snapshot=>previewChart(i,snapshot)}),result=check(i,s);
 return {correct:result===true,...(result===true?{}:{feedback:result}),state:s};
}

export function previewChart(i,snapshot){
 const s=initial(i);
 if(snapshot.filter)applyFilter(i,s,snapshot.filter.group,snapshot.filter.slot);
 s.stats=copy(snapshot.stats);
 const result=makeChart(i,s,snapshot.source,snapshot.title);
 const failures=["請先套用篩選，再建立統計圖。","原始表單摘要沒有這份整理結果。請改用本組篩選後的統計表。","請核對圖表標題的組別與場次，並確認符合任務與目前套用的篩選。","三個職務都要填非負整數；沒有回覆可填 0。"];
 return result===true?"chart_ready":CHART_CODES[failures.indexOf(result)];
}
export function replayPreview(original,datasetToken,value){
 const text=v=>typeof v==="string"&&v.length<=160;
 const keys=(v,ks)=>v&&typeof v==="object"&&!Array.isArray(v)&&Object.keys(v).sort().join()===ks.sort().join();
 requireThat(original.round===3&&keys(value,["schema","datasetToken","operation"])&&value.schema===1&&value.datasetToken===datasetToken&&bytes(value)<=8192);
 const o=value.operation;
 requireThat(keys(o,["op","filter","stats","source","title"])&&o.op==="chart"&&text(o.source)&&text(o.title)&&Array.isArray(o.stats)&&o.stats.length===3&&o.stats.every(text)
  &&(o.filter===null||keys(o.filter,["group","slot"])&&text(o.filter.group)&&text(o.filter.slot)));
 return previewChart(original,o);
}
