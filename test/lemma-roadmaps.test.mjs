import test from 'node:test';
import assert from 'node:assert/strict';
import {lemmaRoadmaps} from '../scripts/lemma-roadmaps.mjs';
import {setup,scope,taskKey} from '../site/lemma-plan.js';
const module='PhyslibAlpha.A';
const ref=id=>({id,module});
const row=(id,type=[],value=[])=>({id,module,type:type.map(ref),value:value.map(ref),valueAvailable:true});
function fixture(native){
 const graph=lemmaRoadmaps({source:{revision:'abc'},modules:[{id:module,path:'PhyslibAlpha/A.lean',area:'A',prs:[{number:7}]}]},
 {revision:'abc',rows:['L','A','B','C'].map(ref)},{revision:'abc',rows:[{id:'L',status:'statement'}]},native);
 const index=setup(graph.units);
 return {index,units:graph.units,plan:scope(graph.units,{target:'L'})};
}
test('same-file definitions and proof helpers precede goals in parallel waves',()=>{
 const {index,units,plan}=fixture([row('L',['C'],['B','C']),row('C',['A']),row('A'),row('B'),row('unused')]);
 assert.deepEqual(plan.waves.map(g=>g.map(u=>u.files[0]).sort()),[['A','B'],['C'],['L']]);
 assert.deepEqual(index.get('L').members[0].proof,['B','C']);
 assert.equal(index.get('L').blocked,false);
 assert.deepEqual(index.get('L').members[0].prs,[7]);
 assert.equal(index.get('C').score,1);
 assert.equal(scope(units,{tier:'candidate'}).included.size,0);
 assert.equal(scope(units,{field:'A'}).included.size,4);
 assert.equal(scope(units,{target:'missing'}).included.size,0);
 assert(!index.has('unused'));
});
test('unregistered helpers are traversed and flag consumers for review',()=>{
 const {index}=fixture([row('L',[],['hidden']),row('hidden',['A','missing']),row('A')]);
 assert(index.get('L').blocked);
 assert(index.get('missing').blocked);
 assert.equal(index.get('A').wave,1);
 assert.equal(index.get('L').wave,3);
});
test('mutual groups share an isolated storage key and placeholder flags propagate',()=>{
 const {index}=fixture([row('L',['A']),row('A',['B']),row('B',['A'],['C']),{...row('C'),hasSorry:true}]);
 assert.equal(index.get('A'),index.get('B'));
 assert.equal(index.get('L').blocked,true);
 assert.equal(taskKey(index.get('A')),taskKey({files:['B','A']}));
 assert(!taskKey(index.get('A')).startsWith('physlib-plan:'));
});
