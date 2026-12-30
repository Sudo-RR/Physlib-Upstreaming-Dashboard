import test from 'node:test';
import assert from 'node:assert/strict';
import {classifyEdit,usage,adoption,windows} from '../scripts/activity.mjs';
import {recommend} from '../site/register-model.js';

test('maintenance evidence never overrides new mathematics or docs',()=>{
 const old='lemma a : True := by exact Module.End.one_apply';
 const next=old.replace('Module.End.one_apply','one_apply_eq_self');
 assert.equal(classifyEdit(old,next,true),'compatibility');
 assert.equal(classifyEdit(old,next,false),'development or uncertain');
 for(const edit of ['\nlemma b : True := trivial','\n/-- Explains the bound -/','\n  ring'])
   assert.equal(classifyEdit(old,next+edit,true),'development or uncertain');
 assert.equal(classifyEdit(old,'import Mathlib\n'+old),'maintenance');
 assert.equal(classifyEdit('lemma a : True := by sorry','lemma a : True := trivial',true),'development or uncertain');
});
const target='PhyslibAlpha/A.lean',user='PhyslibAlpha/B.lean';
const row={module:'PhyslibAlpha.B',type:[{module:'PhyslibAlpha.A',id:'x'}],value:[{module:'PhyslibAlpha.A',id:'y'}]};
const now=400*86400000;
const commits=[{time:now-1,sha:'b',changes:[]},{time:1,sha:'a',changes:[]}];
test('native references deduplicate, renames and unused imports add no users',()=>{
 const graph=usage([row,row]);
 assert.deepEqual(graph,{[target]:[user]});
 const lookup=adoption(commits,now,k=>k==='a'?{}:graph);
 for(const d of windows)assert.deepEqual(lookup(target)[d],{complete:true,added:[{time:now-1,sha:'b',user}]});
 const moved='PhyslibAlpha/C.lean';
 const change={status:'R',from:user,to:moved};
 const same=adoption([{...commits[0],changes:[change]},commits[1]],now,k=>k==='a'?graph:{[target]:[moved]});
 assert.deepEqual(same(target)[30].added,[]);
 assert.equal(adoption(commits,now,()=>null)(target)[30].complete,false);
 assert.equal(adoption(commits,now,()=>({}))(target)[30].added.length,0);
});
test('each signal independently protects a file, missing evidence fails closed',()=>{
 const r={age:99,idle:0,developmentIdle:80,adoption:{30:{complete:true,added:[]}},counts:{0:1,30:1},peers:[],prs:[],warnings:[],needs:1};
 assert.equal(recommend(r,30),'Review for deletion');
 for(const change of [{developmentIdle:1},{counts:{0:0,30:1}},{adoption:{30:{complete:true,added:[{}]}}}])
   assert.equal(recommend({...r,...change},30),'Continue development');
 assert.equal(recommend({...r,adoption:{}},30),'Undetermined');
 assert.equal(recommend({...r,used:2},30),'Resolve blocker');
});
test('API changes require bump evidence and preserve mixed mathematical changes',()=>{
 const old="lemma test := div_left_inj' h";
 const next='lemma test := div_left_inj₀ h';
 assert.equal(classifyEdit(old,next,true),'compatibility');
 assert.equal(classifyEdit(old,next,false),'development or uncertain');
 assert.equal(classifyEdit(old,next+'\nlemma new_result : True := trivial',true),'development or uncertain');
});
