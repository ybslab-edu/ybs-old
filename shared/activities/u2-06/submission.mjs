import {chartSnapshot,applyChartPreview} from "./preview.mjs";
import {SheetModel as Q} from "./model.mjs";
// Public wire contract. Only student controls cross this boundary, never derived row sets.
export const MODE="u206-parity-v4";
export const LIMITS=Object.freeze({projectionBytes:8192,answerBytes:6144,rows:12,ops:32});
export function encodeSubmission(i,s,datasetToken){
 const ops=[];let input;
 if(i.round===0)input={flow:s.flow,backup:s.backup,classes:s.classes};
 if(i.round===1){
  if(s.format)ops.push({op:"format",...s.format});
  if(s.excluded.length)ops.push({op:"exclude",rowIds:s.excluded});
  input={reasons:s.reasons};
 }
 if(i.round===2){
  if(s.result)ops.push({op:"dedup",columns:s.result.columns,header:s.result.header});
  input={concept:s.concept};
 }
 if(i.round===3){
  if(s.filter)ops.push({op:"filter",group:s.filter.group,slot:s.filter.slot});
  if(s.chart)ops.push({op:"chart",source:s.chart.source,title:s.chart.title,stats:s.chart.counts.map(String)});
  input={stats:s.stats,percent:s.percent,priority:s.priority,rationale:s.rationale};
 }
 return JSON.parse(JSON.stringify({schema:1,datasetToken,ops,input}));
}

// Replay observable operations without deciding correctness. Also used for bounded drafts.
const bytes=value=>new TextEncoder().encode(JSON.stringify(value)).length;
const requireThat=ok=>{if(!ok)throw Error("invalid_u206_submission");};
const keys=(v,k)=>v&&typeof v==="object"&&!Array.isArray(v)&&Object.keys(v).sort().join(",")===[...k].sort().join(",");
const text=v=>typeof v==="string"&&v.length<=160;
const strings=(v,max)=>Array.isArray(v)&&v.length<=max&&v.every(text);
export function validateProjection(d){
 const fields=[["flowOptions","backups","examples"],["reasonRow"],[],["demand","titleOptions"]];
 const i=d?.instance,round=i?.round;
 requireThat(keys(d,["mode","schema","datasetToken","instance"])&&d.mode===MODE&&d.schema===1&&/^[\w-]{22}$/.test(d.datasetToken)&&Number.isInteger(round)&&round>=0&&round<4&&bytes(d)<=LIMITS.projectionBytes);
 requireThat(keys(i,["round","t","rows","group","slot",...fields[round]])&&text(i.t)&&Q.groups.includes(i.group)&&Q.slots.includes(i.slot)&&Array.isArray(i.rows)&&i.rows.length>0&&i.rows.length<=LIMITS.rows);
 for(const [k,r] of i.rows.entries())requireThat(keys(r,["id","origin","cells"])&&r.id==="row-"+k&&r.origin===k+2&&Array.isArray(r.cells)&&r.cells.length===10&&r.cells.every(c=>text(c)||typeof c==="number"&&Number.isFinite(c)));
 if(round===0)requireThat(strings(i.flowOptions,3)&&i.flowOptions.length===3&&Array.isArray(i.backups)&&i.backups.length===3&&i.backups.every(b=>keys(b,["label","size","first","last"])&&text(b.label)&&Number.isSafeInteger(b.size)&&b.size>=0&&b.size<=LIMITS.rows&&text(b.first)&&text(b.last))&&Array.isArray(i.examples)&&i.examples.length===4&&i.examples.every(e=>keys(e,["label"])&&text(e.label)));
 if(round===1)requireThat(i.rows.some(r=>r.id===i.reasonRow));
 if(round===3)requireThat(Array.isArray(i.demand)&&i.demand.length===3&&i.demand.every(n=>Number.isSafeInteger(n)&&n>=0)&&strings(i.titleOptions,3)&&i.titleOptions.length===3);
 return d;
}
export function replayControls(i,datasetToken,a,{previewChart}={}){
 requireThat(keys(a,["schema","datasetToken","ops","input"])&&a.schema===1&&a.datasetToken===datasetToken&&bytes(a)<=LIMITS.answerBytes&&Array.isArray(a.ops)&&a.ops.length<=LIMITS.ops);
 const s=Q.initial(i),input=a.input;
 const inputKeys=[["flow","backup","classes"],["reasons"],["concept"],["stats","percent","priority","rationale"]][i.round];
 requireThat(keys(input,inputKeys));
 for(const [k,v] of Object.entries(input))requireThat(["classes","stats","reasons"].includes(k)?strings(v,k==="reasons"?4:k==="stats"?3:4):text(v));
 if(i.round===0)requireThat(input.classes.length===4);
 if(i.round===3)requireThat(input.stats.length===3);
 const allowed=[[],["format","exclude"],["dedup"],["filter","chart"]][i.round],seen=new Set();let previous=-1;
 for(const o of a.ops){
  const index=allowed.indexOf(o?.op);requireThat(index>previous&&!seen.has(o.op));previous=index;seen.add(o.op);
  if(o.op==="format"){requireThat(keys(o,["op","range","rule"])&&text(o.range)&&text(o.rule));Q.applyFormat(i,s,o.range,o.rule);}
  if(o.op==="exclude"){requireThat(keys(o,["op","rowIds"])&&strings(o.rowIds,LIMITS.rows)&&new Set(o.rowIds).size===o.rowIds.length&&o.rowIds.every(id=>i.rows.some(r=>r.id===id)));Q.exclude(i,s,o.rowIds);}
  if(o.op==="dedup"){requireThat(keys(o,["op","columns","header"])&&typeof o.header==="boolean"&&Array.isArray(o.columns)&&o.columns.length<=10&&new Set(o.columns).size===o.columns.length&&o.columns.every(n=>Number.isInteger(n)&&n>=0&&n<10));Q.runDedup(i,s,o.columns,o.header);}
  if(o.op==="filter"){requireThat(keys(o,["op","group","slot"])&&text(o.group)&&text(o.slot));Q.applyFilter(i,s,o.group,o.slot);}
  if(o.op==="chart"){requireThat(keys(o,["op","source","title","stats"])&&text(o.source)&&text(o.title)&&strings(o.stats,3)&&o.stats.length===3);s.stats=Q.copy(o.stats);requireThat(typeof previewChart==="function");const snapshot=chartSnapshot(s,o.source,o.title);applyChartPreview(s,snapshot,previewChart(snapshot));}
 }
 Object.assign(s,Q.copy(input));return s;
}
