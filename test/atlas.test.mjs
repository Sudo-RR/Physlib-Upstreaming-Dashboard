import test from 'node:test';
import assert from 'node:assert/strict';
import {areas,layout} from '../site/atlas.js';
const rows=['Math','Physics','Physics'].map((f,i)=>({i,fields:[f],deps:i?[0]:[],level:i?2:1}));
test('cross-field counts omit simulated prerequisites',()=>{
 assert.equal(areas(rows)[1].links.get('Math'),2);
 assert.equal(areas(rows.slice(1))[0].links.size,0);
});
test('parallel units align without overlapping',()=>{
 const {pos}=layout(rows);
 assert.ok(pos.get(0).x<pos.get(1).x);
 assert.equal(pos.get(1).x,pos.get(2).x);
 assert.ok(pos.get(2).y-pos.get(1).y>56);
});
import {creditLines} from '../site/atlas.js';
test('multi-author credits remain complete and expand node spacing',()=>{
 const names='Jinzheng Li, Nathaneal Sajan, Joseph Tooby-Smith';
 assert.equal(creditLines(names).join(' '),names);
 const {nodeHeight,pos}=layout(rows.map(u=>({...u,credits:[names]})));
 assert.ok(nodeHeight>74);
 assert.ok(pos.get(2).y-pos.get(1).y>nodeHeight);
});
test('nonconsecutive preview columns retain real wave labels and finite geometry',()=>{
 const sparse=rows.map((r,i)=>({...r,level:[2,30,49][i]}));
 const grid=layout(sparse);
 assert.deepEqual(grid.levels,[2,30,49]);
 assert.deepEqual(grid.counts,[1,1,1]);
 assert(Number.isFinite(grid.height));
 assert.equal(grid.width,1040);
});
