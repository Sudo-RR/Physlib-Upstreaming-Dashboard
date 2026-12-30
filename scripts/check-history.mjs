// Run in CI after the live register build, reusing its Lake build directory.
// PHYSLIB_DIR must be a disposable clean checkout.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {usage,adoption,revisions,edits} from './activity.mjs';
import {compile,refine} from './refine.mjs';

const cwd=path.resolve(process.env.PHYSLIB_DIR||'.source/physlib');
const run=(cmd,...args)=>execFileSync(cmd,args,{cwd,stdio:'inherit'});
const git=(...args)=>execFileSync('git',args,{cwd,encoding:'utf8'}).trim();
const after='c2066dcff2e944d6c82bc48c39cbc74c8cca5827';
const before='ed279b32b8f867cc495df834f8a39cf559d0009d';
const commits=revisions(cwd);
const pair=[after,before].map(sha=>commits.find(c=>c.sha===sha));
assert.equal(git('rev-parse',after+'^'),before);
for(const [number,count,active] of [[2405,127,53],[2120,101,36],[2552,5,5]]){
 const c=commits.find(x=>x.title.endsWith('(#'+number+')'));
 const changes=[...edits(cwd,[c]).values()];
 assert.equal(changes.length,count);
 assert.equal(changes.filter(x=>x.substantive).length,active);
 console.log('PR',number,active,'active or uncertain of',count);
}
const provider='PhyslibAlpha/Relativity/General/CoordinateMetric/Basic.lean';
const consumer='PhyslibAlpha/Relativity/General/Einstein/FieldEquation.lean';
const source=git('show',after+':'+consumer);
assert.equal(source.match(/C\.sum_ginvComp_mul_add_gComp\b/g)?.length,2);
assert(!git('ls-tree','--name-only',before,'--',consumer));
if(process.argv.includes('--source-only'))process.exit(0);
assert.equal(process.env.CI,'true','Requires disposable CI checkout');
assert.equal(git('status','--porcelain','--untracked-files=no'),'');
const start=git('rev-parse','HEAD');
const graphs=new Map();
let native;
const cache=path.resolve('.source/usage');
fs.mkdirSync(cache,{recursive:true});
try{
 for(const sha of [before,after]){
   run('git','checkout','--detach',sha);
   run('lake','build','-KCI','Physlib','PhyslibAlpha');
   const output=path.resolve('.source',sha+'.jsonl');
   run('lake','env','lean','--run',path.resolve('scripts/extract-alpha.lean'),output);
   const rows=fs.readFileSync(output,'utf8').trim().split('\n').map(line=>JSON.parse(line));
   native=rows;
   const graph=usage(rows);
   graphs.set(sha,graph);
   fs.writeFileSync(path.join(cache,sha+'.json'),JSON.stringify(graph));
 }
 const events=adoption(pair,pair[0].time,sha=>graphs.get(sha))(provider)[30].added;
 assert.deepEqual(events.filter(e=>e.user===consumer),[{user:consumer,sha:after,time:pair[0].time}]);
 // Compile an import-only wrapper around the actual direct providers.
 const imports=source.match(/^public import PhyslibAlpha\..+$/gm);
 const wrapper='PhyslibAlpha.DashboardValidation';
 const wrapperPath='PhyslibAlpha/DashboardValidation.lean';
 const broad=source.replace(imports.join('\n'),'public import '+wrapper);
 const fixture=fs.mkdtempSync(path.resolve('.source/lean-fixture-'));
 const id=f=>f.slice(0,-5).replaceAll('/','.');
 const providers=imports.map(line=>line.split(' ').at(-1));
 const modules=[{id:id(consumer),path:consumer,alphaImports:[wrapper]},
   {id:wrapper,path:wrapperPath,alphaImports:providers},
   ...providers.map(name=>({id:name,path:name.replaceAll('.','/')+'.lean',alphaImports:[]}))];
 for(const m of modules){
   const file=path.join(fixture,m.path);
   fs.mkdirSync(path.dirname(file),{recursive:true});
   fs.writeFileSync(file,m.id===wrapper?'module\n'+imports.join('\n'):
     m.path===consumer?broad:fs.readFileSync(path.join(cwd,m.path)));
 }
 const olean='.lake/build/lib/lean/PhyslibAlpha/DashboardValidation.olean';
 fs.copyFileSync(path.join(fixture,wrapperPath),path.join(cwd,wrapperPath),fs.constants.COPYFILE_EXCL);
 try{
   run('lake','env','lean','-o',olean,wrapperPath);
   assert.equal(compile(cwd,broad),'passed');
   const result=refine({modules},native,fixture,(_,proposal)=>compile(cwd,proposal));
   assert.equal(result.evidence[consumer].status,'passed');
   assert.equal(compile(cwd,source.replace(/^public import PhyslibAlpha\..+$/gm,'')),'failed');
   console.log('Validated Alpha compilation and adoption',events,result.evidence[consumer]);
 }finally{
   fs.unlinkSync(path.join(cwd,wrapperPath));
   fs.rmSync(path.join(cwd,olean),{force:true});
   fs.rmSync(fixture,{recursive:true,force:true});
 }
}finally{run('git','checkout','--detach',start)}
