import test from 'node:test';
import assert from 'node:assert/strict';
import {credits} from '../scripts/credits.mjs';
import {graphRows,impacts,fileCount} from '../site/waves.js';
test('prior waves are satisfied and shared moves receive no solo credit',()=>{
 const rows=[[],[0],[0],[0,1],[1,2],[2]].map((pending,i)=>({i,pending,files:['a'],level:[1,2,2,3,3,3][i],blocked:i===5}));
 const impact=impacts(rows);
 assert.equal(fileCount(impact.get(0)),2);
 assert.deepEqual(impact.get(1),[rows[3]]);
 assert.deepEqual(impact.get(2),[]);
 const view=graphRows([rows[1]],new Map(rows.map(u=>[u.i,u])),impact);
 assert.deepEqual(view.map(u=>u.i),[0,1,3]);
});
test('credits prefer source headers and identify inferred names',()=>{
 assert.equal(credits('/-\nAuthors: A, B\n-/\nimport X',['C']),'A, B');
 assert.equal(credits('', ['A','A']),'A (Git declaration credits)');
 assert.equal(credits('', []),'Uncredited');
});
