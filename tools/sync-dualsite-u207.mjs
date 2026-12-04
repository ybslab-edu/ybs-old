// Offline export: shared teaching files remain byte-identical to their source.
import {readFile,writeFile,mkdir,lstat} from 'node:fs/promises';
import {join,dirname,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
const root=fileURLToPath(new URL('..',import.meta.url)),base='shared/activities/u2-07/';
// Record identity follows the reviewed grading release, independently of teaching copy.
export const OLD_RELEASE=Object.freeze({contentVersion:'u207-core-v1',graderVersion:'bank_25ormhhYdh_T4iFA-kcxx7IGHL0gCgLok-oRnXX5n-4'});
export const oldUploadMarker=(answers,release=OLD_RELEASE)=>'u207v3-'+sha(JSON.stringify({release,answers:Object.entries(answers).sort().map(([id,a])=>[id,Object.entries(a).sort()]),legacyCommit:'75ac56e'})).slice(0,12);
const sha=b=>createHash('sha256').update(b).digest('hex');
async function regular(dir,path){
 if((await lstat(dir)).isSymbolicLink())throw Error('u207_symlink_root');
 let cursor=dir;
 for(const part of path.split('/')){cursor=join(cursor,part);try{if((await lstat(cursor)).isSymbolicLink())throw Error('u207_symlink:'+path);}catch(e){if(e.code!=='ENOENT')throw e;}}
 return readFile(join(dir,path));
}
export async function syncU207({source,target=root,contract,check=false,activate=false}){
 source=resolve(source);target=resolve(target);
 if(!contract)throw Error('u207_public_contract_required');
 const text=await readFile(contract,'utf8');
 const table=text.split('## 舊站可公開判準')[1]?.split('## 私有資料')[0];
 if(!table)throw Error('u207_old_public_contract_required');
 // Checker comes exclusively from the explicitly authorized OLD-site section.
 const answers=Object.fromEntries([...table.matchAll(/\| (R[01]-[PQ]) \| ([^|]+)\|/g)].map(([,id,v])=>[id,Object.fromEntries([...v.matchAll(/(\w+)=(R[01]-[PQ]-\w+)/g)].map(([,k,a])=>[k,a]))]));
 if(Object.keys(answers).length!==4||Object.values(answers).some(a=>Object.keys(a).length!==3))throw Error('u207_checker_contract');
 const data=JSON.parse(text.match(/```json\s*([\s\S]*?)```/)[1]);
 const datasets=data.datasets.map(({expected,...i})=>{
  if(JSON.stringify(expected)!==JSON.stringify(answers[i.id])||i.cards.some(c=>!Object.hasOwn(answers[i.id],c.field)))throw Error('u207_contract_mismatch');
  return i;
 });
 const media=JSON.parse(await regular(source,base+'materials/manifest.json'));
 if(media.files.length!==26)throw Error('u207_media_allowlist');
 const paths=['presentation.mjs','view.mjs','submission.mjs','activity.css','materials.mjs','materials/manifest.json','materials/NOTICE.txt',...media.files.map(f=>f.path)].map(p=>base+p);
 const contents=new Map(),sourceFiles={};
 for(const p of paths){if(!p.startsWith(base)||p.split('/').includes('..'))throw Error('u207_source_path');const b=await regular(source,p);sourceFiles[p]=sha(b);contents.set(p,b);}
 for(const f of media.files){const b=contents.get(base+f.path);if(b.length!==f.bytes||sha(b)!==f.sha256)throw Error('u207_media_digest:'+f.path);}
 const localInputs={};
 for(const p of ['tools/sync-dualsite-u207.mjs','assets/dualsite-u207-local.mjs','assets/dualsite-u207-local.css','assets/dualsite-u206-shell.mjs','assets/dualsite-draft.mjs','assets/login.js','shared/activity-flow.mjs'])localInputs[p]=sha(await regular(root,p));
 const fingerprint=sha(JSON.stringify({sourceFiles,localInputs,datasets,answers,legacyCommit:'75ac56e'})),uploadMarker=oldUploadMarker(answers),assetVersion='u207-'+fingerprint.slice(0,12);
 for(const p of ['assets/dualsite-u207-local.mjs','assets/dualsite-u207-local.css'])contents.set(p,await regular(root,p));
 contents.set(base+'local-data.mjs','// Generated OLD-site checker. Exclude from new-site exports.\nexport const DATASETS='+JSON.stringify(datasets)+';\nexport const ANSWERS='+JSON.stringify(answers)+';\nexport const UPLOAD_MARKER='+JSON.stringify(uploadMarker)+';\n');
 const legacyCommit='75ac56e';
 const original=execFileSync('git',['-C',root,'show',legacyCommit+':115-g9/u2-07/index.html'],{encoding:'utf8'});
 const extensionNote='<div class="quest-note"><p>全部為虛構示意資料；本組委託附件就在任務下方。每關答對兩組不同資料才完成，答錯可修正，不扣分。</p><p>第 3、4 關另排時間完成。課內 36～45 分為個人全概念檢核；後測由老師另節安排。舊版紀錄僅供歷史查閱，不代表做過新版題目。</p></div>';
 const extension=original.slice(original.indexOf('const qEsc='),original.indexOf('// 保留活動 ID')).replace(/const qCommon=[^\n]+;/,'const qCommon='+JSON.stringify(extensionNote)+';');
 // 第 3、4 關沿用舊版畫面：補上草稿介面（只讀寫學生欄位；選單只接受既有選項），重新整理可續作。
 const oldReturn="return {get:()=>fields.map(f=>f.value),ready:()=>fields.every(f=>f.value!==''),fill:";
 if(extension.split(oldReturn).length!==2)throw Error('u207_extension_draft_hook');
 const draftExtension=extension.replace(oldReturn,"return {get:()=>fields.map(f=>f.value),draft:()=>fields.map(f=>f.value),restoreDraft:v=>{if(!Array.isArray(v)||v.length!==fields.length||v.some(x=>typeof x!=='string'||x.length>200))return false;v.forEach((x,k)=>{const f=fields[k];if(f.tagName==='SELECT'&&x!==''&&![...f.querySelectorAll('option')].some(o=>o.value===x))return;f.value=x;});return true;},ready:()=>fields.every(f=>f.value!==''),fill:");
 contents.set(base+'legacy-extension.mjs',draftExtension+'\nexport const EXTENSION_ROUNDS=ROUNDS.slice(2);\n');
 let shell=await readFile(join(root,'assets/dualsite-u206-shell.mjs'),'utf8');
 shell=shell.replace("  if (typeof YBS !== 'undefined' && YBS.fullrev) return YBS.mountActivity(cfg);\n",'');
 shell=shell.replace("'../shared/activity-flow.mjs'","'./dualsite-u207-flow.mjs'");
 shell=shell.replace('termWeek: cfg.termWeek, title:', 'termWeek: cfg.termWeek, app: cfg.uploadMarker, title:');
 shell=shell.replace("state === 'ok' ? '✓ 紀錄已上傳給老師'", "state === 'version-conflict' ? '舊版紀錄已存在，新版仍待上傳；請告訴老師。' : state === 'ok' ? '✓ 紀錄已上傳給老師'");
 // This activity cannot derive XP from versionless history.
 shell=shell.replace('s.xp = shellCreateXP(s);','s.xp = null;');
 // Only u2-07 keeps the account banner above its entry card; learning chrome waits for start.
 shell=shell.replace('${learningHeaderHTML(cfg,esc)}', '<div class="u207-learning-header">${learningHeaderHTML(cfg,esc)}</div>');
 shell=shell.replace('function render() {', 'function render(preview = null) {');
 shell=shell.replace('const active = s.teacher || !!s.ident;', 'const active = s.teacher || !!s.ident || !!preview;');
 shell=shell.replace("if (active) $('main').prepend(header); else home.append(header);", "if (s.teacher || s.ident) $('main').prepend(header); else home.append(header);");
 shell=shell.replace('home.hidden = true;', 'home.hidden = !!(s.teacher || s.ident);');
 shell=shell.replace("const student = !s.teacher && !!s.accountUid;", "const student = !s.teacher && (!!s.accountUid || !!preview);");
 shell=shell.replace("s.ident.cls + ' 班 ' + s.ident.seat", "(s.ident || preview).cls + ' 班 ' + (s.ident || preview).seat");
 shell=shell.replace('function showLogin() {', 'function showLogin() {\n    s.header.render();');
 shell=shell.replace("const st = r.student; $('g-whotext').textContent = '你是 ' + st.cls + ' 班 ' + st.seat + ' 號，對嗎？';", "const st = r.student; s.header.render(st); $('g-whotext').textContent = st.cls + ' 班 ' + st.seat + ' 號，準備好開始了嗎？';");
 contents.set('assets/dualsite-u207-shell.mjs',shell);
 let flow=await readFile(join(root,'shared/activity-flow.mjs'),'utf8');
 flow=flow.replace("if (!s.adapter && typeof s.handle.fill === 'function' && !r.manualAttempt)","if (!r.hintExample && !s.adapter && typeof s.handle.fill === 'function' && !r.manualAttempt)");
 // Only this generated activity opts into the lesson completion hooks.
 flow=flow.replace('renderRounds(); fresh(); }', 'renderRounds(); fresh(); s.cfg.onRoundLoaded?.(s); }');
 flow=flow.replace("if ($('b-next')) $('b-next').onclick = () => s.load(next);", "if ($('b-next')) $('b-next').onclick = () => s.load(next);\n    cfg.onRoundPassed?.(s);");
 flow=flow.replace('if (!example) box.innerHTML =','if (r.hintExample) r.hintExample(box);\n    else if (!example) box.innerHTML =');
 contents.set('assets/dualsite-u207-flow.mjs',flow);
 let login=await readFile(join(root,'assets/login.js'),'utf8');
 login=login.replace(/  if \(typeof YBS_FULLREV_CONFIG[\s\S]*?  const CONFIG =/, '  const CONFIG =');
 login=login.replace(/function ybsFullrevFacade\(config\) \{[\s\S]*?\/\/ 登出入口共用提示/, '// 登出入口共用提示');
 login=login.replace("const QKEY = 'ybslab:fq';", "const QKEY = "+JSON.stringify('ybslab:fq:'+uploadMarker)+";\n  const releaseApp = "+JSON.stringify(uploadMarker)+";");
 login=login.replaceAll("'ybslab:fq'",JSON.stringify('ybslab:fq:'+uploadMarker));
 login=login.replace("const GKEY = 'ybslab:guest:' + courseCode", "const GKEY = "+JSON.stringify('ybslab:guest:'+uploadMarker+':')+" + courseCode");
 login=login.replace(/app:\s*'ybs'/g, 'app: releaseApp');
 login=login.replace("if (locked) try { if ((await ref.get({source:'server'})).exists) return true; }", "if (locked) try { const existing=await ref.get({source:'server'}); if(existing.exists) { if(existing.data().app===releaseApp) return true; throw Object.assign(Error('version-conflict'),{code:'version-conflict'}); } }");
 login=login.replace('done = (await ref.get()).exists;', "const existing=await ref.get(); done=existing.exists && existing.data().app===releaseApp; if(existing.exists&&!done) conflict=true;");
 login=login.replace('const attempted = new Set(), completed = new Set();','const attempted = new Set(), completed = new Set(); let conflict=false;');
 login=login.replace('// 一關只能有一筆：',"if(e?.code==='version-conflict') conflict=true;\n          // 一關只能有一筆：");
 login=login.replace("onStatus(pending ? (!fb.auth.currentUser", "onStatus(pending ? (conflict ? 'version-conflict' : !fb.auth.currentUser");
 login=login.replace('function submit(item) {',"function submit(item) {\n    if(item.activity!==9||item.app!==releaseApp) return;");
 // Anonymous clients cannot read existing rows: only this release's local receipt proves success.
 login=login.replace("done = /^(?:firestore\\/)?already-exists$/.test(e?.code || '') || readGuest().receipts.includes(proof);",'done = readGuest().receipts.includes(proof);');
 contents.set('assets/dualsite-u207-login.js',login);
 let html=await readFile(join(root,'115-g9/u2-06/index.html'),'utf8');
 html=html.replaceAll('志工回覆整理所｜第 14 週','志工成果展｜第 15 週').replaceAll('u2-06/activity.css','u2-07/activity.css');
 html=html.replace(/assets\/login\.js\?v=[\w.-]+/,'assets/dualsite-u207-login.js?v='+assetVersion);
 html=html.replace(/<script src="\.\.\/\.\.\/assets\/fullrev-config\.js[^>]*><\/script>\n/,'');
 html=html.replace(/import \{SHELL\}[\s\S]*?window.APP=SHELL\(localConfig\(\)\);/,"import {mountOldIndividual} from '../../assets/dualsite-u207-local.mjs?v="+assetVersion+"';\nwindow.APP=await mountOldIndividual();");
 html=html.replace('</head>','<link rel="stylesheet" href="../../assets/dualsite-u207-local.css?v='+assetVersion+'">\n</head>');
 // 內層模組（外框、流程、草稿）也跟著本次內容版本更新，避免入口換版而依賴仍用舊快取。
 const importMap={imports:Object.fromEntries(['dualsite-u207-shell.mjs','dualsite-u207-flow.mjs','dualsite-draft.mjs'].map(f=>['../../assets/'+f,'../../assets/'+f+'?v='+assetVersion]))};
 html=html.replace(/<script type="importmap">[\s\S]*?<\/script>\n/,'');
 html=html.replace('</head>','<script type="importmap">'+JSON.stringify(importMap)+'</script>\n</head>');
 contents.set('115-g9/u2-07/shared.html',html);
 if(activate)contents.set('115-g9/u2-07/index.html',html);
 const files=Object.fromEntries([...contents].map(([p,b])=>[p,sha(b)]));
 const provenance={generated:'DO NOT EDIT: tools/sync-dualsite-u207.mjs',schema:'u207-old-independent-v3',sourceFingerprint:fingerprint,sourceFiles,localInputs,legacyCommit,release:OLD_RELEASE,uploadMarker,assetVersion,files};
 contents.set(base+'generated.json',JSON.stringify(provenance,null,2)+'\n');
 for(const [p,d] of Object.entries(sourceFiles))if(sha(await regular(source,p))!==d)throw Error('u207_source_changed:'+p);
 // Validate all destinations before the first write.
 for(const [p,b] of contents){try{const installed=await regular(target,p);if(check&&sha(installed)!==sha(b))throw Error('u207_installed_drift:'+p);}catch(e){if(check||e.code!=='ENOENT')throw e;}}
 if(!check)for(const [p,b] of contents){await mkdir(dirname(join(target,p)),{recursive:true});await writeFile(join(target,p),b);}
 return {status:'passed',mode:check?'check':'sync',files:contents.size,sourceFingerprint:fingerprint,uploadMarker,currentPageOverwritten:activate};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const args=process.argv.slice(2),flags={};
 while(args.length){const a=args.shift();if(['--check','--activate'].includes(a))flags[a]=true;else if(['--source','--contract'].includes(a)&&args.length)flags[a]=args.shift();else throw Error('usage: --source SOURCE --contract W1_CONTRACT [--check] [--activate]');}
 console.log(JSON.stringify(await syncU207({source:flags['--source'],contract:flags['--contract'],check:!!flags['--check'],activate:!!flags['--activate']})));
}
