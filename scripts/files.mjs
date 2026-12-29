import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import {scanSource} from './snapshot.mjs';
const day=86400000;
export function history(dir,now){
 const git=(args,input)=>execFileSync('git',['-c','core.quotePath=false',...args],{cwd:dir,input,maxBuffer:256*1024*1024});
 const log=git(['log','--first-parent','--no-renames','--raw','--no-abbrev','--format=@%ct','--','PhyslibAlpha/']).toString();
 const state=new Map(),cache=new Map();
 let time;
 for(const line of log.split('\n')){
   if(line.startsWith('@'))time=Number(line.slice(1))*1000;
   if(!line.startsWith(':'))continue;
   const [raw,f]=line.split('\t');
   if(!f?.endsWith('.lean'))continue;
   const [,,,hash,status]=raw.split(' ');
   if(!state.has(f))state.set(f,[]);
   state.get(f).push({time,hash,status});
 }
 const dates=[0,30,60,90,180,365];
 function snapshot(days){
   const tree=new Map();
   for(const [f,changes] of state){
     const x=changes.find(c=>!days||c.time<=now-days*day);
     if(x&&x.status!=='D')tree.set(f,x.hash);
   }
   const ids=[...new Set(tree.values())].filter(id=>!cache.has(id));
   if(ids.length){
     const buf=git(['cat-file','--batch'],ids.join('\n')+'\n');
     let pos=0;
     for(const id of ids){
       const end=buf.indexOf(10,pos);
       const [hash,type,size]=buf.toString('utf8',pos,end).split(' ');
       if(hash!==id||type!=='blob')throw Error('Missing historical Alpha blob');
       pos=end+1;
       const src=buf.toString('utf8',pos,pos+Number(size));pos+=Number(size)+1;
       cache.set(id,scanSource(src).imports.filter(m=>/^PhyslibAlpha(\.|$)/.test(m)).map(m=>m.replaceAll('.','/')+'.lean'));
     }
   }
   const counts=new Map();
   for(const f of tree.keys()){
     const seen=new Set([f]);
     let valid=true;
     for(const dep of seen){
       const refs=cache.get(tree.get(dep));
       if(!refs){valid=false;break}
       for(const r of refs)seen.add(r);
     }
     counts.set(f,valid?seen.size-1:null);
   }
   return counts;
 }
 const samples=dates.map(snapshot);
 return f=>{
   const changes=state.get(f)||[];
   const edited=changes[0]?.time,created=changes.find(c=>c.status==='A')?.time;
   return {created,edited,age:created?Math.floor((now-created)/day):null,idle:edited?Math.floor((now-edited)/day):null,counts:Object.fromEntries(dates.map((d,i)=>[d,samples[i].get(f)??null]))};
 };
}
export function files(plan,register,lookup){
 const groups=new Map();
 for(const r of register.rows){
   if(!groups.has(r.path))groups.set(r.path,[]);
   groups.get(r.path).push(r);
 }
 const rows=[];
 fs.mkdirSync('site/data/details',{recursive:true});
 for(const u of plan.units)for(const [i,path] of u.files.entries()){
   const ds=groups.get(path)||[],id='file:'+path;
   const shard=rows.length;
   fs.writeFileSync('site/data/details/'+shard+'.json',JSON.stringify({revision:plan.revision,path,ds}));
   const peers=u.files.filter(f=>f!==path);
   const deps=u.deps.flatMap(j=>plan.units[j].files),out=u.out.flatMap(j=>plan.units[j].files);
   const maps=ds.map(d=>d.apiMap).filter(Boolean);
   const author=u.credits[i];
   rows.push({id,path,field:path.split('/')[1],author,authors:author.split(/,\s*/),shard,
    declarations:ds.map(d=>d.id),n:ds.length,deps,out,peers,needs:deps.length,used:out.length,
    blocked:u.blocked,prs:u.prs,warnings:u.warnings,wave:u.wave,
    coupling:new Set([...deps,...out,...peers]).size,
    map:[...new Set(maps.map(m=>m.label))].join(', '),sources:[...new Set(maps.map(m=>m.source))],...lookup(path)});
 }
 const values=rows.map(r=>r.coupling).filter(Boolean).sort((a,b)=>a-b);
 const mid=Math.floor(values.length/2),threshold=values.length%2?values[mid]:((values[mid]||0)+(values[mid-1]||0))/2;
 for(const r of rows)r.indicator=!r.coupling?'green':r.coupling<=threshold?'yellow':'red';
 return {revision:plan.revision,generatedAt:plan.generatedAt,threshold,schemaVersion:1,rows};
}
