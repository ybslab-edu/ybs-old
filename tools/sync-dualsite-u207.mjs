// Offline scaffold sync only; never overwrites the current index.html or shared u2-06 files.
import {readFile,writeFile,mkdir,mkdtemp,rm,lstat} from 'node:fs/promises';
import {join,dirname,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const root=fileURLToPath(new URL('..',import.meta.url));
const sha=b=>createHash('sha256').update(b).digest('hex');
export async function syncU207({source,target=root,check=false}){
 source=resolve(source);target=resolve(target);
 const {exportU207,U207_PUBLIC_FILES}=await import(pathToFileURL(join(source,'tools/export-u207-scaffold.mjs')));
 const parent=await mkdtemp(join(tmpdir(),'u207-sync-'));
 try{
 const candidate=await exportU207({sourceRepo:source,output:join(parent,'candidate'),shared:true});
 const exported=JSON.parse(await readFile(join(candidate.output,'manifest.json')));
 const files=Object.fromEntries(Object.entries(exported.files).filter(([p])=>p.startsWith('old/')).map(([p,d])=>[p.slice(4),d]));
 const manifestPath='shared/activities/u2-07/generated.json';
 const manifest={generated:'DO NOT EDIT: tools/sync-dualsite-u207.mjs',schema:'u207-scaffold-v1',purpose:'offline-preview-only',sourceFingerprint:exported.sourceFingerprint,sourceFiles:exported.sourceFiles,files};
 const contents=[];
 // Complete all checks before writing. Shared u2-06 dependencies must already be identical.
 for(const [path,digest] of Object.entries(files)){
 if(![...U207_PUBLIC_FILES,'115-g9/u2-07/shared.html'].includes(path))throw Error('u207_sync_allowlist');
 const bytes=await readFile(join(candidate.output,'old',path));if(sha(bytes)!==digest)throw Error('u207_export_drift');
 let cursor=target;for(const part of path.split('/')){try{cursor=join(cursor,part);if((await lstat(cursor)).isSymbolicLink())throw Error('u207_sync_symlink');}catch(e){if(e.code!=='ENOENT')throw e;}}
 if(check||['shared/activity-shell.mjs','shared/activity-flow.mjs'].includes(path)){
 if(sha(await readFile(join(target,path)))!==digest)throw Error('u207_installed_drift:'+path);
 }else contents.push([path,bytes]);
 }
 const bytes=JSON.stringify(manifest,null,2)+'\n';
 if(check){if(await readFile(join(target,manifestPath),'utf8')!==bytes)throw Error('u207_manifest_drift');}
 else for(const [path,content] of [...contents,[manifestPath,bytes]]){await mkdir(dirname(join(target,path)),{recursive:true});await writeFile(join(target,path),content);}
 return {status:'passed',mode:check?'check':'sync',files:Object.keys(files).length,sourceFingerprint:manifest.sourceFingerprint,currentPageOverwritten:false};
 }finally{await rm(parent,{recursive:true,force:true});}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const args=process.argv.slice(2),check=args.at(-1)==='--check';if(check)args.pop();
 if(args.length!==2||args[0]!=='--source')throw Error('usage: --source SOURCE [--check]');
 console.log(JSON.stringify(await syncU207({source:args[1],check})));
}
