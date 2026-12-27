import test from 'node:test';
import assert from 'node:assert/strict';
import {selectRows} from '../site/register-model.js';
const row=(id,field,author,created,age,indicator,coupling,apiMap)=>({id,field,path:id+'.lean',provenance:author?{author,created}:null,age,indicator,coupling,apiMap});
const rows=[row('C','QuantumMechanics',null,null,null,'red',8,null),row('B','ClassicalMechanics','Alice','2026-01-01',300,'yellow',2,{label:'Hamiltonian',source:'manual'}),row('A','ClassicalMechanics','Bob','2026-12-01',26,'green',0,{label:'Dynamics',source:'inferred'})];
const ids=(f,k='id',d=1)=>selectRows(rows,f,k,d).map(r=>r.id);
test('all register filters combine; zeros and unknown dates stay distinct',()=>{
 assert.deepEqual(ids({field:'ClassicalMechanics',author:'Alice',api:'manual',indicator:'yellow',from:'2026-01-01',to:'2026-02-01',min:'100',max:'350','map-search':'hamilton'}),['B']);
 assert.deepEqual(ids({max:'0'}),[]);
 assert.deepEqual(ids({provenance:'unknown'}),['C']);
 assert.deepEqual(ids({search:'a.lean'}),['A']);
 assert.deepEqual(ids({api:'none'}),['C']);
 assert.deepEqual(ids({from:'2026-12-01'}),['A']);
});
test('all columns sort, unknowns last regardless of direction',()=>{
 assert.deepEqual(ids({},'id',-1),['C','B','A']);
 assert.deepEqual(ids({},'field'),['A','B','C']);
 assert.deepEqual(ids({},'author'),['B','A','C']);
 assert.deepEqual(ids({},'created',-1),['A','B','C']);
 assert.deepEqual(ids({},'age',-1),['B','A','C']);
 assert.deepEqual(ids({},'coupling',-1),['C','B','A']);
 assert.deepEqual(ids({},'api'),['A','B','C']);
});
test('creation dates sort and filter by UTC instant, not author timezone string',()=>{
 const x=[row('X','Physics','A','2026-12-01T00:15:00+02:00',1,'green',0,null),row('Y','Physics','B','2026-11-30T23:00:00Z',1,'green',0,null)];
 assert.deepEqual(selectRows(x,{from:'2026-11-30',to:'2026-11-30'},'created',1).map(r=>r.id),['X','Y']);
});
