import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {refine} from '../scripts/refine.mjs';
import {roadmap} from '../scripts/roadmaps.mjs';
import {scanSource} from '../scripts/snapshot.mjs';

test('only successful joint Lean validation removes a structural umbrella',t=>{
 const dir=fs.mkdtempSync('/tmp/alpha-');
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 fs.mkdirSync(dir+'/PhyslibAlpha');const files={A:'def a := 1',B:'notation "beta" => 2',U:'module\npublic import PhyslibAlpha.A\npublic import PhyslibAlpha.B',
   V:'import PhyslibAlpha.U',C:'import PhyslibAlpha.V\nimport PhyslibAlpha.B\ndef c := a'};
 const modules=Object.entries(files).map(([k,s])=>{
   fs.writeFileSync(dir+'/PhyslibAlpha/'+k,s);
   return {id:'PhyslibAlpha.'+k,path:'PhyslibAlpha/'+k,alphaImports:scanSource(s).imports,prs:[],blockers:[]};
 });
 const snapshot={modules,source:{revision:'test'}};
 const ref={module:'PhyslibAlpha.A',id:'a'};
 const native=[{module:'PhyslibAlpha.C',type:[ref],value:[ref]}];
 for(const status of ['failed','unavailable','passed']){
   const result=refine(snapshot,native,dir,(_,s)=>{
     assert.equal(s,'import PhyslibAlpha.A\nimport PhyslibAlpha.B\ndef c := a');
     return status;
   });
   const c=result.evidence['PhyslibAlpha/C'];
   assert.equal(c.original,4);
   assert.equal(c.refined,status==='passed'?2:4);
   assert.deepEqual(c.edges.find(x=>x.id===ref.module).declarations,['a']);
   const plan=roadmap({...snapshot,modules:result.modules},{revision:'test',rows:[]},native);
   assert.equal(plan.units.find(u=>u.files.includes('PhyslibAlpha/C')).wave,status==='passed'?2:4);
 }
});
