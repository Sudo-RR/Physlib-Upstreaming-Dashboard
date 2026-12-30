import assert from 'node:assert/strict';
import {components,schedule} from './roadmaps.mjs';

// Keep the full native closure, including non-public constants. Unmatched
// constants need human review rather than an invented public source name.
export function lemmaRoadmaps(snapshot,register,lemmas,native){
 const {revision,generatedAt}=register;
 assert.equal(snapshot.source.revision,revision);
 assert.equal(lemmas.revision,revision);
 const explicit=new Map(register.rows.map(r=>[r.id,r]));
 const goals=new Map(lemmas.rows.map(r=>[r.id,r.status]));
 const modules=new Map(snapshot.modules.map(m=>[m.id,m]));
 const constants=new Map(native.map(c=>[c.id,c]));
 const ids=new Set(goals.keys()),nodes=[];
 for(const id of ids){
   const c=constants.get(id),row=explicit.get(id),m=modules.get(c?.module);
   const risks=[];
   if(!row)risks.push(c?'Private or generated helper':'Missing constant');
   if(c?.hasSorry)risks.push('Proof placeholder');
   if(goals.has(id)&&!c?.valueAvailable)risks.push('Proof unavailable');
   const refs=kind=>[...new Set((c?.[kind]||[]).filter(r=>r.module.startsWith('PhyslibAlpha.')&&r.id!==id).map(r=>r.id))];
   const statement=refs('type'),proof=refs('value');
   for(const ref of [...statement,...proof])ids.add(ref);
   nodes.push({id,status:goals.get(id),path:m?.path,line:c?.line,author:row?.provenance?.author,
     field:m?.area||'Unknown',map:row?.apiMap?.label,age:row?.age,prs:m?.prs.map(p=>p.number)||[],
     risks,statement,proof});
 }
 const index=new Map(nodes.map((n,i)=>[n.id,i]));
 const edges=nodes.map(n=>[...new Set([...n.statement,...n.proof].map(id=>index.get(id)))]);
 const groups=components(edges),owner=[];
 groups.forEach((group,i)=>group.forEach(j=>owner[j]=i));
 const deps=groups.map((group,i)=>[...new Set(group.flatMap(j=>edges[j].map(k=>owner[k])).filter(k=>k!==i))]);
 const {order,out,wave,depth}=schedule(deps);
 const units=groups.map((g,i)=>{
   const members=g.map(j=>nodes[j]);
   return {i,members,deps:deps[i],out:out[i],wave:wave[i]+1,depth:depth[i],
     blocked:members.some(n=>n.risks.length>0)};
 });
 for(const i of order)units[i].blocked ||= deps[i].some(j=>units[j].blocked);
 return {revision,generatedAt,units};
}
