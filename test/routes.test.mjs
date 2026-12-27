import test from 'node:test';
import assert from 'node:assert/strict';
import {route,closure} from '../site/routes.js';
const units=[[],[0],[0],[1,2],[]].map((deps,i)=>({i,deps,out:[[1,2],[3],[3],[],[]][i],wave:[1,2,2,3,1][i],blocked:i===4}));
test('target includes shared dependencies once and excludes unrelated work',()=>{
 const p=route(units,[3],new Set());
 assert.equal(p.rows.length,4);
 assert.deepEqual(p.chain,[0,1,3]);
 assert.equal(p.rows[0].unlocks,2);
 assert.equal(closure(units,[0],'out').size,4);
});
test('simulation respects all prerequisites and unresolved blockers',()=>{
 const p=route(units,[3,4],new Set([0,1]));
 assert.deepEqual(p.rows.filter(u=>u.ready).map(u=>u.i),[2]);
 assert.deepEqual(p.chain,[2,3]);
 assert.equal(p.rows.find(u=>u.i===2).unlocks,1);
 assert.equal(route(units,[3],new Set([0,1,2,3])).rows.length,0);
});
