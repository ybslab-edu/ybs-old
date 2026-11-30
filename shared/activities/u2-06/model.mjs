// Canonical extraction: ybs-old a38519a, 115-g9/u2-06/index.html.
// Observable simulation only; no generation, solution or final grading.
export const SheetModel = (() => {
  const VERSION = 'sheet-v2';
  const heads = ['送出時間','報名代號','組別','招募同意','年齡分流','家長同意','第一志願','可到場時段','期待程度','選填熟悉度'];
  const jobs = ['入口引導','遊戲體驗','舞台支援'];
  const groups = ['動漫組','遊戲組'], slots = ['上午','下午'];
  const business = [1,2,3,4,5,6,7,8,9];
  const reasonOptions = ['未取得所需同意','必填欄位缺失','數值超出規定範圍','選填欄位空白'];
  const source = '本組清理、去重並篩選後的統計表';
  const conceptOptions = ['兩筆暫留並交窗口核對','只保留最新送出的一筆','只保留最早送出的一筆'];
  const rationaleOptions = ['比較有效回覆筆數與需求，優先補足最大缺口','圓餅比例最高，所以最缺人','圓餅比例最低，所以一定最缺人'];
  const copy = x => JSON.parse(JSON.stringify(x));
  const ids = rows => rows.map(r => r.id);
  const sameSet = (a,b) => Array.isArray(a) && a.length === new Set(a).size && a.length === b.length && b.every(x=>a.includes(x));
  const same = (a,b) => JSON.stringify(a) === JSON.stringify(b);
  function dedup(rows,columns) {
    const seen=new Set(),kept=[],removed=[];
    for(const row of rows){const key=JSON.stringify(columns.map(k=>row.cells[k]));if(seen.has(key))removed.push(row);else{seen.add(key);kept.push(row);}}
    return {kept:ids(kept),removed:ids(removed)};
  }
  const filter = (rows,group,slot) => rows.filter(r=>(!group||r.cells[2]===group)&&(!slot||r.cells[7].split('、').includes(slot)));
  const gaps = (demand,counts) => demand.map((n,k)=>Math.max(n-counts[k],0));
  const integers = values => Array.isArray(values)&&values.length===3&&values.every(v=>/^\d+$/.test(String(v))&&Number.isSafeInteger(Number(v)));
  const title = i => i.group+' '+i.slot+'場第一志願分布';
  const range = i => 'A2:J'+(i.rows.length+1);
  function marked(i,format) {
    if(!format)return [];
    const columns=format.range===range(i)?[0,1,2,3,4,5,6,7,8,9]:format.range==='G2:H'+(i.rows.length+1)?[6,7]:format.range==='J2:J'+(i.rows.length+1)?[9]:[];
    return i.rows.flatMap(r=>columns.filter(k=>format.rule==='blank'?r.cells[k]==='':format.rule==='over5'?typeof r.cells[k]==='number'&&r.cells[k]>5:false).map(k=>r.id+':'+k));
  }
  const initial = i => i.round===0?{flow:'',backup:'',classes:Array(4).fill('')}:i.round===1?{format:null,excluded:[],reasons:[]}:i.round===2?{result:null,concept:''}:{filter:null,stats:['','',''],chart:null,percent:'',priority:'',rationale:''};
  function applyFormat(i,s,range,rule){s.format={range,rule};return marked(i,s.format);}
  function exclude(i,s,selected){const valid=new Set(ids(i.rows));s.excluded=[...new Set([...s.excluded,...selected.filter(id=>valid.has(id))])];}
  function restore(s,id){s.excluded=id?s.excluded.filter(x=>x!==id):[];}
  function runDedup(i,s,columns,header){if(!columns.length)return false;s.result={columns:[...columns],header,...dedup(i.rows,columns)};return true;}
  function invalidate(s){s.chart=null;s.percent='';s.priority='';s.rationale='';}
  function applyFilter(i,s,group,slot){invalidate(s);s.filter={group,slot,visible:ids(filter(i.rows,group,slot))};}
  function clearFilter(s){invalidate(s);s.filter=null;}
  function makeChart(i,s,selectedSource,selectedTitle){
    invalidate(s);
    if(!s.filter)return '請先套用篩選，再建立統計圖。';
    if(selectedSource!==source)return '原始表單摘要沒有這份整理結果。請改用本組篩選後的統計表。';
    if(selectedTitle!==title(i)||selectedTitle!==title(s.filter))return '請核對圖表標題的組別與場次，並確認符合任務與目前套用的篩選。';
    if(!integers(s.stats))return '三個職務都要填非負整數；沒有回覆可填 0。';
    s.chart={source:selectedSource,title:selectedTitle,filter:copy(s.filter),counts:s.stats.map(Number)};return true;
  }
  const percentages = counts => {const total=counts.reduce((a,b)=>a+b,0);return counts.map(n=>total?Math.round(n/total*1000)/10:0);};
  return {VERSION,heads,jobs,groups,slots,business,reasonOptions,conceptOptions,source,rationaleOptions,copy,ids,sameSet,dedup,filter,gaps,integers,title,range,marked,initial,applyFormat,exclude,restore,runDedup,invalidate,applyFilter,clearFilter,makeChart,percentages,same};
})();
