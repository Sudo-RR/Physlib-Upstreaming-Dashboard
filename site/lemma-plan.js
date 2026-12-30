import {prepare,schedulePlan} from './plan.js';

export function setup(units){
 const index=new Map();
 for(const u of units){
   // Adapt declaration groups to the shared scheduling and atlas interfaces.
   u.files=u.members.map(n=>n.id);
   u.count=u.files.length;
   u.fields=[...new Set(u.members.map(n=>n.field))];
   u.credits=[...new Set(u.members.map(n=>n.author||'Uncredited'))];
   u.age=Math.max(...u.members.map(n=>n.age??-1));
   for(const n of u.members)index.set(n.id,u);
 }
 prepare(units);
 return index;
}
export function scope(units,{field,tier,target,rank}){
 const allowed=new Set();
 if(!target)for(const u of units)for(const n of u.members)
   if(n.status&&(!field||field===n.field)&&(!tier||tier===n.status))allowed.add(n.id);
 return schedulePlan(units,{target,allowed,order:rank});
}
export const taskKey=u=>'physlib-lemma:'+JSON.stringify([...u.files].sort());

// Page goals first. Shared prerequisites consume context slots only once.
export function wavePage(group,page,size=12,limit=36){
 const pages=Math.max(1,Math.ceil(group.length/size));
 const current=Math.min(pages,Math.max(1,Math.trunc(page)||1));
 const offset=(current-1)*size;
 const tasks=group.slice(offset,offset+size);
 const context=new Set();
 for(const task of tasks)for(const id of task.deps)context.add(id);
 const ids=new Set(tasks.map(t=>t.i));
 for(const id of context)if(ids.size<limit)ids.add(id);
 return {ids,tasks,pages,current,offset,omitted:context.size+tasks.length-ids.size};
}
