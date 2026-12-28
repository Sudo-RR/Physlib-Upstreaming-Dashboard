export function planner(plan,register){
 if(plan.revision!==register.revision)throw Error('Planner revision mismatch');
 const files=new Map();
 for(const r of register.rows){
   if(!files.has(r.path))files.set(r.path,[]);
   files.get(r.path).push([r.id,r.provenance?.author||null,r.line]);
 }
 return {...plan,units:plan.units.map(({results,...u})=>{
   const declarations=u.files.map(f=>files.get(f)||[]);
   if(declarations.flat().length!==results.length)throw Error('Declaration count mismatch for '+u.files[0]);
   return {...u,declarations,count:results.length};
 })};
}
