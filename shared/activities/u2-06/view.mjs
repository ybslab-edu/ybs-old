import {chartSnapshot,sameSnapshot,applyChartPreview,chartMessages} from "./preview.mjs";
// Canonical extraction: ybs-old a38519a, 115-g9/u2-06/index.html.
import {SheetModel as Q} from "./model.mjs";
import {encodeSubmission,replayControls} from "./submission.mjs";
export const qEsc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;"}[c]));
const qOptions=(items,selected="")=>"<option value=\"\">請選擇</option>"+items.map(x=>"<option value=\""+qEsc(x)+"\""+(x===selected?" selected":"")+">"+qEsc(x)+"</option>").join("");
const qSelect=(id,label,items)=>"<label for=\""+id+"\">"+qEsc(label)+"</label><select id=\""+id+"\">"+qOptions(items)+"</select>";
const qButton=(id,label)=>"<button type=\"button\" class=\"btn\" id=\""+id+"\">"+label+"</button>";
const qTable=(caption,heads,rows)=>"<div class=\"sheet-scroll\" tabindex=\"0\" role=\"region\" aria-label=\""+qEsc(caption)+"，可水平捲動\"><table class=\"quest-table\"><caption>"+qEsc(caption)+"</caption><thead><tr>"+heads.map(x=>"<th scope=\"col\">"+qEsc(x)+"</th>").join("")+"</tr></thead><tbody>"+rows.map(r=>"<tr>"+r.map(x=>"<td>"+qEsc(x)+"</td>").join("")+"</tr>").join("")+"</tbody></table></div>";
const qCommon="<div class=\"quest-note\"><details><summary>查看共用資料規格與紀錄說明</summary><p>全部為虛構示意資料；你在 YBS 模擬操作，不需開啟其他工具。各關提供獨立副本，並非你上一關的輸出。</p><p>A～I 必填；I 期待程度為 1～5 的整數，J 熟悉度選填。組別是活動分組，與年齡無關。招募須同意；未滿18歲須已取得家長同意，已滿18歲為不適用。</p><p>時段可複選，固定依上午、下午顯示。去重比對 B～J，保留目前副本原順序第一筆；同代號內容不同暫留交窗口核對。數量一律是有效回覆筆數。</p><p>歷史紀錄及經驗值保留，這版模擬操作須重新完成。本機保存新版練習進度；雲端歷史紀錄不代表新版完成，換裝置需重新練習。</p></details></div>";
function qSheet(caption,rows,{select=false,selected=new Set(),marks=[]}={}){
  const marked=new Set(marks);
  return "<div class=\"sheet-scroll\" tabindex=\"0\" role=\"region\" aria-label=\""+qEsc(caption)+"，可水平捲動\"><table class=\"quest-table sheet-grid"+(select?" sheet-select":"")+"\"><caption>"+qEsc(caption)+"</caption><thead><tr>"+(select?"<th scope=\"col\">選取</th>":"")+"<th scope=\"col\">原列</th>"+Q.heads.map((h,k)=>"<th scope=\"col\">"+String.fromCharCode(65+k)+"<br>"+h+"</th>").join("")+"</tr></thead><tbody>"+rows.map(r=>"<tr data-row=\""+qEsc(r.id)+"\">"+(select?"<td><label class=\"sheet-pick\"><input type=\"checkbox\" data-rowpick=\""+qEsc(r.id)+"\" aria-label=\"選取原第 "+r.origin+" 列\""+(selected.has(r.id)?" checked=\"checked\"":"")+"><span class=\"shell-sr-only\">選取原第 "+r.origin+" 列</span></label></td>":"")+"<th scope=\"row\">"+r.origin+"</th>"+r.cells.map((v,k)=>"<td"+(marked.has(r.id+":"+k)?" class=\"sheet-mark\"":"")+" aria-label=\"原第 "+r.origin+" 列 "+String.fromCharCode(65+k)+" "+qEsc(v===""?"空白":v)+"\">"+(v===""?"<span class=\"shell-sr-only\">空白</span>":qEsc(v))+(marked.has(r.id+":"+k)?"<small>已標記</small>":"")+"</td>").join("")+"</tr>").join("")+"</tbody></table>"+(rows.length?"":"<p>這裡沒有符合目前條件的資料。你可以復原或清除篩選。</p>")+"</div>";
}
export function qView(i,el,api){
  const s=Q.initial(i),$=id=>el.querySelector("#"+id);
  const change=()=>api.changed();
  const current=()=>el.isConnected&&api.isCurrent?.()!==false;
  const say=text=>{$("sheet-status").textContent=text;};
  const section=(title,body)=>"<section class=\"sheet-step\"><h4>"+title+"</h4>"+body+"</section>";
  let body="";
  if(i.round===0){
    body=qSheet("截止時的原始回覆（本關不刪除）",i.rows)+section("1. 封存流程與備份",
      "<p>目前仍接受回覆。其他欄位已核對，只有一份副本符合全部查核項目：資料筆數、原第2列 G 第一志願、末列 B 報名代號。</p>"+qSelect("flow","你要採用哪個順序？",i.flowOptions)+
      qTable("候選副本查核",["副本","資料筆數","原第2列 G 第一志願","末列 B 報名代號"],i.backups.map(b=>[b.label,b.size,b.first,b.last]))+qSelect("backup","哪份副本符合全部查核項目？",i.backups.map(b=>b.label)))+
      section("2. 集中分類", "<div class=\"quest-answers\">"+i.examples.map((e,k)=>qSelect("class-"+k,e.label+"：你如何分類？",["必填缺失","數值異常","完全重複","可保留的選填空白"])).join("")+"</div>");
  }else if(i.round===1){
    body=section("A. 標記全部資料範圍的空白儲存格","<p>欄名在第1列，完整資料範圍為 <strong>"+("A2:J"+(i.rows.length+1))+"</strong>。顏色只提醒，不會刪除資料。</p><div class=\"sheet-controls\">"+qSelect("format-range","套用範圍",[("A2:J"+(i.rows.length+1)),"G2:H"+(i.rows.length+1),"J2:J"+(i.rows.length+1)])+"<label for=\"format-rule\">格式規則</label><select id=\"format-rule\"><option value=\"\">請選擇</option><option value=\"blank\">儲存格為空白</option><option value=\"over5\">數值大於5</option></select><p>固定標記樣式：灰底、框線及「已標記」文字。</p>"+qButton("format-apply","套用格式")+"</div><p id=\"format-status\" role=\"status\">尚未套用格式。</p>")+
      section("B. 選取並排除無效資料","<p>你勾選要排除的列，再按「排除所選資料」。本關先保留有效的完全重複回覆。</p><p id=\"clean-counts\" role=\"status\"></p><div id=\"working-sheet\"></div><div class=\"sheet-actions\">"+qButton("exclude","排除所選資料")+qButton("restore-all","全部復原")+"</div><details><summary>查看原始快照與已排除區</summary><div id=\"excluded-sheet\"></div>"+qSheet("不可改寫的原始快照",i.rows)+"</details>")+
      section("C. 確認指定列的全部排除原因","<p>請核對原第 "+i.rows.find(r=>r.id===i.reasonRow).origin+" 列（排除後仍可在此讀取）。</p>"+qSheet("指定列查核",i.rows.filter(r=>r.id===i.reasonRow))+"<fieldset><legend>你認為哪些是排除原因？可複選。</legend>"+Q.reasonOptions.map((v,k)=>"<label class=\"sheet-check\"><input type=\"checkbox\" id=\"reason-"+k+"\" value=\""+v+"\">"+v+"</label>").join("")+"</fieldset>");
  }else if(i.round===2){
    body=section("A. 設定移除重複工具","<p>範圍 <strong>A1:J"+(i.rows.length+1)+"</strong>，含第1列欄名。你每次執行都從這份初始副本重新比對，保留每組相同鍵值的原順序第一筆。</p><label class=\"sheet-check\"><input type=\"checkbox\" id=\"has-header\" checked=\"checked\">資料包含欄名</label><fieldset><legend>你要比對哪些欄位？</legend><div class=\"sheet-actions\">"+qButton("columns-all","全選欄位")+qButton("columns-none","取消全選")+"</div>"+Q.heads.map((v,k)=>"<label class=\"sheet-check\"><input type=\"checkbox\" data-column=\""+k+"\" checked=\"checked\">"+String.fromCharCode(65+k)+" "+v+"</label>").join("")+"</fieldset><div class=\"sheet-actions\">"+qButton("dedup-run","執行移除重複資料")+qButton("dedup-undo","復原")+"</div>")+
      section("B. 核對實際結果","<p id=\"dedup-counts\" role=\"status\">尚未執行。初始 "+i.rows.length+" 筆。</p><div id=\"dedup-sheet\"></div><details><summary>查看被移除列與初始副本</summary><div id=\"removed-sheet\"></div>"+qSheet("初始工作副本",i.rows)+"</details>")+
      section("C. 交窗口核對",qSelect("concept","同代號但時段或其他內容不同，你如何處理？",Q.conceptOptions));
  }else{
    body=section("A. 篩選指定的有效回覆","<p>篩選目標：<strong>"+i.group+"，可到"+i.slot+"場</strong> 的第一志願分布。兩個條件同時符合才顯示；雙時段回覆在這場只計一次。</p><div class=\"sheet-controls\">"+qSelect("filter-group","組別等於",Q.groups)+qSelect("filter-slot","可到場時段包含",Q.slots)+"<div class=\"sheet-actions\">"+qButton("filter-apply","套用篩選")+qButton("filter-clear","清除篩選")+"</div></div><p id=\"filter-status\" role=\"status\"></p><div id=\"filtered-sheet\"></div>")+
      section("B. 建立統計表","<p>你依目前顯示的資料填寫三個職務的有效回覆筆數；沒有回覆可填 0。</p><div class=\"sheet-stats\">"+Q.jobs.map((j,k)=>"<label for=\"stat-"+k+"\">"+j+"</label><input type=\"number\" id=\"stat-"+k+"\" min=\"0\" max=\""+i.rows.length+"\" step=\"1\" inputmode=\"numeric\">").join("")+"</div><p id=\"stats-total\" role=\"status\">統計總筆數：尚未填完。</p>")+
      section("C. 產生圓餅圖","<p>原始表單摘要不會自動反映試算表的整理結果。</p><div class=\"sheet-controls\">"+qSelect("chart-source","圖表資料來源",Q.sourceOptions)+qSelect("chart-title","圖表標題",i.titleOptions)+qButton("chart-make","產生圓餅圖")+"</div><div id=\"chart-output\" aria-live=\"polite\"></div><label for=\"percent\">舞台支援占有效回覆百分之幾？四捨五入至整數。</label><div class=\"sheet-percent\"><input id=\"percent\" type=\"number\" min=\"0\" max=\"100\" step=\"1\" inputmode=\"numeric\"><span>%</span></div>")+
      section("D. 提出補招初步建議",qTable("指定組別及場次的需求",["職務","需求筆數"],Q.jobs.map((j,k)=>[j,i.demand[k]]))+"<div id=\"demand-output\"></div>"+qSelect("priority","你會優先補招哪個職務？",Q.jobs)+qSelect("rationale","你採用什麼理由？",Q.rationaleOptions)+"<p>這是有效回覆筆數與補招參考缺口的初步建議。同代號內容不同仍須確認，結果不能當作實際志工人數或最終排班。</p>");
  }
  el.innerHTML="<div class=\"u206-sheet\">"+qCommon+"<div class=\"panel quest-attach\"><h3>本組委託附件 "+qEsc(i.t)+"</h3>"+body+"<p id=\"sheet-status\" class=\"sheet-status\" role=\"status\" aria-live=\"polite\"></p></div></div>";
  const bind=(id,fn)=>{$(id).onchange=fn;};
  const click=(id,fn)=>{$(id).onclick=()=>{fn();change();};};
  const allColumns=Q.heads.map((_,k)=>k);
  let selected=new Set(),draftColumns=[...allColumns],previewReceipt=null,previewRevision=0,previewPending=false;
  const cancelPending=()=>{if(previewPending){previewPending=false;previewRevision++;previewReceipt=null;$("chart-make").disabled=false;}};
  el.addEventListener("input",cancelPending,true);el.addEventListener("change",cancelPending,true);
  function drawClean(){
    const remaining=i.rows.filter(r=>!s.excluded.includes(r.id)),excluded=i.rows.filter(r=>s.excluded.includes(r.id));
    $("clean-counts").textContent="原始 "+i.rows.length+" 筆／已排除 "+excluded.length+" 筆／剩餘 "+remaining.length+" 筆（尚未去重）";
    $("working-sheet").innerHTML=qSheet("工作副本（勾選待排除列）",remaining,{select:true,selected,marks:Q.marked(i,s.format)});
    el.querySelectorAll("[data-rowpick]").forEach(box=>box.onchange=()=>{if(box.checked)selected.add(box.dataset.rowpick);else selected.delete(box.dataset.rowpick);change();});
    $("excluded-sheet").innerHTML=qSheet("已排除資料",excluded)+"<div class=\"sheet-actions\">"+excluded.map(r=>qButton("restore-"+r.origin,"恢復原第 "+r.origin+" 列")).join("")+"</div>";
    excluded.forEach(r=>click("restore-"+r.origin,()=>{Q.restore(s,r.id);drawClean();$("restore-all").focus();say("你已恢復原第 "+r.origin+" 列。");}));
    $("format-status").textContent=s.format?"已套用："+s.format.range+"／"+(s.format.rule==="blank"?"儲存格為空白":"數值大於5")+"。原始副本共 "+Q.marked(i,s.format).length+" 格已標記。":"尚未套用格式。";
  }
  function drawDedup(){
    const kept=s.result?i.rows.filter(r=>s.result.kept.includes(r.id)):i.rows;
    $("dedup-sheet").innerHTML=qSheet(s.result?"執行後保留的資料":"初始工作副本",kept);
    const removed=s.result?i.rows.filter(r=>s.result.removed.includes(r.id)):[];
    $("removed-sheet").innerHTML=qSheet("本次移除的資料",removed);
    $("dedup-counts").textContent=s.result?"已執行：移除 "+removed.length+" 筆，剩餘 "+kept.length+" 筆。被移除原列號："+(removed.map(r=>r.origin).join("、")||"無")+"。":"尚未執行。初始 "+i.rows.length+" 筆。";
  }
  function drawFilter(){
    const rows=s.filter?i.rows.filter(r=>s.filter.visible.includes(r.id)):i.rows;
    $("filter-status").textContent=(s.filter?"已套用：組別 "+(s.filter.group||"全部")+"，時段 "+(s.filter.slot||"全部")+"；符合 ":"尚未篩選；顯示 ")+rows.length+"／"+i.rows.length+" 筆。篩選只隱藏，不刪除資料。";
    $("filtered-sheet").innerHTML=qSheet("目前可見的有效回覆",rows);
  }
  function drawAnalysis(){
    const valid=Q.integers(s.stats),counts=valid?s.stats.map(Number):[0,0,0],total=counts.reduce((a,b)=>a+b,0);
    $("stats-total").textContent="統計總筆數："+(valid?total+" 筆":"尚未填完（三欄均須非負整數）。");
    const gap=Q.gaps(i.demand,counts),scale=Math.max(...i.demand,...counts,1);
    $("demand-output").innerHTML=valid?qTable("依你目前統計計算的補招參考缺口",["職務","需求","已有有效回覆","參考缺口"],Q.jobs.map((j,k)=>[j,i.demand[k],counts[k],gap[k]]))+
      "<figure class=\"sheet-bars\"><figcaption>需求與你填寫的有效回覆筆數（長條越長，筆數越多）</figcaption>"+Q.jobs.map((j,k)=>"<div><strong>"+j+"</strong><span>需求 "+i.demand[k]+"</span><span class=\"sheet-track\"><i class=\"sheet-demand\" style=\"width:"+(i.demand[k]/scale*100)+"%\"></i></span><span>回覆 "+counts[k]+"，缺口 "+gap[k]+"</span><span class=\"sheet-track\"><i class=\"sheet-replies\" style=\"width:"+(counts[k]/scale*100)+"%\"></i></span></div>").join("")+"</figure>":"<p>你填完三個職務後，這裡會顯示已有回覆與補招參考缺口。</p>";
    if(!s.chart){$("chart-output").innerHTML="<p>你用目前的篩選與統計製圖後，這裡會顯示圓餅圖與圖例。</p>";return;}
    const c=s.chart,p=Q.percentages(c.counts),sum=c.counts.reduce((a,b)=>a+b,0),a=sum?c.counts[0]/sum*100:0,b=sum?(c.counts[0]+c.counts[1])/sum*100:0;
    $("chart-output").innerHTML="<figure><figcaption><strong>"+qEsc(c.title||"尚未選擇標題")+"</strong><br>來源："+qEsc(c.source)+"<br>篩選："+qEsc(c.filter.group||"全部組別")+"，"+qEsc(c.filter.slot||"全部時段")+"</figcaption>"+(sum?"<div class=\"sheet-pie\" role=\"img\" aria-label=\""+qEsc(Q.jobs.map((j,k)=>j+" "+c.counts[k]+" 筆 "+p[k]+"%").join("，"))+"\" style=\"background:conic-gradient(var(--text) 0 "+a+"%,var(--dim) "+a+"% "+b+"%,var(--edge) "+b+"% 100%)\"></div>":"<p class=\"sheet-empty\">合計 0 筆，沒有可繪製的比例。</p>")+"<ul class=\"sheet-legend\">"+Q.jobs.map((j,k)=>"<li><span class=\"sheet-swatch sheet-job-"+k+"\" aria-hidden=\"true\"></span>"+j+"："+c.counts[k]+" 筆，"+p[k].toFixed(1)+"%</li>").join("")+"</ul></figure>";
  }
  function resetAnalysis(){previewPending=false;previewRevision++;previewReceipt=null;$("chart-make").disabled=false;Q.invalidate(s);["percent","priority","rationale"].forEach(id=>$(id).value="");drawAnalysis();}
  if(i.round===0){
    bind("flow",()=>{s.flow=$("flow").value;change();});bind("backup",()=>{s.backup=$("backup").value;change();});
    i.examples.forEach((_,k)=>bind("class-"+k,()=>{s.classes[k]=$("class-"+k).value;change();}));
  }else if(i.round===1){
    click("format-apply",()=>{const range=$("format-range").value,rule=$("format-rule").value;if(!range||!rule){say("請先選擇範圍及規則，再套用格式。");return;}Q.applyFormat(i,s,range,rule);drawClean();say("你已套用格式；已標記不等於要排除。");});
    click("exclude",()=>{if(!selected.size){say("你尚未選取資料列。");return;}Q.exclude(i,s,[...selected]);selected.clear();drawClean();say("你已排除所選資料；可在已排除區恢復。");});
    click("restore-all",()=>{Q.restore(s);selected.clear();drawClean();say("你已復原所有排除操作，格式設定保留。");});
    Q.reasonOptions.forEach((_,k)=>bind("reason-"+k,()=>{s.reasons=Q.reasonOptions.filter((_,j)=>$("reason-"+j).checked);change();}));drawClean();
  }else if(i.round===2){
    const resetDedup=()=>{s.result=null;drawDedup();change();};
    el.querySelectorAll("[data-column]").forEach(b=>b.onchange=()=>{draftColumns=[...el.querySelectorAll("[data-column]")].filter(x=>x.checked).map(x=>Number(x.dataset.column));resetDedup();});
    bind("has-header",resetDedup);
    const setColumns=on=>{el.querySelectorAll("[data-column]").forEach(b=>b.checked=on);draftColumns=on?allColumns:[];resetDedup();};
    el.querySelectorAll("[data-column]").forEach(b=>b.checked=true);$("has-header").checked=true;
    click("columns-all",()=>setColumns(true));click("columns-none",()=>setColumns(false));
    click("dedup-run",()=>{if(!draftColumns.length){say("請至少選一個比對欄位，再執行。");return;}if(!$("has-header").checked){s.result=null;drawDedup();say("範圍含第1列欄名，請重新核對欄名設定。");return;}Q.runDedup(i,s,draftColumns,true);drawDedup();say("你已依勾選欄位重新比對初始副本。請核對保留與移除的列。");});
    click("dedup-undo",()=>{s.result=null;drawDedup();say("你已復原，現在顯示初始副本。");});
    bind("concept",()=>{s.concept=$("concept").value;change();});drawDedup();
  }else{
    ["filter-group","filter-slot"].forEach(id=>bind(id,()=>{Q.clearFilter(s);drawFilter();resetAnalysis();say("你已變更篩選設定，請重新套用並核對統計。");change();}));
    click("filter-apply",()=>{Q.applyFilter(i,s,$("filter-group").value,$("filter-slot").value);drawFilter();resetAnalysis();say("你已套用篩選，請依可見資料核對三個職務。");});
    click("filter-clear",()=>{$("filter-group").value="";$("filter-slot").value="";Q.clearFilter(s);drawFilter();resetAnalysis();say("你已清除篩選，全部有效資料已恢復顯示。");});
    Q.jobs.forEach((_,k)=>{$("stat-"+k).oninput=()=>{s.stats[k]=$("stat-"+k).value;resetAnalysis();change();};});
    ["chart-source","chart-title"].forEach(id=>bind(id,()=>{resetAnalysis();change();}));
    $("chart-make").onclick=async()=>{
      const revision=++previewRevision,snapshot=chartSnapshot(s,$("chart-source").value,$("chart-title").value);
      previewReceipt=null;Q.invalidate(s);["percent","priority","rationale"].forEach(id=>$(id).value="");drawAnalysis();
      $("chart-make").disabled=true;previewPending=true;change();
      try{
        const pending=api.previewChart(snapshot),code=pending&&typeof pending.then==="function"?await pending:pending;
        if(!current()||revision!==previewRevision||!sameSnapshot(snapshot,chartSnapshot(s,$("chart-source").value,$("chart-title").value)))return;
        applyChartPreview(s,snapshot,code);previewReceipt={snapshot:Q.copy(snapshot),code};drawAnalysis();say(chartMessages[code]);
      }catch(error){if(current()&&revision===previewRevision)api.onError?.(error);}
      finally{if(current()&&revision===previewRevision){previewPending=false;$("chart-make").disabled=false;change();}}
    };
    $("percent").oninput=()=>{s.percent=$("percent").value;change();};
    bind("priority",()=>{s.priority=$("priority").value;change();});bind("rationale",()=>{s.rationale=$("rationale").value;change();});drawFilter();drawAnalysis();
  }
  function fill(answer,quiet=false){
      previewPending=false;previewRevision++;previewReceipt=null;Object.assign(s,Q.copy(answer));if(i.round===3)$("chart-make").disabled=false;
      if(i.round===0){$("flow").value=s.flow;$("backup").value=s.backup;s.classes.forEach((v,k)=>$("class-"+k).value=v);}
      if(i.round===1){$("format-range").value=s.format?.range||"";$("format-rule").value=s.format?.rule||"";selected.clear();Q.reasonOptions.forEach((v,k)=>$("reason-"+k).checked=s.reasons.includes(v));drawClean();}
      if(i.round===2){draftColumns=s.result?[...s.result.columns]:[...allColumns];$("has-header").checked=true;el.querySelectorAll("[data-column]").forEach(b=>b.checked=draftColumns.includes(Number(b.dataset.column)));$("concept").value=s.concept;drawDedup();}
      if(i.round===3){$("filter-group").value=s.filter?.group||"";$("filter-slot").value=s.filter?.slot||"";s.stats.forEach((v,k)=>$("stat-"+k).value=v);$("chart-source").value=s.chart?.source||"";$("chart-title").value=s.chart?.title||"";$("percent").value=s.percent;$("priority").value=s.priority;$("rationale").value=s.rationale;drawFilter();drawAnalysis();}
    if(i.round===3&&s.chart)previewReceipt={snapshot:chartSnapshot(s,s.chart.source,s.chart.title),code:"chart_ready"};
    if(!quiet)say("已填入完整示範操作狀態，你可以核對資料變化。");
  }
  const draftKey=api.datasetToken||JSON.stringify([i.round,i.t,i.rows.map(r=>r.id)]);
  const fieldKey=e=>e.id|| (e.dataset.rowpick?"row:"+e.dataset.rowpick:"column:"+e.dataset.column);
  function draft(){return {schema:1,key:draftKey,preview:Q.copy(previewReceipt),answer:encodeSubmission(i,s,"D".repeat(22)),fields:[...el.querySelectorAll("input,select")].map(e=>({key:fieldKey(e),value:e.value,checked:!!e.checked}))};}
  function restoreDraft(value){
    try{
      if(!value||Object.keys(value).sort().join(",")!=="answer,fields,key,preview,schema"||value.schema!==1||value.key!==draftKey||!Array.isArray(value.fields)||value.fields.length>64||new TextEncoder().encode(JSON.stringify(value)).length>8192) return false;
      const receipt=value.preview;
      if(receipt!==null&&(!receipt||Object.keys(receipt).sort().join()!=="code,snapshot"||!Object.hasOwn(chartMessages,receipt.code)))return false;
      const restored=replayControls(i,"D".repeat(22),value.answer,{previewChart:snapshot=>{
        const expected=receipt&&{...receipt.snapshot,stats:receipt.snapshot.stats.map(v=>String(Number(v)))};
        if(!receipt||!sameSnapshot(expected,snapshot))throw Error("invalid_u206_preview");return receipt.code;
      }});
      if(receipt&&!sameSnapshot(receipt.snapshot,chartSnapshot(restored,value.fields.find(f=>f.key==="chart-source")?.value,value.fields.find(f=>f.key==="chart-title")?.value)))return false;
      if(value.fields.some(f=>!f||Object.keys(f).sort().join(",")!=="checked,key,value"||typeof f.key!=="string"||typeof f.value!=="string"||f.value.length>160||typeof f.checked!=="boolean"))return false;
      if(!draftMatchesState(restored,value.fields))return false;
      const before=Q.copy(s),old=draft();fill(restored,true);
      const fields=[...el.querySelectorAll("input,select")],byKey=new Map(value.fields.map(f=>[f.key,f]));
      if(byKey.size!==value.fields.length||byKey.size!==fields.length||fields.some(e=>!byKey.has(fieldKey(e)))){fill(before,true);restoreFields(old.fields);return false;}
      restoreFields(value.fields);previewReceipt=Q.copy(receipt);if(receipt)say(chartMessages[receipt.code]);return true;
    }catch{return false;}
  }
  function draftMatchesState(state,fields){
    const values=new Map(fields.map(f=>[f.key,f]));
    const value=(id,v)=>values.get(id)?.value===v;
    if(i.round===0)return value("flow",state.flow)&&value("backup",state.backup)&&state.classes.every((v,k)=>value("class-"+k,v));
    if(i.round===1)return Q.reasonOptions.every((v,k)=>values.get("reason-"+k)?.checked===state.reasons.includes(v));
    if(i.round===2)return value("concept",state.concept)&&(!state.result||values.get("has-header")?.checked===state.result.header&&allColumns.every(k=>values.get("column:"+k)?.checked===state.result.columns.includes(k)));
    return state.stats.every((v,k)=>value("stat-"+k,v))&&["percent","priority","rationale"].every(k=>value(k,state[k]))&&(!state.filter||value("filter-group",state.filter.group)&&value("filter-slot",state.filter.slot))&&(!state.chart||value("chart-source",state.chart.source)&&value("chart-title",state.chart.title));
  }
  function restoreFields(values){
    const byKey=new Map(values.map(f=>[f.key,f]));selected.clear();
    for(const e of el.querySelectorAll("input,select")){const f=byKey.get(fieldKey(e));if(!f)continue;e.value=f.value;e.checked=f.checked;if(e.dataset.rowpick&&e.checked)selected.add(e.dataset.rowpick);}
    if(i.round===2)draftColumns=[...el.querySelectorAll("[data-column]")].filter(e=>e.checked).map(e=>Number(e.dataset.column));
  }
  return {get:()=>Q.copy(s),submission:token=>encodeSubmission(i,s,token),ready:()=>i.round===0?!!s.flow&&!!s.backup&&s.classes.every(Boolean):i.round===1?!!s.format&&s.excluded.length>0&&s.reasons.length>0:i.round===2?!!s.result&&!!s.concept:!!s.filter&&s.stats.every(x=>x!=="")&&!!s.chart&&s.percent!==""&&!!s.priority&&!!s.rationale,fill,draft,restoreDraft};
}
