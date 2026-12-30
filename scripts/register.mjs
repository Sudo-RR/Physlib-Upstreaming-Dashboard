import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';

const prefix = 'PhyslibAlpha.';
const sourcePath = m => m.replaceAll('.', '/') + '.lean';
const unique = xs => [...new Map(xs.map(x => [x.id, x])).values()];
const git = (dir,args) => execFileSync('git',['-C',dir,...args],{encoding:'utf8',maxBuffer:128*1024*1024});
const declarationHeader = kinds => new RegExp(String.raw`^\s*(?:@\[[^\]\n]*\]\s*)*(?:\s*(?:public|private|protected|noncomputable|unsafe|partial|local|scoped)\s+)*\s*(?:${kinds})\s+([^\s(:{]+)`,'u');
const header=declarationHeader('theorem|lemma|def|abbrev|opaque|axiom|structure|class|inductive|instance');
export const lemmaHeader=declarationHeader('theorem|lemma');
export function explicitHeader(lines,row){
 return lines.slice(row.line-1,Math.min(row.line+8,row.endLine??row.line+8)).find(line=>header.test(line));
}
export function median(values) {
  const sorted=values.filter(x=>x>0).sort((a,b)=>a-b);
  if(!sorted.length)return 0;
  const i=Math.floor(sorted.length/2);
  return sorted.length%2?sorted[i]:(sorted[i-1]+sorted[i])/2;
}
export function classify(n,m){return n===0?'green':n<=m?'yellow':'red'}

