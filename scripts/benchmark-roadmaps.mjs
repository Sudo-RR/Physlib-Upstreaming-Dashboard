import {components,schedule} from './roadmaps.mjs';
import assert from 'node:assert/strict';
const n=Number(process.argv[2]||100000);
const edges=Array.from({length:n},(_,i)=>i>1?[i-1,i-2]:i?[0]:[]);
const t=performance.now();
assert.equal(components(edges).length,n);
const split=performance.now();
assert.equal(schedule(edges).wave[n-1],n-1);
console.log({nodes:n,sccMs:Math.round(split-t),scheduleMs:Math.round(performance.now()-split)});
