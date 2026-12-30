import fs from 'node:fs';
import path from 'node:path';
import {lemmaHeader,explicitHeader} from './register.mjs';

const names=(refs,kind)=>[...new Set(refs.filter(r=>r.kind.includes(kind)).map(r=>r.id))].sort();

export function classifyLemma(row){
 const statement=names(row.alpha,'type'),proof=names(row.alpha,'value');
 const core=names(row.core,'type');
 const status=statement.length?'statement':!row.valueAvailable||row.hasSorry===true||
   (row.hasSorry==null&&row.warnings.includes('proof-placeholder'))?'unknown':
   proof.length?'proof':core.length?'candidate':'other';
 return {id:row.id,path:row.path,line:row.line,field:row.field,core,statement,proof,status,
   uses:row.dependants.length};
}

export function lemmaIndex(register,dir){
 const sources=new Map(),rows=[];
 for(const row of register.rows){
   if(!sources.has(row.path))sources.set(row.path,fs.readFileSync(path.join(dir,row.path),'utf8').split('\n'));
   const lines=sources.get(row.path);
   const line=explicitHeader(lines,row);
   if(!line||!lemmaHeader.test(line))continue;
   rows.push(classifyLemma(row));
 }
 rows.sort((a,b)=>b.uses-a.uses||a.id.localeCompare(b.id));
 return {revision:register.revision,generatedAt:register.generatedAt,rows};
}
