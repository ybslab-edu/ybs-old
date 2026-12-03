// Explicit preview dependency. No fetch, identity backend, storage or cloud writes.
import {MODE} from '../shared/activities/u2-07/submission.mjs';
export function createMockClient(){
 let slot=0,finished=false;
 const token=n=>(n===0?'a':'b').repeat(22);
 const question=()=>({slot,data:{schema:1,mode:MODE,datasetToken:token(slot),instance:{round:0,sample:slot+1}}});
 const check=(activity,round)=>{if(activity!==9||round!==0)throw Error('u207_mock_scope');};
 return {session:()=>({uid:'synthetic-u207-preview'}),
 async start(activity,round){check(activity,round);slot=0;finished=false;return {question:question()};},
 async answer(activity,round,payload){check(activity,round);
 if(finished||payload?.schema!==1||payload.datasetToken!==token(slot)||!Array.isArray(payload.ops)||payload.ops.length||typeof payload.input?.acknowledged!=='boolean')throw Error('u207_mock_submission');
 if(!payload.input.acknowledged)return {correct:false,feedback:'請先勾選示範確認。'};
 if(slot===0){slot=1;return {correct:true,question:question()};}
 finished=true;return {correct:true,completed:true};}};
}
