import {encodeSubmission} from './submission.mjs';
export function view(instance,el,api){
 el.innerHTML='<section class="u207-placeholder"><h3>佔位關卡（純示範）</h3><p data-changed="sample">示範資料組 '+instance.sample+'</p><label><input type="checkbox"> 我已確認這是管線示範，沒有正式題目</label></section>';
 const field=el.querySelector('input');field.onchange=()=>api.changed();
 const get=()=>({acknowledged:field.checked});
 return {get,ready:()=>true,fill(value={acknowledged:true}){field.checked=value.acknowledged===true;},
 draft:get,restoreDraft(value){field.checked=value?.acknowledged===true;},
 submission:token=>encodeSubmission(get(),token),dispose(){field.onchange=null;}};
}
