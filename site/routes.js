export function closure(units, roots, direction='deps'){
  const seen=new Set(roots);
  for(const i of seen)for(const j of units[i][direction])seen.add(j);
  return seen;
}

export function route(units,roots,done){
  const included=closure(units,roots), rows=[], levels=new Map(), previous=new Map();
  const sorted=Array.from(included,i=>units[i]).sort((a,b)=>a.wave-b.wave);
  const counts=new Map(sorted.map(u=>[u.i,u.deps.filter(j=>!done.has(j)).length]));
  let last;
  for(const u of sorted){
    if(done.has(u.i))continue;
    const pending=u.deps.filter(j=>!done.has(j));
    let level=1;
    for(const j of pending)if(level<=levels.get(j)){
      level=levels.get(j)+1;
      previous.set(u.i,j);
    }
    levels.set(u.i,level);
    if(last===undefined||levels.get(last)<level)last=u.i;
    const unlocks=u.out.filter(j=>included.has(j)&&!done.has(j)&&!units[j].blocked&&
      counts.get(j)===1).length;
    rows.push({...u,level,pending,unlocks,ready:!pending.length&&!u.blocked});
  }
  const chain=[];
  while(last!==undefined){chain.push(last);last=previous.get(last)}
  return {rows,chain:chain.reverse(),included};
}
