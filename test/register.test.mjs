import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {buildRegister,median,classify,apiMapIndex} from '../scripts/register.mjs';
test('median excludes zero and ties remain yellow',()=>{
 assert.equal(median([0,0,1,3,8,9]),5.5);
 assert.deepEqual([0,1,3,8].map(n=>classify(n,3)),['green','yellow','yellow','red']);
});
test('real graph shape: unique direct coupling, reverse edges, API override, revision pin',()=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'register-'));
 try {
  fs.mkdirSync(path.join(root,'PhyslibAlpha'));
  fs.writeFileSync(path.join(root,'PhyslibAlpha/A.lean'),'theorem a : True := trivial\ntheorem b : True := trivial\ntheorem c : True := trivial\n');
  fs.writeFileSync(path.join(root,'PhyslibAlpha/API-map.md'),'# API\n## Lean References\n1. PhyslibAlpha/A.lean — `a`,\n   `b`\n## References\n');
  assert(apiMapIndex(root).has('PhyslibAlpha/A.lean\0a'));
  assert(apiMapIndex(root).has('PhyslibAlpha/A.lean\0b'));
  const snapshot={source:{revision:'abc'},generatedAt:'2026-12-27T00:00:00Z',modules:[{id:'PhyslibAlpha.A',path:'PhyslibAlpha/A.lean',area:'A',blockers:[]}]};
  const ref={id:'b',module:'PhyslibAlpha.A'};
  const row=(id,line,type=[],value=[])=>({id,module:'PhyslibAlpha.A',line,endLine:line,type,value,valueAvailable:true,internal:false});
  const native={revision:'abc',rows:[row('a',1,[ref],[ref]),row('b',2),row('c',3)]};
  const result=buildRegister({sourceDir:root,snapshot,native,labels:{a:'Manual'},historyFor:()=>new Map()});
  assert.deepEqual(result.rows.map(r=>r.indicator),['yellow','yellow','green']);
  assert.equal(result.rows[0].alpha.length,1);
  assert.equal(result.rows[1].dependants[0].id,'a');
  assert.equal(result.rows[0].apiMap.source,'manual');
  assert.equal(result.rows[1].apiMap.source,'inferred');
  assert.equal(result.rows[2].provenance,null);
  assert.throws(()=>buildRegister({sourceDir:root,snapshot,native:{...native,revision:'other'},labels:{}}),/revision mismatch/);
 } finally {fs.rmSync(root,{recursive:true,force:true})}
});
