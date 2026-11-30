import {examplePreview} from "../shared/activities/u2-06/preview.mjs";
// Candidate adapter only. F2 must explicitly mount this after C1/C2 and policy acceptance.
import {CONFIG,ROUNDS} from "../shared/activities/u2-06/presentation.mjs";
import {MODE,validateProjection} from "../shared/activities/u2-06/submission.mjs";
import {teachingHTML,learningHeaderHTML} from "../shared/activity-shell.mjs";
import {shellCreateHints,shellCreateRoundFlow,shellCreateJudging} from "../shared/activity-flow.mjs";
const copy=x=>JSON.parse(JSON.stringify(x));
const clientProfile=client=>client.state?client.state().profile:client.session();
function projection(q,round){
 const d=q?.data;
 if(d?.mode!==MODE||d.schema!==1||d.instance?.round!==round||!/^[\w-]{22}$/.test(d.datasetToken||""))throw Error("u206_projection_required");
 validateProjection(d);return copy(d.instance);
}
export function createWorkerAdapter(client){
 let current=null,next=null,generation=0,attempt=null,lastView=null;
 const profile=()=>clientProfile(client);
 const uid=profile()?.uid;
 const active=g=>{if(g!==generation||!uid||profile()?.uid!==uid)throw Error("u206_identity_changed");};
 // The client retries a failed send in the background. Retain its receipt for
 // the original submit, even when completion has already removed the draft.
 const unsubscribe=client.subscribe?.(state=>{
  const value=state.view;lastView=value;
  if(!attempt||attempt.g!==generation||profile()?.uid!==uid||state.pending||value===attempt.before||value?.activity!==8||value.round!==attempt.round||typeof value.correct!=="boolean")return;
  attempt.receipt=copy(value);
 });
 return {
  async start(round,options){const g=++generation;next=null;attempt=null;const v=await client.start(8,round,options);active(g);projection(v.question,round);if(![0,1].includes(v.question.slot))throw Error("u206_slot_required");current=v;return copy(v.question.data.instance);},
  slot:()=>current?.question.slot,
  instance(round){if(next){current=next;next=null;}return projection(current?.question,round);},
  async previewChart(snapshot){const g=generation,v=current;active(g);const result=await client.previewChart(8,v.question.data.instance.round,snapshot);active(g);if(current!==v)throw Error("u206_stale_preview");return result.code;},
  token:()=>current?.question.data.datasetToken,
  async check(round,handle){
   const g=generation,slot=current?.question.slot;
   active(g);attempt??={g,round,before:lastView,receipt:null};
   const v=attempt.receipt||(client.state?.().pending?await client.resume(8,round):await client.answer(8,round,handle.submission(current.question.data.datasetToken)));active(g);
   if(v.correct!==true){if(v.correct!==false||typeof v.feedback!=="string"||v.feedback.length>256)throw Error("u206_feedback_required");attempt=null;return v.feedback;}
   if(slot===0){projection(v.question,round);if(v.question.slot!==1||v.question.data.datasetToken===current.question.data.datasetToken)throw Error("u206_second_group_required");next=v;}
   else if(slot!==1||v.completed!==true)throw Error("u206_completion_unconfirmed");
   attempt=null;
   return true;
  },
  async demonstration(round){
   const g=generation,example=current?.hintExample;active(g);
   if(!example||!Object.hasOwn(example,"answer"))throw Error("u206_demonstration_required");
   const instance=projection(example.question,round);
   if(example.question.data.datasetToken===current.question.data.datasetToken||JSON.stringify(instance.rows.map(r=>r.cells))===JSON.stringify(current.question.data.instance.rows.map(r=>r.cells)))throw Error("u206_demonstration_not_isolated");
   return {instance,answer:copy(example.answer),datasetToken:example.question.data.datasetToken,previewChart:examplePreview(example.answer)};
  },
  dispose(){generation++;current=null;next=null;attempt=null;unsubscribe?.();}
 };
}

// Called only after the existing identity gate. It never performs login or local grading.
export async function mountWorkerActivity({host,client,onError=()=>{}}){
 const sessionProfile=()=>clientProfile(client);
 const profile=sessionProfile();if(!profile?.uid||profile.owner)throw Error("u206_student_identity_required");
 const adapter=createWorkerAdapter(client),cfg={...CONFIG,rounds:ROUNDS.map(r=>({...r}))};
 const $=id=>host.querySelector("#"+id),esc=v=>String(v).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;"}[c]));
 host.classList.add("wrap");host.innerHTML="<header class=\"top\" id=\"activity-header\">"+learningHeaderHTML(cfg,esc)+"</header>"+teachingHTML;
 let alive=true,loading=0;
 const s={cfg,R:cfg.rounds,$,esc,ri:0,ident:profile,teacher:false,done:new Set(),streak:0,previousKey:null,identityGeneration:0,adapter,
  isIdentityCurrent:()=>alive&&sessionProfile()?.uid===profile.uid,
  prog:{mask:0,tries:[0,0,0,0]},saveProg(){},upload(){},
  onError(error){onError(error);$("send-hint").textContent="尚未確認送出結果，請保持此頁並重試。";}
 };
 cfg.rounds.forEach((r,round)=>{const view=r.view;r.gen=()=>adapter.instance(round);r.check=()=>adapter.check(round,s.handle);
  r.view=(i,el,api)=>{const handle=view(i,el,{...api,datasetToken:api.demonstration?api.datasetToken:adapter.token(),previewChart:api.demonstration?api.previewChart:snapshot=>adapter.previewChart(snapshot)}),saved=api.demonstration?undefined:client.loadInput?.(8,round);if(saved!==undefined)handle.restoreDraft(saved);return handle;};
 });
 Object.assign(s,shellCreateHints(s),shellCreateRoundFlow(s),shellCreateJudging(s));
 const changed=s.changed;
 s.changed=()=>{changed();if(!s.busy&&s.handle&&s.isIdentityCurrent()&&!client.state?.().pending)client.saveInput?.(8,s.ri,s.handle.draft());};
 const load=s.load;
 s.load=async (round,{restart=true}={})=>{
  const rev=++loading;s.identityGeneration++;s.busy=true;s.handle=null;s.closeDemo();s.changed();
  try{await adapter.start(round,{restart});if(!alive||rev!==loading||!s.isIdentityCurrent())return;s.busy=false;load(round);s.streak=adapter.slot();s.renderStreak();}
  catch(error){if(alive&&rev===loading){s.busy=false;s.onError(error);}}
 };
 s.renderRounds();await s.load(0,{restart:false});
 return {load:s.load,get handle(){return s.handle;},get inst(){return s.inst;},dispose(){alive=false;loading++;s.identityGeneration++;adapter.dispose();host.replaceChildren();}};
}
