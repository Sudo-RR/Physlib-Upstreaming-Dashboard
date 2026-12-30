// Compare full vs incremental graph extraction on saved native JSONL revisions.
// Each input must contain all constants for that revision in chronological order.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {usage} from './activity.mjs';
const inputs=process.argv.slice(2);
if(inputs.length<2)throw Error('Supply at least two alpha-native JSONL snapshots');
let previous=new Map(),fullMs=0,incrementalMs=0,changed=0,total=0;
for(const file of inputs){
 const rows=fs.readFileSync(file,'utf8').trim().split('\n').map(x=>JSON.parse(x));
 let start=performance.now();
 const full=usage(rows);
 fullMs+=performance.now()-start;
 start=performance.now();
 const next=new Map(),merged={};
 for(const [name,group] of Object.entries(Object.groupBy(rows,x=>x.module))){
   const key=JSON.stringify(group);
   let entry=previous.get(name);
   total++;
   if(entry?.key!==key){entry={key,edges:usage(group)};changed++}
   next.set(name,entry);
   for(const [target,users] of Object.entries(entry.edges))(merged[target]??=[]).push(...users);
 }
 for(const users of Object.values(merged))users.sort();
 incrementalMs+=performance.now()-start;
 assert.deepEqual(merged,full);
 previous=next;
}
console.log({fullMs,incrementalMs,changed,total});
