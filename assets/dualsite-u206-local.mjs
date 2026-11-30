// Local-only adapter. Excluded from the new site's public export and release allowlist.
import {SheetModel as Q,previewChart} from "../shared/activities/u2-06/generator-check.mjs";
import {CONFIG,ROUNDS} from "../shared/activities/u2-06/presentation.mjs";
export function localConfig(){
 return {...CONFIG,rounds:ROUNDS.map((r,round)=>({...r,
  gen:rnd=>Q.generate(round,Math.floor(rnd()*2147483647)),check:Q.check,
  view(i,el,api){const handle=r.view(i,el,{...api,previewChart:snapshot=>previewChart(i,snapshot)}),fill=handle.fill;return {...handle,fill:()=>fill(Q.solution(i))};}
 }))};
}
