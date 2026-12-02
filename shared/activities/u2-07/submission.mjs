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
