// Scaffold wire payload only; this is not a deployed Worker mode.
export const MODE='u207-scaffold-v1';
export function validateProjection(question,round=0){
 const d=question?.data;
 if(round!==0||d?.mode!==MODE||d.schema!==1||d.instance?.round!==round||
 ![0,1].includes(question.slot)||!/^[\w-]{22}$/.test(d.datasetToken||'')||
 d.instance.sample!==question.slot+1)throw Error('u207_projection_required');
 return structuredClone(d.instance);
}
export function encodeSubmission(input,datasetToken){
 if(typeof input?.acknowledged!=='boolean'||!/^[\w-]{22}$/.test(datasetToken||''))throw Error('u207_submission_invalid');
 return {schema:1,datasetToken,ops:[],input:{acknowledged:input.acknowledged}};
}
// In-memory extension boundary only. Never append these fields to a Worker payload.
export function collaborationContext({groupId=null,memberRole=null,onGroupComplete=null,onExchange=null}={}){
 return Object.freeze({groupId,memberRole,onGroupComplete,onExchange});
}

// W3 supplies the mode/version check at its projection boundary. Never infer an answer.
export function validatePersonalInstance(instance){
 const fields=instance?.round===0?['document','speech','voice']:instance?.round===1?['restore','image','archive']:[];
 if(!fields.length||typeof instance.id!=='string'||!Array.isArray(instance.cards)||instance.cards.length!==3||
 instance.cards.some((c,i)=>c.field!==fields[i]||typeof c.id!=='string'||typeof c.title!=='string'||typeof c.request!=='string'||!Object.hasOwn(c,'source')||!Array.isArray(c.options)||!c.options.length||
 c.options.some(o=>typeof o.value!=='string'||typeof o.label!=='string')||new Set(c.options.map(o=>o.value)).size!==c.options.length)||
 JSON.stringify(instance).includes('"expected"'))throw Error('u207_personal_projection_required');
 return structuredClone(instance);
}
export function encodePersonalSubmission(instance,input,datasetToken){
 validatePersonalInstance(instance);
 if(!/^[\w-]{22}$/.test(datasetToken||'')||!input||Object.keys(input).length!==3||
 instance.cards.some(c=>!c.options.some(o=>o.value===input[c.field])))throw Error('u207_personal_submission_invalid');
 return {schema:1,datasetToken,ops:[],input:structuredClone(input)};
}
export const VERSION_KEYS=Object.freeze(['lessonVersion','contentVersion','contentHash','graderVersion','configVersion','assignmentVersion']);
export function draftScope(identity,context={}){
 const keys=['project','uid','subject','lessonId'];
 if(keys.some(k=>typeof identity?.[k]!=='string'||!identity[k])||VERSION_KEYS.some(k=>context[k]==null))throw Error('u207_draft_scope_required');
 return JSON.stringify([...keys.map(k=>identity[k]),...VERSION_KEYS.map(k=>context[k]),context.groupId??null]);
}
// Short notes and predictions never enter browser storage. Discard the whole store on identity change.
export function createMemoryDrafts(){
 const values=new Map();
 return Object.freeze({get:key=>structuredClone(values.get(key)),set:(key,value)=>values.set(key,structuredClone(value)),
  delete:key=>values.delete(key),clear:()=>values.clear()});
}
