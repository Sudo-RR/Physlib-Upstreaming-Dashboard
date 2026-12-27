import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {buildSnapshot} from './snapshot.mjs';

const root=path.resolve(fileURLToPath(new URL('..',import.meta.url)));
const source=process.env.PHYSLIB_DIR || path.join(root,'.source','physlib');
const output=path.join(root,'site','data','snapshot.json');
if (!fs.existsSync(path.join(source,'PhyslibAlpha'))) {
  console.error(`Physlib checkout missing: ${source}. Set PHYSLIB_DIR or run the workflow.`);
  process.exit(1);
}
function gitSha(){try{return execFileSync('git',['-C',source,'rev-parse','HEAD'],{encoding:'utf8'}).trim()}catch{return null}}
function readPrs(){const p=process.env.PRS_JSON;if(!p)return {prs:[],availability:'not-fetched'};const value=JSON.parse(fs.readFileSync(p,'utf8'));if(!Array.isArray(value))throw Error('PR data must be an array');return {prs:value,availability:'available'}}
function getCityGraph(){const p=process.env.CITY_GRAPH_JSON;if(!p)return null;const g=JSON.parse(fs.readFileSync(p,'utf8'));if(g.schemaVersion!==1||!Array.isArray(g.modules))throw Error('Unsupported Physlib City graph schema');return g}
const {prs,availability}=readPrs();
const snapshot=buildSnapshot({sourceDir:source, revision:gitSha(), prs, prAvailability:availability, cityGraph:getCityGraph()});
fs.mkdirSync(path.dirname(output),{recursive:true});
fs.writeFileSync(output,JSON.stringify(snapshot,null,2)+'\n');
console.log(`Wrote ${snapshot.modules.length} Alpha modules, ${snapshot.counts.coreModules} Core modules, ${snapshot.counts.openPrs} open PRs to ${output}`);
