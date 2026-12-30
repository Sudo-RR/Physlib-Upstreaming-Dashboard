import test from 'node:test';
import assert from 'node:assert/strict';
import {classifyLemma} from '../scripts/lemmas.mjs';
import {lemmaHeader} from '../scripts/register.mjs';

test('explicit lemma and theorem headers only',()=>{
 for(const s of ['@[simp] protected lemma a','public theorem x','lemma y'])assert(lemmaHeader.test(s));
 for(const s of ['def lemmaName','instance Foo','-- lemma a','example : True'])assert(!lemmaHeader.test(s));
});
test('classify statement and proof independently including same-file helpers',()=>{
 const core=[{id:'SpaceTime',kind:['type']}];
 const row={id:'foo',core,alpha:[],valueAvailable:true,hasSorry:false,warnings:['alpha-imports'],dependants:[]};
 const check=change=>classifyLemma({...row,...change}).status;
 assert.equal(check({}),'candidate');
 assert.equal(check({core:[]}), 'other');
 assert.equal(check({core:[{id:'foo',kind:['value']}]}),'other');
 assert.equal(check({alpha:[{id:'helper',kind:['value']}]}),'proof');
 assert.equal(check({alpha:[{id:'helper',kind:['type','value']}]}),'statement');
 assert.equal(check({valueAvailable:false}),'unknown');
 assert.equal(check({hasSorry:true}),'unknown');
 assert.equal(check({hasSorry:undefined,warnings:['proof-placeholder']}),'unknown');
});
