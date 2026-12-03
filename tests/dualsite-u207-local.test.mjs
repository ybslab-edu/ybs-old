import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,mkdtemp,mkdir,writeFile,rm} from 'node:fs/promises';
import {join,dirname} from 'node:path';
import {tmpdir} from 'node:os';
import {createHash} from 'node:crypto';
import {DATASETS,ANSWERS,UPLOAD_MARKER} from '../shared/activities/u2-07/local-data.mjs';
import {checkLocal,localConfig} from '../assets/dualsite-u207-local.mjs';
import {syncU207,oldUploadMarker,OLD_RELEASE} from '../tools/sync-dualsite-u207.mjs';
const root=new URL('..',import.meta.url),read=p=>readFile(new URL(p,root));
test('old-only strict checker accepts exactly each authorized triple',()=>{
 for(const i of DATASETS){
  const a=ANSWERS[i.id];assert.equal(checkLocal(i,a),true);
  for(const bad of [null,[],{},Object.values(a),{...a,extra:'x'},...Object.keys(a).flatMap(k=>[{...a,[k]:''},{...a,[k]:12},{...a,[k]:'wrong'},Object.fromEntries(Object.entries(a).filter(([key])=>key!==k))])])assert.notEqual(checkLocal(i,bad),true);
  const other=DATASETS.find(d=>d.round===i.round&&d.id!==i.id);assert.notEqual(checkLocal(i,ANSWERS[other.id]),true);
 }
 assert.notEqual(checkLocal({id:'unknown'},ANSWERS['R0-P']),true);
 const cfg=localConfig({});assert.equal(cfg.week,9);assert.equal(cfg.rounds.length,4);assert.equal(cfg.progressVersion,UPLOAD_MARKER);
 for(const r of cfg.rounds.slice(0,2)){let last;for(let n=0;n<1000;n++){const i=r.gen(()=>0);assert.notEqual(i.id,last);last=i.id;assert.equal(r.check(i,ANSWERS[i.id]),true);}}
});
test('generated provenance, 26 media and activated directory entry are intact',async()=>{
 const m=JSON.parse(await read('shared/activities/u2-07/generated.json'));assert.equal(m.schema,'u207-old-independent-v3');assert.match(m.uploadMarker,/^u207v3-[a-f0-9]{12}$/);
 for(const [p,d] of Object.entries(m.files))assert.equal(createHash('sha256').update(await read(p)).digest('hex'),d,p);
 for(const [p,d] of Object.entries(m.localInputs))assert.equal(createHash('sha256').update(await read(p)).digest('hex'),d,p);
 assert.equal(Object.keys(m.sourceFiles).filter(p=>/\.(wav|svg|png|jpg)$/.test(p)).length,26);
 assert.match((await read('115-g9/u2-07/index.html')).toString(),/window.APP=await mountOldIndividual/);
 assert.doesNotMatch((await read('115-g9/u2-07/shared.html')).toString(),/fullrev-u207|mountScaffold/);
 const login=(await read('assets/dualsite-u207-login.js')).toString();assert.match(login,/app: releaseApp/);assert.doesNotMatch(login,/app:\s*'ybs'/);
 assert.doesNotMatch(login,/YBS_FULLREV_CONFIG|ybsFullrevFacade|fullrev-client\.mjs/);
});
test('synchronizer defaults to preview and makes entry switching explicit',async()=>{
 const target=await mkdtemp(join(tmpdir(),'u207-target-'));
 const source=join(target,'fixture-source'),contract=join(target,'public-contract.md');
 try{
  const m=JSON.parse(await read('shared/activities/u2-07/generated.json'));
  for(const p of Object.keys(m.sourceFiles)){await mkdir(dirname(join(source,p)),{recursive:true});await writeFile(join(source,p),await read(p));}
  const table=Object.entries(ANSWERS).map(([id,a])=>'| '+id+' | '+Object.entries(a).map(([k,v])=>k+'='+v).join('；')+' |').join('\n');
  await writeFile(contract,'## 舊站可公開判準\n'+table+'\n## 私有資料\n```json\n'+JSON.stringify({datasets:DATASETS.map(i=>({...i,expected:ANSWERS[i.id]}))})+'\n```');
  await mkdir(join(target,'115-g9/u2-07'),{recursive:true});await writeFile(join(target,'115-g9/u2-07/index.html'),'legacy sentinel');
  const result=await syncU207({source,contract,target});assert.equal(result.currentPageOverwritten,false);assert.equal(await readFile(join(target,'115-g9/u2-07/index.html'),'utf8'),'legacy sentinel');
  assert.equal(result.uploadMarker,UPLOAD_MARKER);
  const presentation=join(source,'shared/activities/u2-07/presentation.mjs');
  await writeFile(presentation,(await readFile(presentation,'utf8')).replace('志工成果展','教材文案更新'));
  const copyUpdate=await syncU207({source,contract,target});
  assert.equal(copyUpdate.uploadMarker,result.uploadMarker,'copy changes never invalidate completed records');
  assert.notEqual(copyUpdate.sourceFingerprint,result.sourceFingerprint,'copy changes still invalidate asset caches');
  await syncU207({source,contract,target,check:true});
  await syncU207({source,contract,target,activate:true});assert.equal(await readFile(join(target,'115-g9/u2-07/index.html'),'utf8'),await readFile(join(target,'115-g9/u2-07/shared.html'),'utf8'));
  await syncU207({source,contract,target,check:true,activate:true});
  await writeFile(join(target,'shared/activities/u2-07/presentation.mjs'),'tampered');await assert.rejects(syncU207({source,contract,target,check:true}),/drift/);
 }finally{await rm(target,{recursive:true,force:true});}
});

test('upload marker follows the grading contract and bank, excluding teaching copy',()=>{
 assert.equal(oldUploadMarker(ANSWERS),UPLOAD_MARKER);
 const reordered=Object.fromEntries(Object.entries(ANSWERS).reverse().map(([id,a])=>[id,Object.fromEntries(Object.entries(a).reverse())]));
 assert.equal(oldUploadMarker(reordered),UPLOAD_MARKER);
 assert.notEqual(oldUploadMarker({...ANSWERS,'R0-P':{...ANSWERS['R0-P'],document:'changed'}}),UPLOAD_MARKER);
 assert.notEqual(oldUploadMarker(ANSWERS,{...OLD_RELEASE,graderVersion:'bank_changed'}),UPLOAD_MARKER);
 assert.notEqual(oldUploadMarker(ANSWERS,{...OLD_RELEASE,contentVersion:'u207-core-v2'}),UPLOAD_MARKER);
});
