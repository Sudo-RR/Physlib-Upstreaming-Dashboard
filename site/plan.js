import {closure} from './routes.js';
import {impacts,fileCount} from './waves.js';
export function prepare(units){
 const impact=impacts(units.map(u=>({...u,pending:u.deps,level:u.wave})));
 for(const u of units){
   u.unlock=impact.get(u.i).map(v=>v.i);
   u.score=fileCount(impact.get(u.i));
 }
}
export function schedulePlan(units,{area,min=0,target,order,allowed}){
 const goals=units.filter(u=>target?u.files.includes(target):
   (!area||u.fields.includes(area))&&u.score>=min&&(!allowed||u.files.some(f=>allowed.has(f))));
 const roots=new Set(goals.map(u=>u.i));
 const included=closure(units,roots);
 const waves=[];
 for(const i of included){
   const u=units[i];
   (waves[u.wave-1]??=[]).push(u);
 }
 const priority=u=>order==='small'?-u.count:order==='reach'?u.out.length:order==='age'?u.age??-1:u.score;
 for(const wave of waves)wave.sort((a,b)=>Number(a.blocked)-Number(b.blocked)||priority(b)-priority(a)||b.depth-a.depth||a.files[0].localeCompare(b.files[0]));
 return {waves,roots,included};
}
export const csvCell=value=>'"'+String(value??'').replace(/^(?=\s*[=+@-])/,"'").replaceAll('"','""')+'"';
