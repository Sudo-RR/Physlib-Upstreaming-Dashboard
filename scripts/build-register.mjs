import {planner} from "./planner.mjs";
import {credits} from "./credits.mjs";
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {buildRegister} from './register.mjs';
const sourceDir=path.resolve(process.env.PHYSLIB_DIR||'.source/physlib');
const snapshot=JSON.parse(fs.readFileSync('site/data/snapshot.json','utf8'));
const revision=execFileSync('git',['-C',sourceDir,'rev-parse','HEAD'],{encoding:'utf8'}).trim();
if(execFileSync('git',['-C',sourceDir,'rev-parse','--is-shallow-repository'],{encoding:'utf8'}).trim()!=='false')throw Error('Full Physlib Git history is required');
const file=path.resolve('.source/alpha-native.jsonl');
fs.mkdirSync(path.dirname(file),{recursive:true});
execFileSync('lake',['env','lean','--run',path.resolve('scripts/extract-alpha.lean'),file],{cwd:sourceDir,stdio:'inherit'});
const rows=fs.readFileSync(file,'utf8').trim().split('\n').map(line=>JSON.parse(line));
const register=buildRegister({sourceDir,snapshot,native:{revision,rows},labels:JSON.parse(fs.readFileSync('config/api-maps.json','utf8'))});
fs.writeFileSync('site/data/register.json',JSON.stringify(register));
import {lemmaIndex} from './lemmas.mjs';
const lemmas=lemmaIndex(register,sourceDir);
if(!lemmas.rows.length)throw Error('No explicit lemmas found');
fs.writeFileSync('site/data/lemmas.json',JSON.stringify(lemmas));
import {lemmaRoadmaps} from './lemma-roadmaps.mjs';
fs.writeFileSync('site/data/lemma-roadmaps.json',JSON.stringify(lemmaRoadmaps(snapshot,register,lemmas,rows)));
console.log('Lemma candidates:',lemmas.rows.filter(r=>r.status==='candidate').length,'of',lemmas.rows.length);
console.log('Validated register:',register.rows.length,'results;',register.constants,'Alpha constants; median',register.threshold);

import {roadmap} from './roadmaps.mjs';
const start=performance.now();
import {refine} from './refine.mjs';
import {activity} from './activity.mjs';
const {modules,evidence}=refine(snapshot,rows,sourceDir);
const plan=roadmap({...snapshot,modules},register,rows);
const authors=new Map();
for(const r of register.rows){
  if(!authors.has(r.path))authors.set(r.path,new Set());
  if(r.provenance?.author)authors.get(r.path).add(r.provenance.author);
}
for(const u of plan.units)u.credits=u.files.map(f=>credits(fs.readFileSync(path.join(sourceDir,f),"utf8"),[...(authors.get(f)||[])]));
console.log('Roadmaps:',plan.units.length,'units,',plan.streams,'streams,',
  plan.units.filter(u=>!u.blocked&&u.wave===1).length,'initial units,',
  Math.round(performance.now()-start),'ms');
fs.writeFileSync('site/data/roadmaps.json',JSON.stringify(plan));
fs.writeFileSync('site/data/planner.json',JSON.stringify(planner(plan,register)));
import {files,history} from './files.mjs';
const now=Date.parse(plan.generatedAt);
const imports=history(sourceDir,now),signals=activity(sourceDir,now,rows);
const index=files(plan,register,f=>({...imports(f),...signals(f),graph:evidence[f]}));
if(index.rows.some(r=>!r.created||!r.edited))console.warn('Incomplete path history');
fs.writeFileSync('site/data/files.json',JSON.stringify(index));
console.log('Indexed Alpha files',index.rows.length);
