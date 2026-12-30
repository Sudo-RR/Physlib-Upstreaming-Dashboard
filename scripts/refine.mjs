import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {scanSource} from './snapshot.mjs';

export function compile(dir,input){
 const run=spawnSync('lake',['env','lean','--stdin'],{cwd:dir,input,encoding:'utf8',timeout:120000});
 return run.status===0?'passed':run.error?'unavailable':'failed';
}

export function refine(snapshot,native,dir,check=compile){
 const modules=new Map(snapshot.modules.map(m=>[m.id,m]));
 const source=new Map(snapshot.modules.map(m=>[m.id,fs.readFileSync(path.join(dir,m.path),'utf8')]));
 const owned=new Set(native.map(c=>c.module));
 const umbrellas=new Set([...source].filter(([id,s])=>!owned.has(id)&&scanSource(s).umbrella).map(([id])=>id));
 const used=new Map(), imported=new Set(snapshot.modules.flatMap(m=>m.alphaImports));
 for(const c of native){
   if(!used.has(c.module))used.set(c.module,new Map());
   const refs=used.get(c.module);
   for(const r of [...c.type,...c.value]){
     if(r.module===c.module||!r.module.startsWith('PhyslibAlpha.'))continue;
     if(!refs.has(r.module))refs.set(r.module,new Set());
     refs.get(r.module).add(r.id);
   }
 }
 const original=new Map(), refined=new Map(), evidence={};
 for(const m of modules.values()){
   const refs=used.get(m.id)||new Map();
   const candidates=m.alphaImports.filter(x=>umbrellas.has(x)&&!refs.has(x));
   let status='unchanged';
   const via=new Set(candidates);
   for(const id of via)for(const x of modules.get(id)?.alphaImports||[])via.add(x);
   const replacements=[...refs.keys()].filter(x=>via.has(x)&&!m.alphaImports.includes(x));
   if(candidates.length&&!umbrellas.has(m.id)){
     // Keep re-exports if another Alpha module might rely on them.
     status='retained';
     if(!imported.has(m.id)&&[...via].every(x=>modules.has(x))){
       const removed=new Set();
       const proposal=source.get(m.id).replace(/^([ \t]*(?:public[ \t]+)?import[ \t]+)([\w.']+)[ \t]*$/gm,(line,prefix,id)=>{
         if(!candidates.includes(id))return line;
         removed.add(id);
         return removed.size===1?replacements.map(x=>prefix+x).join('\n'):'';
       });
       if(removed.size===candidates.length)status=check(dir,proposal);
     }
   }
   const before=[...new Set([...m.alphaImports,...refs.keys()])];
   const after=before.filter(x=>status!=='passed'||!candidates.includes(x));
   original.set(m.id,before);
   refined.set(m.id,after);
   evidence[m.path]={status,imports:m.alphaImports,edges:before.map(id=>({
     id,included:after.includes(id),kind:!m.alphaImports.includes(id)?'transitive usage':
       umbrellas.has(id)?'umbrella':modules.has(id)?'direct import':'unresolved',
     declarations:[...(refs.get(id)||[])].sort()
   }))};
 }
 function count(graph,id){
   const seen=new Set([id]);
   for(const x of seen)for(const y of graph.get(x)||[])seen.add(y);
   return seen.size-1;
 }
 for(const m of modules.values())Object.assign(evidence[m.path],{
   original:count(original,m.id),refined:count(refined,m.id)});
 return {evidence,modules:snapshot.modules.map(m=>({...m,alphaImports:refined.get(m.id)}))};
}
