import {label} from './atlas.js';
import {navigation} from './navigation.js';
import {prepare,schedulePlan,csvCell} from './plan.js';
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const name=f=>f.replace(/^PhyslibAlpha\//,'').replace(/\.lean$/,'');
const dest=f=>f.replace(/^PhyslibAlpha\//,'Physlib/');
const key=u=>'physlib-plan:'+u.files.join('|');
const statuses=['To do','In progress','In review','On hold'];
const repo='https://github.com/leanprover-community/physlib';
let units,rev,plan,target='',active,depth=0,index,lookup=[],scopeMap='',scopeStream='',scopeRows=[];
const tasks=new Map();
const meta=u=>tasks.get(u.i)||{status:statuses[0],owner:'',notes:''};
const flags=u=>[u.blocked?'Blocked':'',u.warnings.includes('core-path-overlap')?'Core file exists':'',u.prs.length?u.prs.length+' PR overlap'+(u.prs.length>1?'s':''):''].filter(Boolean).join(' · ');
const nav=navigation('planner',()=>{
 const params=new URLSearchParams();
 for(const id of ['area','min','order'])if($(id).selectedIndex>0)params.set(id,$(id).value);
 if(target)params.set('target',target);
 if(scopeMap)params.set('map',scopeMap);if(scopeStream)params.set('stream',scopeStream);
 if(active)params.set('task',active.files[0]);
 return {params,extra:{depth}};
},(params,extra)=>{
 for(const id of ['area','min','order']){
   $(id).value=params.get(id)||'';if($(id).selectedIndex<0)$(id).selectedIndex=0;
 }
 target=params.get('target')||'';scopeMap=params.get('map')||'';scopeStream=params.get('stream')||'';if(params.has('field'))$('area').value=params.get('field');depth=extra.depth||0;
 active=null;$('task').close();render();
 const u=index.get(params.get('task'));if(u)openTask(u,true);
});
const quantity=(n,word)=>n+' '+word+(n===1?'':'s');
function card(u){
 const m=meta(u);
 return '<button class="ticket" data-id="'+u.i+'"><span class="row"><b>'+esc(label(u.fields[0]))+'</b><small>'+esc(m.status)+'</small></span><strong>'+esc(u.files.map(f=>name(f).split('/').slice(-2).join('/')).join(' + '))+'</strong><span>'+esc(u.credits.join(' · '))+'</span><span class="impact-count"><b>'+u.score+' unlocked</b> · '+quantity(u.count,'declaration')+'</span><span>'+quantity(u.deps.length,'prerequisite')+' · '+quantity(u.out.length,'dependant')+'</span>'+
 (!plan.roots.has(u.i)?'<em>Required by selection</em>':'')+(flags(u)?'<em class="flag">'+esc(flags(u))+'</em>':'')+(m.owner?'<span>Assigned to '+esc(m.owner)+'</span>':'')+'</button>';
}
function render(){
 $('find').value='';$('matches').replaceChildren();
 $('target').innerHTML=target?'Target · '+esc(name(target))+' <button id="clear" class="button secondary">All files</button>':'';
 if(target)$('clear').onclick=()=>filter();
 const allowed=scopeMap||scopeStream?new Set(scopeRows.filter(u=>(!scopeMap||u.maps.includes(scopeMap))&&(!scopeStream||u.stream===Number(scopeStream))).flatMap(u=>u.files)):null;
 const resolved=lookup.find(([,s])=>s===target)?.[2]||target;
 plan=schedulePlan(units,{area:$('area').value,min:Number($('min').value),order:$('order').value,target:resolved,allowed});
 $('counts').textContent=[quantity(plan.roots.size,'goal'),quantity(plan.included.size-plan.roots.size,'prerequisite')].join(' + ')+' · '+quantity(plan.waves.length,'wave');
 $('jump').replaceChildren();
 $('board').innerHTML=plan.waves.map((group,k)=>{
   $('jump').add(new Option('Wave '+(k+1)+' · '+group.length,k));
   return '<section class="lane"><h2>Wave '+(k+1)+' <small>'+group.length+'</small></h2>'+group.map(card).join('')+'</section>';
 }).join('')||'<p>No matching tasks. Try a lower impact threshold or clear filters.</p>';
 $('board').scrollTo(0,0);
 $('board').style.setProperty('--end',plan.waves.length>1?'max(0px, calc(100% - 330px))':'0px');
 $('jump').disabled=!plan.waves.length;
 nav.record();
}
function filter(file=''){
 target=file;scopeMap='';scopeStream='';
 if(target){$('area').selectedIndex=0;$('min').selectedIndex=0}
 render();
}
function links(ids){
 return ids.map(i=>'<button class="ref" data-id="'+i+'">Wave '+units[i].wave+' · '+esc(units[i].files.map(name).join(', '))+'</button>').join('')||'None';
}
function openTask(u,restore=false){
 if(!restore&&active===u)return;
 if(!restore)depth++;
 active=u;
 $('previous').hidden=depth<2;
 const m=meta(u);
 $('content').innerHTML='<div class="breadcrumb">Wave '+u.wave+' · '+u.score+' files unlocked</div><h2 id="title">'+esc(u.files.map(name).join(' + '))+'</h2>'+
 '<a class="button" href="roadmaps.html?target='+encodeURIComponent(u.files[0])+'">View graph →</a> <button class="button secondary" id="isolate">Plan only this task</button>'+
 '<p class="flag">'+esc(flags(u))+' '+u.prs.map(n=>'<a href="'+repo+'/pull/'+Number(n)+'">#'+Number(n)+'</a>').join(' ')+'</p>'+
 '<form id="edit"><label>Assigned to<input id="owner" maxlength="120" placeholder="Unassigned"></label><label>Status<select id="status">'+statuses.map(s=>'<option>'+s+'</option>').join('')+'</select></label><label>Notes<textarea rows="2" id="notes" maxlength="4000"></textarea></label><small id="saved">Saved locally as you type. Status does not change dependency order.</small></form>'+
 '<h3>File footprint</h3>'+u.files.map((f,k)=>'<p><a target="_blank" rel="noopener" href="'+repo+'/blob/'+rev+'/'+f.split('/').map(encodeURIComponent).join('/')+'">'+esc(f)+' ↗</a><br>By '+esc(u.credits[k])+'<br>Proposed destination · '+esc(dest(f))+'</p>').join('')+
 '<h3>Upstream first</h3>'+links(u.deps)+'<h3>Unlocks</h3>'+links(u.unlock)+'<h3>All direct dependants</h3>'+links(u.out)+
 '<h3>API maps</h3>'+esc(u.maps.join(', ')||'Unassigned')+'<h3>Declarations · '+u.count+'</h3><small>Author from the earliest matching Git header in the current file.</small>'+
 u.declarations.map((ds,k)=>'<h4>'+esc(u.files[k])+'</h4>'+ds.map(([id,author,line])=>'<a class="ref" href="./?result='+encodeURIComponent(id)+'">'+esc(id)+'<small>'+esc(author||'Unknown')+' · line '+esc(line||'unknown')+'</small></a>').join('')).join('');
 $('owner').value=m.owner;$('status').value=m.status;$('notes').value=m.notes;
 $('edit').onsubmit=e=>e.preventDefault();
 $('edit').oninput=()=>{
   const record={owner:$('owner').value,status:$('status').value,notes:$('notes').value};
   tasks.set(u.i,record);
   try{localStorage.setItem(key(u),JSON.stringify(record));$('saved').textContent='Saved in this browser.'}catch{$('saved').textContent='Storage unavailable. Export before leaving.'}
   const tile=$('board').querySelector('[data-id="'+u.i+'"]');if(tile)tile.outerHTML=card(u);
 };
 $('isolate').onclick=()=>{dismiss();filter(u.files[0])};
 if(!$('task').open)$('task').showModal();
 $('task').scrollTop=0;nav.record();
}
function dismiss(){
 active=null;depth=0;$('task').close();nav.record(true);
}
function exportPlan(){
 const lines=[['Wave','Goal','Alpha file','Proposed Core path','File authors','Declarations','Files unlocked','Needs','Flags','PRs','Assigned to','Status','Notes','Revision']];
 for(const group of plan.waves)for(const u of group)u.files.forEach((f,k)=>{
   const m=meta(u);
   lines.push([u.wave,plan.roots.has(u.i)?'Goal':'Prerequisite',f,dest(f),u.credits[k],u.declarations[k].length,u.score,u.deps.flatMap(i=>units[i].files).join(' | '),flags(u),u.prs.join(', '),m.owner,m.status,m.notes,rev]);
 });
 const a=document.createElement('a');
 a.href=URL.createObjectURL(new Blob([lines.map(row=>row.map(csvCell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
 a.download='physlib-plan-'+rev.slice(0,8)+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);
}
async function start(){
 const data=await (await fetch('data/planner.json',{cache:'no-cache'})).json();
 units=data.units;rev=data.revision;
 if(!/^[a-f0-9]{40}$/.test(rev)||!units.length)throw Error('Invalid planner snapshot');
 prepare(units);
 const q=new URLSearchParams(location.search);if(q.has('map')||q.has('stream')){const snapshot=await (await fetch('data/roadmaps.json',{cache:'no-cache'})).json();if(snapshot.revision!==rev)throw Error('Snapshot mismatch');scopeRows=snapshot.units;}
 index=new Map();
 for(const u of units){
   for(const f of u.files)index.set(f,u);
   for(const s of [...u.files,...u.declarations.flat().map(d=>d[0])])lookup.push([s.toLowerCase(),s,u.files[0]]);
   try{const m=JSON.parse(localStorage.getItem(key(u)));if(statuses.includes(m?.status))tasks.set(u.i,m)}catch{}
 }
 for(const f of [...new Set(units.flatMap(u=>u.fields))].sort())$('area').add(new Option(label(f),f));
 $('source').textContent='Physlib '+rev.slice(0,12)+' · '+new Date(data.generatedAt).toUTCString()+' · six-hour refresh';
 $('area').onchange=$('min').onchange=()=>filter();
 $('order').onchange=render;
 $('filters').onreset=()=>setTimeout(()=>filter(),0);
 $('filters').onsubmit=e=>{e.preventDefault();$('matches').querySelector('button')?.click()};
 $('find').oninput=()=>{
   const q=$('find').value.trim().toLowerCase();
   $('matches').innerHTML=q?lookup.filter(([s])=>s.includes(q)).sort((a,b)=>(b[0]===q)-(a[0]===q)).slice(0,10).map(([,s,f])=>'<button class="ref" data-file="'+esc(f)+'">'+esc(s)+'</button>').join('')||'No matching files or declarations':'';
 };
 $('jump').onchange=()=>{const b=$('board');b.scrollLeft=b.children[$('jump').selectedIndex].offsetLeft};
 $('board').onscroll=()=>{const b=$('board');if(b.children.length>1)$('jump').selectedIndex=Math.round(b.scrollLeft/b.children[1].offsetLeft)};
 $('close').onclick=dismiss;$('task').oncancel=e=>{e.preventDefault();dismiss()};
 $('previous').onclick=()=>history.back();
 $('return-plan').onclick=e=>{if(document.referrer){const u=new URL(document.referrer);if(u.origin===location.origin&&['roadmaps.html','index.html',''].includes(u.pathname.split('/').at(-1))){e.preventDefault();const depth=history.state?.depth||1;history.go(-depth);}}};
 document.addEventListener('click',e=>{
   const b=e.target.closest('button');if(!b)return;
   if(b.dataset.file)filter(b.dataset.file);
   if(b.dataset.id!==undefined)openTask(units[Number(b.dataset.id)]);
 });
 nav.visit();
}
start().catch(e=>{$('source').textContent='Planner unavailable. Reload to retry.';console.error(e)});
