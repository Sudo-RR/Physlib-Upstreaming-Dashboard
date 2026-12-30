import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';

export const windows=[30,60,90,180,365];
const day=86400000;
const alpha=f=>f?.startsWith('PhyslibAlpha/')&&f.endsWith('.lean');
const modulePath=m=>m.replaceAll('.','/')+'.lean';

export function classifyEdit(old,next,bump=false){
 const clean=s=>s.replace(/^\s*\/-\s*Copyright[^]*?-\//,'')
   .replace(/^[ \t]*(?:(?:public|private|meta)\s+)*import\s+[^\n]+$/gm,'')
   .replace(/^[ \t]*set_option linter\.[^\n]+$/gm,'').replace(/\s+/g,' ').trim();
 const a=clean(old),b=clean(next);
 if(!old)return 'created';
 if(a===b)return 'maintenance';
 // Only normalize known compatibility changes. Unknown proof edits count.
 const compat=s=>s.replace(/\bnoncomputable def /g,'def ')
   .replace(/\bnoncomputable abbrev /g,'abbrev ')
   .replace(/\b(?:MeasureTheory\.)?(?:Measure|ContinuousMap|BoundedContinuousFunction|Finsupp|SimpleFunc|_root_)\.(add|sub|mul|smul|neg|zero)_apply\b/g,'$1_apply')
   .replace(/\bexp_(nat|int)(?:Cast)?_mul\b/g,'exp_$1Cast_mul')
   .replaceAll('Finsupp.coe_finsetSum','FunLike.coe_sum')
   .replaceAll('LinearMap.toMatrix\'_toLin\'','Matrix.toMatrix\'_toLin\'')
   .replaceAll('Distrib.toRightDistribClass.right_distrib','Distrib.right_distrib')
   .replaceAll('Distrib.toLeftDistribClass.left_distrib','Distrib.left_distrib')
   .replaceAll('LipschitzWith.subtype_val','LipschitzWith.subtypeVal')
   .replaceAll('denseRange_subtype_val','denseRange_subtypeVal')
   .replaceAll("div_left_inj'","div_left_inj₀")
   .replaceAll("mul_left_inj'","mul_left_inj₀")
   .replaceAll('Matrix.Norms.L2Operator ComplexOrder MatrixOrder','Matrix.Norms.L2Operator MatrixOrder')
   .replaceAll('Module.End.coe_pow','FunLike.coe_pow_eq_iterate')
   .replaceAll('Matrix.posSemidef_is_closed','isClosed_setOfPred_posSemidef')
   .replaceAll('VectorMeasure.variation_le_of_forall_enorm_le','VectorMeasure.variation_le_of_forall_eNorm_le')
   .replaceAll('VectorMeasure.enorm_measure_le_variation','VectorMeasure.eNorm_measure_le_variation')
   .replaceAll('enorm_ne_top','eNorm_ne_top')
   .replaceAll('spectralRadius_le_nnnorm','spectralRadius_le_nnNorm')
   .replace(/Finset\.sum_ite_eq'/g,'Finset.sum_ite_eq')
   .replaceAll('IsConcreteLE.le_iff','IsMemLE.le_iff_mem_imp_mem')
   .replaceAll('LinearEquiv.coe_coe','LinearEquiv.coe_toLinearMap')
   .replaceAll('Module.End.one_apply','one_apply_eq_self')
   .replaceAll('continuous_subtype_val','continuous_subtypeVal')
   .replaceAll('measurable_subtype_coe','measurable_subtypeVal')
   .replaceAll('Finsupp.smul_apply','smul_apply')
   .replace(/Finsupp\.coe_(zero|neg)\b/g,'FunLike.coe_$1')
   .replace(/Polynomial\.coeff_monomial\b/g,'Polynomial.coeff_monomial_apply')
   .replaceAll('Module.End.mul_apply','mul_apply_eq_comp')
   .replace(/\bPolynomial\.coeff\b/g,'AddMonoidAlgebra.coeff')
   .replaceAll('(field_simp; try ring)','field_simp ring');
 if(bump&&compat(a)===compat(b))return 'compatibility';
 return 'development or uncertain';
}

export function usage(rows){
 const result={};
 for(const c of rows)for(const ref of [...c.type,...c.value]){
   const target=modulePath(ref.module),consumer=modulePath(c.module);
   if(!alpha(target)||target===consumer)continue;
   (result[target]??=new Set()).add(consumer);
 }
 return Object.fromEntries(Object.entries(result).map(([k,v])=>[k,[...v].sort()]));
}

export function revisions(dir){
 const raw=execFileSync('git',['-c','core.quotePath=false','log','--first-parent','--raw',
   '--no-abbrev','-M','--format=@%H %ct %s','--','PhyslibAlpha/','lean-toolchain','lake-manifest.json'],
   {cwd:dir,encoding:'utf8',maxBuffer:128*1024*1024});
 const commits=[];
 for(const line of raw.split('\n')){
   if(line.startsWith('@')){
     const [sha,t,...title]=line.slice(1).split(' ');
     commits.push({sha,time:Number(t)*1000,title:title.join(' '),changes:[],bump:false});
   }else if(line.startsWith(':')){
     const [meta,from,to=from]=line.split('\t'),c=commits.at(-1);
     if(!alpha(to)&&!alpha(from)){c.bump=true;continue}
     const [,,old,hash,status]=meta.split(' ');
     c.changes.push({from,to,old,hash,status:status[0]});
   }
 }
 return commits.filter(c=>c.changes.length);
}

export function edits(dir,commits){
 const ids=new Set();
 for(const c of commits)for(const x of c.changes)if('MR'.includes(x.status)){ids.add(x.old);ids.add(x.hash)}
 const blobs=new Map();
 if(ids.size){
   const data=execFileSync('git',['cat-file','--batch'],{cwd:dir,input:[...ids].join('\n')+'\n',maxBuffer:512*1024*1024});
   let p=0;
   for(const id of ids){
     const end=data.indexOf(10,p),[key,type,n]=data.toString('utf8',p,end).split(' ');
     if(key!==id||type!=='blob')throw Error('Missing edit evidence '+id);
     p=end+1;
     blobs.set(id,data.toString('utf8',p,p+Number(n)));p+=Number(n)+1;
   }
 }
 const latest=new Map();
 for(const c of commits.slice().reverse()){
   const prior=new Map(latest);
   for(const x of c.changes){
     if(x.status==='D'||x.status==='R')latest.delete(x.from);
     if(x.status==='D')continue;
     const reason=classifyEdit(blobs.get(x.old)||'',blobs.get(x.hash)||'',c.bump);
     const edit={time:c.time,sha:c.sha,title:c.title,reason,bump:c.bump};
     latest.set(x.to,{edit,substantive:['maintenance','compatibility'].includes(reason)?prior.get(x.from)?.substantive:edit});
   }
 }
 return latest;
}

export function adoption(commits,now,read){
 const events=new Map(),gaps=[];
 let prev;
 const aliases=new Map();
 // Map paths at each revision forward through Git-detected moves.
 const frames=[];
 for(const c of commits){
   frames.push({c,aliases:new Map(aliases)});
   for(const x of c.changes)if(x.status==='R')aliases.set(x.from,aliases.get(x.to)||x.to);
   if(c.time<=now-365*day)break;
 }
 for(const [index,{c,aliases}] of frames.reverse().entries()){
   const graph=read(c.sha);
   if(!graph||!prev)gaps.push(c.time);
   if(graph&&prev)for(const [target,users] of Object.entries(graph)){
     for(const user of users)if(!prev.get(target)?.has(user)){
       const f=aliases.get(target)||target;
       if(!events.has(f))events.set(f,[]);
       events.get(f).push({user:aliases.get(user)||user,sha:c.sha,time:c.time});
     }
   }
   const next=new Map();
   if(graph){
     const moves=new Map((frames[index+1]?.c.changes||[])
       .filter(x=>x.status==='R').map(x=>[x.from,x.to]));
     for(const [t,users] of Object.entries(graph))next.set(moves.get(t)||t,new Set(users.map(u=>moves.get(u)||u)));
   }
   prev=graph?next:null;
 }
 return f=>Object.fromEntries(windows.map(d=>{
   const start=now-d*day;
   const added=(events.get(f)||[]).filter(e=>e.time>start);
   return [d,{complete:!gaps.some(t=>t>start),added}];
 }));
}

export function activity(dir,now,rows,cache='.source/usage'){
 const commits=revisions(dir),latest=edits(dir,commits);
 fs.mkdirSync(cache,{recursive:true});
 const file=sha=>path.join(cache,sha+'.json');
 if(commits.length)fs.writeFileSync(file(commits[0].sha),JSON.stringify(usage(rows)));
 const lookup=adoption(commits,now,sha=>fs.existsSync(file(sha))?JSON.parse(fs.readFileSync(file(sha))):null);
 return f=>{
   const {edit,substantive}=latest.get(f)||{};
   return {edit,substantive,developmentIdle:substantive?Math.floor((now-substantive.time)/day):null,adoption:lookup(f)};
 };
}
