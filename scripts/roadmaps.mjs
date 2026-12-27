import assert from 'node:assert/strict';

// Iterative Kosaraju avoids recursion limits on long import chains.
export function components(edges) {
  const rev=edges.map(()=>[]), seen=new Uint8Array(edges.length), order=[];
  edges.forEach((list,i)=>list.forEach(j=>rev[j].push(i)));
  for(let i=0;i<edges.length;i++){
    if(seen[i])continue;
    const stack=[i], cursor=[0]; seen[i]=1;
    while(stack.length){
      const k=stack.length-1,v=stack[k];
      if(cursor[k]===edges[v].length){order.push(stack.pop());cursor.pop();continue}
      const w=edges[v][cursor[k]++];
      if(!seen[w]){seen[w]=1;stack.push(w);cursor.push(0)}
    }
  }
  const groups=[]; seen.fill(0);
  while(order.length){
    const v=order.pop();if(seen[v])continue;
    const group=[v];seen[v]=1;
    for(const w of group)for(const u of rev[w])if(!seen[u]){seen[u]=1;group.push(u)}
    groups.push(group);
  }
  return groups;
}

export function schedule(deps){
  const out=deps.map(()=>[]), remaining=deps.map(d=>d.length), order=[];
  deps.forEach((d,i)=>{if(!d.length)order.push(i);for(const j of d)out[j].push(i)});
  const wave=new Uint32Array(deps.length), depth=new Uint32Array(deps.length);
  for(const i of order){
    for(const j of out[i]){
      wave[j]=Math.max(wave[j],wave[i]+1);
      if(--remaining[j]===0)order.push(j);
    }
  }
  assert.equal(order.length,deps.length,'Uncondensed cycle');
  for(let k=order.length-1;k>=0;k--){
    const i=order[k];
    for(const j of out[i])depth[i]=Math.max(depth[i],1+depth[j]);
  }
  return {order,out,wave,depth};
}

export function roadmap(snapshot,register,native){
  assert.equal(register.revision,snapshot.source.revision);
  const modules=snapshot.modules, index=new Map(modules.map((m,i)=>[m.id,i]));
  assert.equal(index.size,modules.length);
  const links=modules.map(()=>new Set()), missing=modules.map(()=>new Set());
  function add(i,name){
    if(!/^PhyslibAlpha(?:\.|$)/.test(name))return;
    const j=index.get(name);
    if(j===undefined)missing[i].add(name);
    else if(i!==j)links[i].add(j);
  }
  modules.forEach((m,i)=>m.alphaImports.forEach(name=>add(i,name)));
  for(const c of native){
    const i=index.get(c.module);
    assert(i!==undefined,'Unowned constant '+c.id);
    for(const ref of [...c.type,...c.value])add(i,ref.module);
  }
  const groups=components(links.map(s=>[...s])), owner=new Uint32Array(modules.length);
  groups.forEach((g,i)=>g.forEach(j=>owner[j]=i));
  const units=groups.map((g,i)=>{
    const ms=g.map(j=>modules[j]);
    const deps=new Set();
    for(const j of g)for(const k of links[j])if(owner[k]!==i)deps.add(owner[k]);
    return {i,files:ms.map(m=>m.path),fields:[...new Set(ms.map(m=>m.area))],
      deps:[...deps],missing:[...new Set(g.flatMap(j=>[...missing[j]]))],
      prs:[...new Set(ms.flatMap(m=>m.prs.map(p=>p.number)))],
      warnings:[...new Set(ms.flatMap(m=>m.blockers.filter(b=>b!=='alpha-imports')))],
      results:[],maps:[],age:null};
  });
  for(const r of register.rows){
    const u=units[owner[index.get(r.module)]];
    u.results.push(r.id);
    if(r.apiMap&&!u.maps.includes(r.apiMap.label))u.maps.push(r.apiMap.label);
    if(r.age!=null)u.age=Math.max(u.age??0,r.age);
  }
  const {order,out,wave,depth}=schedule(units.map(u=>u.deps));
  const resources=new Set();
  for(const i of order){
    const u=units[i];
    u.wave=wave[i]+1;u.depth=depth[i];u.out=out[i];
    u.blocked=!!u.missing.length||u.deps.some(j=>units[j].blocked);
    u.unlocks=u.out.filter(j=>units[j].deps.length===1&&!units[j].missing.length).length;
    for(const j of u.deps)assert(units[j].wave<u.wave);
    // Whole-file moves have injective source and default destination paths.
    for(const f of u.files)for(const resource of [f,f.replace(/^PhyslibAlpha\//,'Physlib/')]){
      assert(!resources.has(resource),'Repeated file assignment '+resource);
      resources.add(resource);
    }
  }
  let streams=0;
  for(const u of units)if(!u.stream){
    u.stream=++streams;
    const queue=[u];
    for(const x of queue)for(const j of [...x.deps,...x.out]){
      if(!units[j].stream){units[j].stream=streams;queue.push(units[j])}
    }
  }
  assert.equal(units.reduce((n,u)=>n+u.files.length,0),modules.length);
  return {revision:register.revision,generatedAt:register.generatedAt,streams,units};
}
