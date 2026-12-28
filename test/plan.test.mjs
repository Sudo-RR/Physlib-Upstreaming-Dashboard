import test from 'node:test';
import assert from 'node:assert/strict';
import {prepare,schedulePlan,csvCell} from '../site/plan.js';
import {planner} from '../scripts/planner.mjs';
const units=[[],[0],[0],[1,2],[1]].map((deps,i)=>({i,deps,out:[[1,2],[3,4],[3],[],[]][i],wave:[1,2,2,3,3][i],files:['f'+i],fields:[i?'QM':'Math'],results:[]}));
prepare(units);
test('impact filter includes out-of-field prerequisites and excludes shared unlocks',()=>{
 const p=schedulePlan(units,{area:'QM',min:1});
 assert.deepEqual([...p.roots],[1]);
 assert.deepEqual(p.waves.flat().map(u=>u.i),[0,1]);
 assert.equal(units[1].score,1);
});
test('target includes shared dependencies once in wave order',()=>{
 assert.deepEqual(schedulePlan(units,{target:'f3'}).waves.map(g=>g.map(u=>u.i)),[[0],[1,2],[3]]);
});
test('planner preserves per-file attribution inside cycles',()=>{
 const p=planner({units:[{files:['a','b'],results:['x']}]},{rows:[{id:'x',path:'b',line:4,provenance:{author:'Ada'}}]});
 assert.deepEqual(p.units[0].declarations,[[],[['x','Ada',4]]]);
 assert.equal(csvCell('=foo'),'"\'=foo"');
});
