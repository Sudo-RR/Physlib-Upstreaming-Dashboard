import {components,schedule,roadmap} from '../scripts/roadmaps.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
test('long chains, diamonds, and cycles',()=>{
 const d=Array.from({length:20000},(_,i)=>i?[i-1]:[]);
 assert.equal(components(d).length,d.length);
 assert.equal(schedule(d).depth[0],19999);
 assert.deepEqual([...schedule([[],[0],[0],[1,2]]).wave],[0,1,1,2]);
 assert.throws(()=>schedule([[1],[0]]));
});
test('retain generated dependencies, bundle cycles, propagate unknowns and PRs',()=>{
 const m=(x,...imports)=>({id:'PhyslibAlpha.'+x,path:'PhyslibAlpha/'+x+'.lean',area:x,alphaImports:imports.map(y=>'PhyslibAlpha.'+y),prs:x==='B'?[{number:17}]:[],blockers:[]});
 const s={source:{revision:'abc'},modules:[m('A','B'),m('B','A'),m('C'),m('D','X'),m('E','D')]};
 const reg={revision:'abc',rows:[{module:'PhyslibAlpha.A',id:'a',apiMap:{label:'map'}}]};
 const {units,streams}=roadmap(s,reg,[{module:'PhyslibAlpha.C',type:[],value:[{module:'PhyslibAlpha.B'}]}]);
 assert.equal(streams,2);assert.equal(units.length,4);
 const a=units.find(u=>u.results.includes('a'));
 assert.deepEqual(a.prs,[17]);assert.equal(a.unlocks,1);assert.deepEqual(a.maps,['map']);
 assert.equal(units.filter(u=>u.blocked).length,2);
 assert.equal(units[a.out[0]].wave,2);
 assert.throws(()=>roadmap(s,{...reg,revision:'x'},[]));
});
