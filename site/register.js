import {navigation} from './navigation.js';
import {selectRows,recommend} from './register-model.js';
const $=id=>document.getElementById(id);
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const repo='https://github.com/physlib-community/Physlib-Upstreaming-Dashboard';
const upstream='https://github.com/leanprover-community/physlib';
const fmt=n=>Number(n).toLocaleString('en-GB');
const date=v=>v?new Date(v).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}):'Unknown';
const field=v=>v.replace(/([a-z])([A-Z])/g,'$1 $2');
const labels={green:'Isolated',yellow:'Lower',red:'Higher'};
const pill=r=>'<span class="pill '+r.indicator+'"><i class="dot '+r.indicator+'"></i>'+labels[r.indicator]+' · '+fmt(r.coupling)+'</span>';
let data,byId=new Map(),filtered=[],page=0,sort='age',direction=-1;
const controls=['search','field','author','indicator','api','from','to','min','max','provenance','map-search','action','window','edited','n','needs','used'];
const val=id=>$(id).value;
function optionList(id,values,format=x=>x){for(const value of [...new Set(values)].filter(Boolean).sort((a,b)=>a.localeCompare(b))){const option=document.createElement('option');option.value=value;option.textContent=format(value);$(id).append(option)}}
let current='',trail=0,linked=false;
const nav=navigation('register',()=>{
 const params=new URLSearchParams();
 for(const id of controls)if(val(id))params.set(id,val(id));
 if(page)params.set('page',page+1);
 if(val('page-size')!=='25')params.set('size',val('page-size'));
 if(sort!=='age'||direction!==-1){params.set('sort',sort);params.set('direction',direction)}
 if(current)params.set('result',current);
 return {params,extra:{trail,linked,nested:!$('prior').hidden}};
},(params,extra)=>{
 for(const id of controls)$(id).value=params.get(id)||'';
 $('page-size').value=['25','50','100'].includes(params.get('size'))?params.get('size'):'25';
 sort=Array.from(document.querySelectorAll('th[data-key]'),t=>t.dataset.key).includes(params.get('sort'))?params.get('sort'):'age';
 direction=params.get('direction')==='1'?1:-1;
 current='';trail=extra.trail||0;linked=extra.linked??params.has('result');
 apply();
 page=Math.max(0,Math.min(Math.ceil(filtered.length/Number(val('page-size')))-1,parseInt(params.get('page'),10)-1||0));
 render();
 if(byId.has(params.get('result')))show(params.get('result'),true);
 else {$('prior').hidden=true;$('inspector').close()}
});
function apply(event){
 if(!data)return;
 for(const r of data.rows)r.action=recommend(r,Number(val("window"))||30);
 filtered=selectRows(data.rows,Object.fromEntries(controls.map(id=>[id,val(id)])),sort,direction);
 page=0;render();nav.record(event?.target?.tagName==="INPUT");
}
const headings=[...document.querySelectorAll('#headers th')];
for(const th of headings)$('sort-column').add(new Option(th.dataset.key==='needs'?'Prerequisites':th.textContent,th.dataset.key));
$('sort-column').onchange=()=>{sort=val('sort-column');direction=1;apply()};
$('direction').onclick=()=>{direction*=-1;apply()};
function render(){
 $('sort-column').value=sort;
 $('direction').textContent=direction===1?'↑ Ascending':'↓ Descending';
 const per=Number(val('page-size')),first=page*per,last=Math.min(first+per,filtered.length);
 $('count').textContent=fmt(filtered.length)+' of '+fmt(data.rows.length)+' files';
 $('rows').innerHTML=filtered.slice(first,last).map(r=>{
   const path=r.path.split('/').slice(1);
   return '<tr><td><small>'+esc(field(r.field))+'</small><button class="result" data-id="'+esc(r.id)+'">'+esc(path.slice(1).join('/')||path[0])+'</button><small>'+r.n+' declarations</small></td>'+
     '<td><b>'+esc(r.action)+'</b><small>Coupling '+pill(r)+'</small></td>'+
     '<td>'+esc(r.author)+'</td>'+
     '<td><b>'+(r.age??'—')+' days</b><small>Created '+date(r.created)+'<br>Edited '+date(r.edited)+'</small></td>'+
     '<td>'+r.needs+' prerequisites<br>'+r.used+' dependants</td>'+
     '<td>'+esc(r.map||'—')+'</td></tr>';
 }).join('')||'<tr><td colspan="6">No matching files</td></tr>';
 $('page-caption').textContent=filtered.length?'Showing '+fmt(first+1)+'–'+fmt(last)+' of '+fmt(filtered.length):'0 results';
 $('page-number').textContent=String(page+1);
 $('previous').disabled=page===0;$('next').disabled=last>=filtered.length;
 for(const th of document.querySelectorAll('th[data-key]')){if(th.dataset.key===sort)th.setAttribute('aria-sort',direction===1?'ascending':'descending');else th.removeAttribute('aria-sort')}
}
function sourceLink(r){return upstream+'/blob/'+data.revision+'/'+r.path.split('/').map(encodeURIComponent).join('/')+(r.line?'#L'+r.line:'')}
function refList(rows){
 if(!rows.length)return '<p class="small-note">None detected in the elaborated environment.</p>';
 return '<ul class="ref-list">'+rows.map(r=>'<li>'+(byId.has(r.id)?'<button class="result" data-id="'+esc(r.id)+'">'+esc(r.id)+'</button>':'<a href="'+esc(sourceLink(r))+'" target="_blank" rel="noopener">'+esc(r.id)+' ↗</a>')+'<span class="file">'+esc(r.module)+(r.kind?' · '+esc(r.kind.join(' + ')):'')+'</span></li>').join('')+'</ul>';
}
async function show(id,restore=false){
 const entry=byId.get(id);if(!entry)return;
 if(!restore&&current===id)return;
 if(!restore)trail++;
 current=id;
 if(restore)$('prior').hidden=!history.state?.extra?.nested;
 else $('prior').hidden=!$('inspector').open;
 if(linked&&!trail&&history.state?.depth){$('prior').hidden=false;$('prior').textContent='← Back'}
 else $('prior').textContent='← Previous';
 $('drawer-title').hidden=!$('prior').hidden;
 nav.record();
 function display(){
   if(!$('inspector').open)$('inspector').showModal();
   $('inspector').scrollTop=0;$('close').focus();
 }
 const file=entry.file||entry;
 const btn=(id,label)=>'<button class="result" data-id="'+esc(id)+'">'+esc(label)+'</button>';
 if(!entry.file){
   const days=Number(val('window'))||30;
   const a=file.adoption?.[days],g=file.graph;
   const commit=event=>event?'<a href="'+upstream+'/commit/'+esc(event.sha)+'">'+date(event.time)+' · '+esc(event.sha.slice(0,8))+'</a>':'Unknown';
   const activity='<h3>Development</h3><p>Last modified '+commit(file.edit)+' · '+esc(file.edit?.reason||'Unknown')+
     '<br>Last substantive edit '+commit(file.substantive)+'</p><h3>Adoption</h3><p>'+
     (a?.complete?new Set(a.added.map(x=>x.user)).size+' new downstream files':'Incomplete history · undetermined')+
     (a?.added.map(x=>'<br>'+esc(x.user)+' · '+commit(x)).join('')||'')+'</p>'+
     '<p>'+ (file.used||file.peers.length?'Other files depend on this result. Resolve dependencies before removal.':
       file.needs?'No downstream blockers. This file still needs prerequisites.':'Isolated in the refined graph.')+
     ' Deletion requires human review.</p>';
   const comparison=g?'<h3>Roadmap comparison</h3><p>'+g.original+' original prerequisites → '+g.refined+
     ' refined · import check '+esc(g.status)+'</p>'+g.edges.map(e=>'<p>'+esc(e.id)+' · '+esc(e.kind)+
     (e.included?' retained':' removed after compilation')+esc(e.declarations.length?' · uses '+e.declarations.join(', '):'')+'</p>').join(''):'';
   const links=xs=>xs.map(f=>btn('file:'+f,f)).join('<br>')||'None';
   const reach=key=>{
     const seen=new Set([file.path]);
     for(const path of seen){
       const x=byId.get('file:'+path);
       for(const f of [...x[key],...x.peers])seen.add(f);
     }
     return seen.size-1;
   };
   $('detail').innerHTML='<div class="breadcrumb">'+esc(field(file.field))+' · Wave '+file.wave+'</div><h2 id="detail-title">'+esc(file.path)+'</h2><p>'+esc(file.author)+'</p><a class="button" href="roadmaps.html?target='+encodeURIComponent(file.path)+'">Graph</a> <a class="button" href="planner.html?target='+encodeURIComponent(file.path)+'">Plan this for Upstreaming</a> <a href="'+esc(sourceLink(file))+'">Source ↗</a>'+
    '<h3>'+esc(file.action)+'</h3>'+activity+comparison+'<h3>Upstreaming progress</h3><p>Created '+date(file.created)+' · Last edit '+date(file.edited)+' · '+(file.idle??'Unknown')+' days since edit</p><p>Transitive Alpha imports over '+days+' days · '+(file.counts[days]??'Unknown')+' → '+(file.counts[0]??'Unknown')+'</p><p>'+esc([...file.warnings,...file.prs.map(n=>'PR #'+n),file.map].filter(Boolean).join(' · '))+'</p>'+
    '<h3>Prerequisites · '+file.needs+' direct / '+reach('deps')+' total</h3>'+links(file.deps)+'<h3>Dependants · '+file.used+' direct / '+reach('out')+' total</h3>'+links(file.out)+(file.peers.length?'<h3>Move together</h3>'+links(file.peers):'')+
    '<h3>Declarations · '+file.n+'</h3>'+file.declarations.map(d=>btn(d,d)).join('<br>');
   display();return;
 }
 $('detail').innerHTML='<h2 id="detail-title">Loading declaration…</h2>';display();
 let r;
 try{
   const payload=await (await fetch('data/details/'+file.shard+'.json?v='+data.revision)).json();
   if(payload.revision!==data.revision||payload.path!==file.path)throw Error();
   r=payload.ds.find(d=>d.id===id);if(!r)throw Error();
 }catch{
   if(current===id)$('detail').textContent='Declaration unavailable. Reload the register to refresh the snapshot.';
   return;
 }
 if(current!==id)return;
 const p=r.provenance;
 $('detail').innerHTML='<div class="breadcrumb">'+esc(field(r.field))+'</div><h2 id="detail-title">'+esc(r.id)+'</h2><a href="'+esc(sourceLink(r))+'" target="_blank" rel="noopener">'+esc(r.path)+':'+r.line+' ↗</a><div class="detail-grid"><div><small>Merge indicator</small>'+pill(r)+'</div><div><small>Time in staging</small>'+ (r.age===null?'Unknown':fmt(r.age)+' days')+'</div><div><small>Date created</small>'+esc(date(p?.created))+'</div><div><small>Author</small>'+esc(p?.author??'Unknown')+'</div></div>'+
 (p?'<p class="small-note">Earliest observed header addition: <a href="'+upstream+'/commit/'+esc(p.commit)+'" target="_blank" rel="noopener">'+esc(p.commit.slice(0,12))+' ↗</a> · staged '+esc(date(p.staged))+(p.stagingCommit?' · <a href="'+upstream+'/commit/'+esc(p.stagingCommit)+'" target="_blank" rel="noopener">staging commit ↗</a>':'')+'</p>':'<p class="small-note">No matching Git creation evidence was found.</p>')+
 ((r.warnings.length||!r.valueAvailable)?'<div class="warning"><b>Separate review signals:</b> '+esc([...r.warnings,...(!r.valueAvailable?['No available declaration body']:[])].join(', '))+' (module flags may apply to other results in this file).</div>':'')+
 '<h3>Physlib Core dependencies · '+fmt(r.core.length)+'</h3>'+refList(r.core)+'<h3>Alpha dependencies · '+fmt(r.alpha.length)+'</h3>'+refList(r.alpha)+'<h3>Alpha dependants · '+fmt(r.dependants.length)+'</h3>'+refList(r.dependants)+
 '<h3>API map</h3><p>'+esc(r.apiMap?.label??'Unassigned')+(r.apiMap?' · '+esc(r.apiMap.source):'')+'</p><div class="label-form"><input id="label-input" aria-label="API map label" placeholder="API map path or title" value="'+esc(r.apiMap?.label??'')+'"><button class="button" id="propose">Propose label ↗</button></div><p class="small-note">Opens a prefilled GitHub issue in the dashboard repository. For immediate maintainer editing, <a href="'+repo+'/edit/main/config/api-maps.json" target="_blank" rel="noopener">edit the persistent label registry</a>. Approved edits appear after the next refresh. <button class="result" id="copy-label">Copy JSON entry</button><span role="status" id="copy-status"></span></p>';
 const roadmap=document.createElement('a');
 roadmap.className='button';roadmap.textContent='View upstream roadmap';
 roadmap.href='roadmaps.html?target='+encodeURIComponent(r.id);
 $('detail-title').insertAdjacentHTML('beforebegin',btn(file.id,'← '+file.path));
 $('detail-title').after(roadmap,document.createElement('br'));
 $('propose').onclick=()=>{const label=$('label-input').value.trim();if(!label){$('label-input').focus();return}const title='API map label: '+r.id;const body='Declaration: `'+r.id+'`\n\nProposed API map: '+label+'\n\nSource: '+sourceLink(r)+'\n\nMaintainer: add the exact declaration and label to config/api-maps.json via PR.';window.open(repo+'/issues/new?title='+encodeURIComponent(title)+'&body='+encodeURIComponent(body),'_blank','noopener')};
 $('copy-label').onclick=async()=>{const label=$('label-input').value.trim();if(!label){$('label-input').focus();return}try{await navigator.clipboard.writeText(JSON.stringify(r.id)+': '+JSON.stringify(label));$('copy-status').textContent=' Copied.'}catch{$('copy-status').textContent=' Clipboard unavailable; use the issue link.'}};
 if(!$('inspector').open)$('inspector').showModal();$('inspector').scrollTop=0;$('close').focus();
}
document.addEventListener('click',e=>{const item=e.target.closest('[data-id]');if(item)show(item.dataset.id);const th=e.target.closest('th[data-key]');if(th&&data){if(sort===th.dataset.key)direction*=-1;else{sort=th.dataset.key;direction=1}apply()}const metric=e.target.closest('[data-indicator]');if(metric&&data){$('indicator').value=metric.dataset.indicator;apply();$('backlog-title').scrollIntoView({behavior:'smooth'})}});
$('prior').onclick=()=>history.back();
function dismiss(){
 if(trail&&!linked){history.go(-trail);return}
 current='';linked=false;trail=0;$('inspector').close();$('prior').hidden=true;nav.record(true);
}
$('close').onclick=dismiss;
$('inspector').oncancel=e=>{e.preventDefault();dismiss()};
for(const id of controls)$(id).addEventListener('input',apply);
$('reset').onclick=()=>{for(const id of controls)$(id).value='';apply()};
$('page-size').onchange=()=>{page=0;if(data){render();nav.record()}};
$('previous').onclick=()=>{if(page>0){page--;render();nav.record();$('backlog-title').scrollIntoView()}};
$('next').onclick=()=>{if((page+1)*Number(val('page-size'))<filtered.length){page++;render();nav.record();$('backlog-title').scrollIntoView()}};
async function load(){
 try{
  const response=await fetch('data/files.json',{cache:'no-cache'});
  if(!response.ok)throw Error('Register not yet published');
  data=await response.json();
  if(data.schemaVersion!==1||!Array.isArray(data.rows)||!data.rows.length||!/^[a-f0-9]{40}$/.test(data.revision))throw Error('Invalid snapshot');
  byId=new Map(data.rows.map(r=>[r.id,r]));
  for(const file of data.rows)for(const id of file.declarations)byId.set(id,{file});
  optionList('action',['Upstream','Continue development','Resolve blocker','Review for deletion','Review activity','Coordinate','Undetermined']);
  $('source').innerHTML='Updated '+esc(new Date(data.generatedAt).toLocaleString('en-GB',{timeZone:'UTC'}))+' UTC · <a href="'+upstream+'/commit/'+data.revision+'">Physlib '+data.revision.slice(0,12)+' ↗</a> · six-hour refresh';
  $('total').textContent=fmt(data.rows.length);
  for(const key of Object.keys(labels))$(key).textContent=fmt(data.rows.filter(r=>r.indicator===key).length);
  $('median-note').textContent='Median nonzero coupling: '+data.threshold+'. Indicators measure unique direct Alpha links, not proof validity or review approval.';
  optionList('field',data.rows.map(r=>r.field),field);optionList('author',data.rows.flatMap(r=>r.authors));
  nav.visit();
 }catch(e){$('source').textContent='File register unavailable. No dependency claims are shown.';$('source').classList.add('source-error');$('rows').innerHTML='<tr><td colspan="7" class="empty">The declaration snapshot is not available. <a href="'+repo+'/actions">check refresh status</a>.</td></tr>';console.error(e)}
}
load();
