// Codes preserve the five outcomes of the isolated old-site chart action.
export const CHART_CODES=Object.freeze(["filter_required", "source_invalid", "title_invalid", "stats_invalid", "chart_ready"]);
export const chartMessages=Object.freeze({"filter_required":"請先套用篩選，再建立統計圖。","source_invalid":"原始表單摘要沒有這份整理結果。請改用本組篩選後的統計表。","title_invalid":"請核對圖表標題的組別與場次，並確認符合任務與目前套用的篩選。","stats_invalid":"三個職務都要填非負整數；沒有回覆可填 0。","chart_ready":"你已依目前填寫的統計製圖；請核對來源、標題與圖例。"});
export const chartSnapshot=(s,source,title)=>({op:"chart",filter:s.filter?{group:s.filter.group,slot:s.filter.slot}:null,stats:[...s.stats],source,title});
export const sameSnapshot=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export function applyChartPreview(s,snapshot,code){
 if(!CHART_CODES.includes(code))throw Error("invalid_u206_preview");
 s.chart=null;s.percent="";s.priority="";s.rationale="";
 if(code==="chart_ready")s.chart={source:snapshot.source,title:snapshot.title,filter:JSON.parse(JSON.stringify(s.filter)),counts:snapshot.stats.map(Number)};
 return code==="chart_ready"?true:chartMessages[code];
}
// Only injected for the isolated, disabled demonstration controls.
export function examplePreview(answer){return snapshot=>{
 if(!snapshot.filter)return "filter_required";
 if(snapshot.source!==answer.chart.source)return "source_invalid";
 if(snapshot.title!==answer.chart.title||snapshot.filter.group!==answer.chart.filter.group||snapshot.filter.slot!==answer.chart.filter.slot)return "title_invalid";
 if(!snapshot.stats.every(v=>/^\d+$/.test(v)&&Number.isSafeInteger(Number(v))))return "stats_invalid";
 return "chart_ready";
};}
