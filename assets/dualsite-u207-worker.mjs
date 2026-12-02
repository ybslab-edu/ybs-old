// Same start(activity,round)/answer(activity,round,payload) boundary as u2-06.
// No network client is constructed here; the scaffold is supplied an explicit mock.
import {CONFIG,ROUNDS} from '../shared/activities/u2-07/presentation.mjs';
import {validateProjection,collaborationContext} from '../shared/activities/u2-07/submission.mjs';
import {teachingHTML,learningHeaderHTML} from '../shared/activity-shell.mjs';
import {shellCreateHints,shellCreateRoundFlow,shellCreateJudging} from '../shared/activity-flow.mjs';
export function createWorkerAdapter(client){
 let current,next,generation=0,disposed=false;
 const uid=client.session()?.uid;
 const active=g=>{if(disposed||g!==generation||!uid||client.session()?.uid!==uid)throw Error('u207_identity_changed');};
 return {
 async start(round){const g=++generation;current=next=null;const value=await client.start(9,round);active(g);validateProjection(value.question,round);if(value.question.slot!==0)throw Error('u207_first_group_required');current=value.question;return this.instance(round);},
 instance(round){if(next){current=next;next=null;}return validateProjection(current,round);},token:()=>current?.data.datasetToken,
 async check(round,handle){const g=generation;active(g);const q=current;
 const v=await client.answer(9,round,handle.submission(q.data.datasetToken));active(g);
 if(current!==q)throw Error('u207_stale_answer');
 if(v.correct!==true){if(v.correct!==false||typeof v.feedback!=='string'||v.feedback.length>256)throw Error('u207_feedback_required');return v.feedback;}
 if(q.slot===0){validateProjection(v.question,round);if(v.question.slot!==1||v.question.data.datasetToken===q.data.datasetToken)throw Error('u207_second_group_required');next=v.question;}
 else if(v.completed!==true)throw Error('u207_completion_unconfirmed');return true;},
 dispose(){disposed=true;generation++;current=next=null;}};
}
export async function mountWorkerActivity({host,client,collaboration={},onError=()=>{}}){
 const adapter=createWorkerAdapter(client),cfg={...CONFIG,rounds:ROUNDS.map(r=>({...r}))};
 const profile=client.session();if(!profile?.uid)throw Error('u207_identity_required');
 const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 host.classList.add('wrap');host.innerHTML='<header class="top">'+learningHeaderHTML(cfg,esc)+'</header><p role="status">離線骨架示範，不送出成績。</p>'+teachingHTML;
 const $=id=>host.querySelector('#'+id);let alive=true;
 const s={cfg,R:cfg.rounds,$,esc,ri:0,ident:profile,teacher:false,done:new Set(),streak:0,previousKey:null,identityGeneration:0,adapter,
 prog:{mask:0,tries:[0]},saveProg(){},upload(){},onError,
 isIdentityCurrent:()=>alive&&client.session()?.uid===profile.uid};
 cfg.rounds.forEach((r,round)=>{const render=r.view;r.gen=()=>adapter.instance(round);r.check=()=>adapter.check(round,s.handle);
 r.view=(i,el,api)=>render(i,el,api);});
 Object.assign(s,shellCreateHints(s),shellCreateRoundFlow(s),shellCreateJudging(s));
 const load=s.load;let loading=0;
 s.load=async round=>{
  if(round!==0||!s.isIdentityCurrent())return;
  const rev=++loading;s.identityGeneration++;s.busy=true;s.handle?.dispose?.();s.handle=null;s.changed();
  try{await adapter.start(round);if(!alive||rev!==loading)return;s.busy=false;load(round);}
  catch(error){if(alive&&rev===loading){s.busy=false;onError(error);$('send-hint').textContent='示範載入失敗，請重新整理。';}}
 };
 await s.load(0);
 // Keep the one placeholder round deterministic. No group completion or exchange callbacks are invoked.
 return {get handle(){return s.handle;},get inst(){return s.inst;},collaboration:collaborationContext(collaboration),
 dispose(){alive=false;s.identityGeneration++;adapter.dispose();s.handle?.dispose?.();host.replaceChildren();}};
}
