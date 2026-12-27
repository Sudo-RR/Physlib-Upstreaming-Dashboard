import fs from 'node:fs';
import assert from 'node:assert/strict';
const p=process.argv[2];if(!p)throw Error('Usage: node scripts/validate.mjs snapshot.json');
const s=JSON.parse(fs.readFileSync(p,'utf8'));
assert.equal(s.schemaVersion,1);assert.equal(s.source.repository,'leanprover-community/physlib');
assert.match(s.source.revision,/^[a-f0-9]{40}$/);
assert.equal(s.dataAvailability.prs,'available');
assert.equal(s.counts.alphaModules,s.modules.length);assert.equal(s.counts.openPrs,s.openPrs.length);
const ids=new Set();for(const m of s.modules){assert(!ids.has(m.id),`Duplicate ${m.id}`);ids.add(m.id);assert(m.path.startsWith('PhyslibAlpha/')&&m.path.endsWith('.lean'));assert.equal(m.corePath,'Physlib/'+m.path.slice('PhyslibAlpha/'.length));assert(Array.isArray(m.imports));assert(Array.isArray(m.blockers));assert(Array.isArray(m.prs));}
if(s.source.cityGraph==='revision-mismatch')console.warn('City graph revision differs; City fields deliberately excluded');
console.log(`Validated snapshot for ${s.source.revision}: ${s.modules.length} Alpha modules`);
