import fs from 'node:fs';
import path from 'node:path';

export const PHYS_REPO='leanprover-community/physlib';
const isLean=(p)=>p.endsWith('.lean');
const normalize=(p)=>p.replaceAll('\\','/');
const isRoot=(s,r)=>s===r || s.startsWith(`${r}.`);
const moduleName=(p)=>normalize(p).replace(/\.lean$/,'').replaceAll('/','.');

export function listLeanFiles(dir,prefix='') {
  const result=[];
  if(!fs.existsSync(dir))return result;
  for(const entry of fs.readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name))) {
    const relative=prefix?`${prefix}/${entry.name}`:entry.name;
    if(entry.isDirectory())result.push(...listLeanFiles(path.join(dir,entry.name),relative));
    else if(entry.isFile()&&isLean(entry.name))result.push(relative);
  }
  return result;
}
export function scanSource(text) {
  // Deliberately conservative source heuristic: removes line and block comments,
  // and string bodies, but is NOT a Lean elaborator or a validity check.
  let cleaned='',i=0,blockDepth=0,inString=false;
  while(i<text.length) {
    const n=text.slice(i,i+2);
    if(blockDepth){
      if(n==='/-'){blockDepth++;cleaned+='  ';i+=2;continue}
      if(n==='-/'){blockDepth--;cleaned+='  ';i+=2;continue}
      cleaned+=text[i]==='\n'?'\n':' ';i++;continue;
    }
    if(inString){
      if(text[i]==='\\'){cleaned+='  ';i+=2;continue}
      if(text[i]==='"'){inString=false;cleaned+=' ';i++;continue}
      cleaned+=text[i]==='\n'?'\n':' ';i++;continue;
    }
    if(n==='/-'){blockDepth=1;cleaned+='  ';i+=2;continue}
    if(n==='--'){const end=text.indexOf('\n',i);if(end<0){cleaned+=' '.repeat(text.length-i);break}cleaned+=' '.repeat(end-i)+'\n';i=end+1;continue}
    if(text[i]==='"'){inString=true;cleaned+=' ';i++;continue}
    cleaned+=text[i++];
  }
  const imports=[];
  for(const match of cleaned.matchAll(/^\s*(?:(?:public|private|meta)\s+)*import\s+([^\n]+)/gm)){
    // Ignore modifiers recognized by current scanner; multi-line import forms need elaboration.
    const raw=match[1].trim();
    for(const part of raw.split(/\s+/)){
      if(['public','private','all'].includes(part))continue;
      if(/^[\p{L}_][\p{L}\p{N}_.']*$/u.test(part))imports.push(part);
    }
  }
  const sorryCount=[...cleaned.matchAll(/\b(?:sorry|admit)\b/g)].length;
  return {umbrella:imports.length>0&&!cleaned.replace(/^\s*(?:module|(?:(?:public|private|meta)\s+)*import\s+[^\n]+)\s*$/gm,"").trim(),imports:[...new Set(imports)],sorryCount,hasSorry:sorryCount>0};
}

function mapPr(pr){
 const files=(pr.files||pr.changed_files||[]).map(x=>typeof x==='string'?x:x.filename).filter(Boolean);
 return {number:Number(pr.number),title:String(pr.title||''),url:String(pr.html_url||`https://github.com/${PHYS_REPO}/pull/${pr.number}`),draft:Boolean(pr.draft),labels:(pr.labels||[]).map(x=>typeof x==='string'?x:x.name).filter(Boolean),files};
}
function validPr(pr){return Number.isInteger(pr.number)&&pr.number>0&&typeof pr.title==='string'}
function cityIndex(graph,revision){
 if(!graph)return {status:'not-provided',byPath:new Map(),reason:null};
 if(graph.source?.revision!==revision)return {status:'revision-mismatch',byPath:new Map(),reason:'City snapshot is from a different Physlib revision'};
 return {status:'matched',byPath:new Map(graph.modules.map(m=>[m.path,m])),reason:null};
}
export function buildSnapshot({sourceDir,revision,prs=[],prAvailability='not-fetched',cityGraph=null,generatedAt=new Date().toISOString()}){
 const alpha=listLeanFiles(path.join(sourceDir,'PhyslibAlpha')).map(p=>`PhyslibAlpha/${p}`);
 const core=listLeanFiles(path.join(sourceDir,'Physlib')).map(p=>`Physlib/${p}`);
 const coreSet=new Set(core),alphaSet=new Set(alpha);
 const prList=prs.map(mapPr).filter(validPr);
 const ci=cityIndex(cityGraph,revision);
 const modules=alpha.map(file=>{
  const source=fs.readFileSync(path.join(sourceDir,file),'utf8');
  const result=scanSource(source);
  const counterpart='Physlib/'+file.slice('PhyslibAlpha/'.length);
  const alphaImports=result.imports.filter(x=>isRoot(x,'PhyslibAlpha'));
  const unresolvedAlphaImports=alphaImports.filter(x=>!alphaSet.has(x.replaceAll('.','/')+'.lean') && x!=='PhyslibAlpha');
  const coreImports=result.imports.filter(x=>isRoot(x,'Physlib'));
  const matchingPrs=prList.filter(p=>p.files.includes(file)||p.files.includes(counterpart));
  const coreExists=coreSet.has(counterpart);
  const blockers=[];
  if(result.hasSorry)blockers.push('proof-placeholder');
  if(alphaImports.length)blockers.push('alpha-imports');
  if(unresolvedAlphaImports.length)blockers.push('unresolved-alpha-import');
  if(coreExists)blockers.push('core-path-overlap');
  const fileCity=ci.byPath.get(file);
  return {
    id:moduleName(file),path:file,corePath:counterpart,sourceUrl:`https://github.com/${PHYS_REPO}/blob/${revision||'master'}/${file}`,
    coreUrl:`https://github.com/${PHYS_REPO}/blob/${revision||'master'}/${counterpart}`,
    area:file.split('/')[1]||'Other',lineCount:source.split('\n').length,imports:result.imports,
    alphaImports,coreImports,unresolvedAlphaImports,hasSorry:result.hasSorry,sorryCount:result.sorryCount,
    corePathExists:coreExists,blockers,prs:matchingPrs,
    assessment:coreExists?'overlap':result.hasSorry?'proof-incomplete':alphaImports.length?'local-dependencies':'candidate-to-assess',
    cityImportCount:fileCity?fileCity.imports?.length??null:null
  };
 });
 const counts={alphaModules:modules.length,coreModules:core.length,candidateToAssess:modules.filter(x=>x.assessment==='candidate-to-assess').length,proofIncomplete:modules.filter(x=>x.hasSorry).length,alphaDependencyModules:modules.filter(x=>x.alphaImports.length).length,corePathOverlaps:modules.filter(x=>x.corePathExists).length,openPrs:prList.length};
 return {schemaVersion:1,generatedAt,source:{repository:PHYS_REPO,revision,branch:'master',method:'Lean source heuristic; GitHub PR changed-file matching',cityGraph:ci.status,cityGraphWarning:ci.reason},dataAvailability:{prs:prAvailability},counts,modules,openPrs:prList};
}
