import {readFileSync} from 'node:fs';
import {posix} from 'node:path';
import {Element} from './activity-dom.mjs';

// 執行新入口的實際模組；每個模組保留獨立作用域，不複製產題或判題。
export function source({shell=false,mount=true}={}){
 const modules=new Map();
 function visit(path){
  if(modules.has(path))return;
  modules.set(path,'');const names=[];
  let code=readFileSync(new URL('../../'+path,import.meta.url),'utf8')
   .replace(/^import\s*\{([^}]+)\}\s*from\s*['"]([^'"]+)['"];?/gm,(_,bindings,relative)=>{
    const dependency=posix.normalize(posix.join(posix.dirname(path),relative));visit(dependency);
    return 'const {'+bindings.replace(/\s+as\s+/g,':')+'}=__load('+JSON.stringify(dependency)+');';
   });
  code=code.replace(/export ((?:async )?function|const) (\w+)/g,(_,kind,name)=>{names.push(name);return kind+' '+name;})
   .replace(/^export \{([^}]+)\};?/gm,(_,exports)=>{names.push(...exports.split(',').map(s=>s.trim()));return '';})
   .replaceAll('import.meta.url',JSON.stringify('http://127.0.0.1/'+path));
  modules.set(path,'function(){'+code+'\nreturn {'+names.join(',')+'};}');
 }
 visit('assets/dualsite-u207-local.mjs');
 return readFileSync(new URL('../../assets/xp.js',import.meta.url),'utf8')+'\nconst __modules={'+[...modules].map(([path,code])=>JSON.stringify(path)+':'+code).join(',')+'};\n'+
  'const __cache={};const __load=p=>__cache[p]||(__cache[p]=__modules[p]());\n'+
  (shell?'const SHELL=__load("assets/dualsite-u207-shell.mjs").SHELL;\n':'')+
  (mount?'const config=__load("assets/dualsite-u207-local.mjs").localConfig({});const ROUNDS=config.rounds;const APP=SHELL(config);':'');
}

export const globals={structuredClone,URL,Option:class extends Element{
 constructor(text,value){super('option');this.textContent=text;this.value=value;}
}};
