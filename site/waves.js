// Score against all remaining files, including successors outside the field filter.
export function impacts(all){
  const result=new Map(all.map(u=>[u.i,[]])),index=new Map(all.map(u=>[u.i,u]));
  for(const child of all){
    if(child.blocked)continue;
    const last=child.pending.filter(j=>index.get(j).level===child.level-1);
    if(last.length===1)result.get(last[0]).push(child);
  }
  return result;
}
export function graphRows(batch,index,impact){
  const nodes=new Map(batch.map(u=>[u.i,u]));
  for(const u of nodes.values())for(const j of u.pending)nodes.set(j,index.get(j));
  for(const u of batch)for(const v of impact.get(u.i)){
    nodes.set(v.i,{...v,pending:v.pending.filter(j=>nodes.has(j))});
  }
  return [...nodes.values()].sort((a,b)=>a.level-b.level);
}
export const fileCount=rows=>rows.reduce((n,u)=>n+u.files.length,0);
