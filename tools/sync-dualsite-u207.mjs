// Offline export: shared teaching files remain byte-identical to their source.
import {readFile,writeFile,mkdir,lstat} from 'node:fs/promises';
import {join,dirname,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
const root=fileURLToPath(new URL('..',import.meta.url)),base='shared/activities/u2-07/';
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
 for(const p of ['tools/sync-dualsite-u207.mjs','assets/dualsite-u207-local.mjs','assets/dualsite-u207-local.css','assets/dualsite-u206-shell.mjs','assets/login.js','shared/activity-flow.mjs'])localInputs[p]=sha(await regular(root,p));
 const fingerprint=sha(JSON.stringify({sourceFiles,localInputs,datasets,answers,legacyCommit:'75ac56e'})),uploadMarker='u207v3-'+fingerprint.slice(0,12);
 for(const p of ['assets/dualsite-u207-local.mjs','assets/dualsite-u207-local.css'])contents.set(p,await regular(root,p));
 contents.set(base+'local-data.mjs','// Generated OLD-site checker. Exclude from new-site exports.\nexport const DATASETS='+JSON.stringify(datasets)+';\nexport const ANSWERS='+JSON.stringify(answers)+';\nexport const UPLOAD_MARKER='+JSON.stringify(uploadMarker)+';\n');
 const legacyCommit='75ac56e';
 const original=execFileSync('git',['-C',root,'show',legacyCommit+':115-g9/u2-07/index.html'],{encoding:'utf8'});
 contents.set(base+'legacy-extension.mjs',original.slice(original.indexOf('const qEsc='),original.indexOf('// 保留活動 ID'))+'\nexport const EXTENSION_ROUNDS=ROUNDS.slice(2);\n');
 let shell=await readFile(join(root,'assets/dualsite-u206-shell.mjs'),'utf8');
 shell=shell.replace("  if (typeof YBS !== 'undefined' && YBS.fullrev) return YBS.mountActivity(cfg);\n",'');
 shell=shell.replace("'../shared/activity-flow.mjs'","'./dualsite-u207-flow.mjs'");
 shell=shell.replace('termWeek: cfg.termWeek, title:', 'termWeek: cfg.termWeek, app: cfg.uploadMarker, title:');
 shell=shell.replace("state === 'ok' ? '✓ 紀錄已上傳給老師'", "state === 'version-conflict' ? '舊版紀錄已存在，新版仍待上傳；請告訴老師。' : state === 'ok' ? '✓ 紀錄已上傳給老師'");
 // This activity cannot derive XP from versionless history.
 shell=shell.replace('s.xp = shellCreateXP(s);','s.xp = null;');
 contents.set('assets/dualsite-u207-shell.mjs',shell);
 let flow=await readFile(join(root,'shared/activity-flow.mjs'),'utf8');
 flow=flow.replace("if (!s.adapter && typeof s.handle.fill === 'function' && !r.manualAttempt)","if (!r.hintExample && !s.adapter && typeof s.handle.fill === 'function' && !r.manualAttempt)");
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
 html=html.replace('assets/login.js?v=20261130hidden1','assets/dualsite-u207-login.js?v='+uploadMarker);
 html=html.replace(/<script src="\.\.\/\.\.\/assets\/fullrev-config\.js[^>]*><\/script>\n/,'');
 html=html.replace(/import \{SHELL\}[\s\S]*?window.APP=SHELL\(localConfig\(\)\);/,"import {mountOldIndividual} from '../../assets/dualsite-u207-local.mjs?v="+uploadMarker+"';\nwindow.APP=await mountOldIndividual();");
 html=html.replace('</head>','<link rel="stylesheet" href="../../assets/dualsite-u207-local.css">\n</head>');
 contents.set('115-g9/u2-07/shared.html',html);
 if(activate)contents.set('115-g9/u2-07/index.html',html);
 const files=Object.fromEntries([...contents].map(([p,b])=>[p,sha(b)]));
 const provenance={generated:'DO NOT EDIT: tools/sync-dualsite-u207.mjs',schema:'u207-old-independent-v3',sourceFingerprint:fingerprint,sourceFiles,localInputs,legacyCommit,uploadMarker,files};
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
