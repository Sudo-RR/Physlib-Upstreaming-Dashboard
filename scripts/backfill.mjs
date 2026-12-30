// Isolate historical builds from the live checkout and reuse Lake build products.
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {revisions,usage} from './activity.mjs';

const dir=path.resolve(process.env.PHYSLIB_DIR||'.source/physlib');
const cache=path.resolve('.source/usage'),work=path.resolve('.source/history-build');
const run=(cwd,cmd,...args)=>execFileSync(cmd,args,{cwd,stdio:'inherit'});
const commits=revisions(dir),limit=Number(process.argv[2]||1);
const pending=[];
for(const c of commits){
 if(!fs.existsSync(path.join(cache,c.sha+'.json')))pending.push(c);
 if(c.time<=Date.now()-365*86400000)break;
}
console.log(pending.length,'missing Alpha snapshots');
if(!pending.length)process.exit(0);
fs.mkdirSync(cache,{recursive:true});
run(dir,'git','worktree','add','--detach',work,pending[0].sha);
try{
 for(const c of pending.slice(0,limit)){
   try{
     run(work,'git','checkout','--detach',c.sha);
     run(work,'lake','exe','cache','get');
     run(work,'lake','build','-KCI','Physlib','PhyslibAlpha');
     const file=path.join(work,'usage.jsonl');
     run(work,'lake','env','lean','--run',path.resolve('scripts/extract-alpha.lean'),file);
     const rows=fs.readFileSync(file,'utf8').trim().split('\n').map(x=>JSON.parse(x));
     fs.writeFileSync(path.join(cache,c.sha+'.json'),JSON.stringify(usage(rows)));
   }catch(error){
     console.warn('History gap',c.sha,error.message);
     process.exitCode=1;
   }
 }
}finally{run(dir,'git','worktree','remove','--force',work)}