// Earliest observed addition of the declaration header in the current staging path.
// Do not substitute last-modified/blame dates for creation dates.
function additions(dir,file,firstParent=false) {
  const output=git(dir,['log',...(firstParent?['--first-parent','--diff-merges=first-parent']:['--full-history']),'--reverse','--format=%x1e%H%x1f%aI%x1f%aN%x1f%cI','--no-renames','-p','--',file]);
  const found=new Map();
  for(const record of output.split('\x1e').slice(1)){
    const [meta,...lines]=record.split('\n');
    const [commit,created,author,staged]=meta.split('\x1f');
    for(const line of lines){
      if(!line.startsWith('+')||line.startsWith('+++'))continue;
      const name=header.exec(line.slice(1))?.[1];
      if(name&&!found.has(name))found.set(name,{commit,created,author,staged});
    }
  }
  return found;
}
export function history(dir,file) {
  const created=additions(dir,file), staged=additions(dir,file,true);
  for(const [name,entry] of created){
    const stage=staged.get(name);
    created.set(name,{...entry,staged:stage?.staged??null,stagingCommit:stage?.commit??null});
  }
  return created;
}
// Only explicit, exact declaration + file references in an API map count.
export function apiMapIndex(dir){
  const index=new Map();
  function walk(folder){
    for(const entry of fs.readdirSync(folder,{withFileTypes:true})){
      const full=path.join(folder,entry.name);
      if(entry.isDirectory())walk(full);
      else if(entry.name==='API-map.md'){
        const relative=path.relative(dir,full).split(path.sep).join('/');
        const body=fs.readFileSync(full,'utf8').split(/^## Lean References\s*$/m)[1]?.split(/^## /m)[0];
        if(!body)continue;
        for(const match of body.matchAll(/^\d+\.\s+(PhyslibAlpha\/[^\s—]+\.lean)\s*—\s*([\s\S]*?)(?=^\d+\.\s|$(?![\s\S]))/gm)){
          for(const name of match[2].matchAll(/`([^`\n]+)`/g)){
            const key=match[1]+'\0'+name[1];
            if(!index.has(key))index.set(key,[]);
            index.get(key).push(relative);
          }
        }
      }
    }
  }
  for(const root of ['Physlib','PhyslibAlpha'])if(fs.existsSync(path.join(dir,root)))walk(path.join(dir,root));
  return index;
}
export function buildRegister({sourceDir,snapshot,native,labels,now=snapshot.generatedAt,historyFor=history}){
  assert(native.revision===snapshot.source.revision,'Native revision mismatch');
  assert(Array.isArray(native.rows)&&native.rows.length,'Empty Lean extraction');
  assert(labels&&typeof labels==='object'&&!Array.isArray(labels),'Invalid API map registry');
  for(const [id,label] of Object.entries(labels))assert(id&&typeof label==='string'&&label.trim(),'Invalid manual API map label: '+id);
  const modules=new Map(snapshot.modules.map(m=>[m.id,m]));
  const constants=new Map();
  for(const row of native.rows){
    assert(typeof row.id==='string'&&row.id&&row.module.startsWith(prefix)&&!constants.has(row.id),'Invalid or duplicate Alpha constant');
    assert(Array.isArray(row.type)&&Array.isArray(row.value),'Missing Lean references');
    constants.set(row.id,row);
  }
  const histories=new Map(), texts=new Map(), rows=[], maps=apiMapIndex(sourceDir);
  for(const c of constants.values()){
    if(c.internal||!Number.isInteger(c.line)||c.line<1||!modules.has(c.module))continue;
    const m=modules.get(c.module);
    if(!texts.has(m.path))texts.set(m.path,fs.readFileSync(path.join(sourceDir,m.path),'utf8').split('\n'));
    const lines=texts.get(m.path);
    const declarationLine=explicitHeader(lines,c);
    const name=declarationLine&&header.exec(declarationLine)?.[1];
    // A recorded source range can also refer to generated constants; only list a matching explicit header.
    if(!name||!(c.id===name||c.id.endsWith('.'+name)))continue;
    if(!histories.has(m.path))histories.set(m.path,historyFor(sourceDir,m.path));
    const duplicate=lines.filter(l=>header.exec(l)?.[1]===name).length>1;
    const provenance=duplicate?null:histories.get(m.path).get(name)??null;
    const age=provenance?.staged?Math.max(0,Math.floor((Date.parse(now)-Date.parse(provenance.staged))/86400000)):null;
    const references=unique([...c.type,...c.value]).filter(x=>x.id!==c.id);
    const refs=references.map(x=>({...x,path:sourcePath(x.module),kind:[c.type.some(y=>y.id===x.id)?'type':null,c.value.some(y=>y.id===x.id)?'value':null].filter(Boolean)}));
    const inferred=maps.get(m.path+'\0'+c.id);
    const apiMap=Object.hasOwn(labels,c.id)?{label:labels[c.id],source:'manual'}:inferred?{label:[...new Set(inferred)].join('; '),source:'inferred'}:null;
    rows.push({id:c.id,module:c.module,path:m.path,line:c.line,field:m.area,provenance,age,apiMap,hasSorry:c.hasSorry,valueAvailable:c.valueAvailable,
      alpha:refs.filter(x=>x.module.startsWith(prefix)),core:refs.filter(x=>x.module.startsWith('Physlib.')),dependants:[],warnings:m.blockers});
  }
  const byId=new Map(rows.map(r=>[r.id,r]));
  // All exact Alpha references are shown; reverse links include non-register constants too.
  for(const c of constants.values())for(const ref of unique([...c.type,...c.value])){
    if(c.id!==ref.id&&byId.has(ref.id))byId.get(ref.id).dependants.push({id:c.id,module:c.module,path:sourcePath(c.module)});
  }
  for(const r of rows)r.coupling=new Set([...r.alpha,...r.dependants].map(x=>x.id)).size;
  const threshold=median(rows.map(r=>r.coupling));
  for(const r of rows)r.indicator=classify(r.coupling,threshold);
  assert(rows.length>0,'No explicit declarations matched source ranges');
  for(const r of rows){assert(Number.isSafeInteger(r.coupling)&&r.coupling>=0);assert(r.age===null||Number.isSafeInteger(r.age));assert(r.indicator===classify(r.coupling,threshold));}
  return {schemaVersion:1,revision:native.revision,generatedAt:now,method:'Lean elaborated direct constant references',threshold,constants:constants.size,rows:rows.sort((a,b)=>a.id.localeCompare(b.id))};
}
