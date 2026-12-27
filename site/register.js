import {selectRows} from './register-model.js';
const $=id=>document.getElementById(id);
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const repo='https://github.com/Sudo-RR/Physlib-Upstreaming-Dashboard';
const upstream='https://github.com/leanprover-community/physlib';
const fmt=n=>Number(n).toLocaleString('en-GB');
const date=v=>v?new Date(v).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}):'Unknown';
const field=v=>v.replace(/([a-z])([A-Z])/g,'$1 $2');
const labels={green:'Immediate',yellow:'Lower',red:'Higher'};
const pill=r=>'<span class="pill '+r.indicator+'"><i class="dot '+r.indicator+'"></i>'+labels[r.indicator]+' · '+fmt(r.coupling)+'</span>';
let data,byId=new Map(),filtered=[],page=0,sort='age',direction=-1;
const controls=['search','field','author','indicator','api','from','to','min','max','provenance','map-search'];
const val=id=>$(id).value;
function optionList(id,values,format=x=>x){for(const value of [...new Set(values)].filter(Boolean).sort((a,b)=>a.localeCompare(b))){const option=document.createElement('option');option.value=value;option.textContent=format(value);$(id).append(option)}}
function apply(){
 if(!data)return;
 filtered=selectRows(data.rows,Object.fromEntries(controls.map(id=>[id,val(id)])),sort,direction);
 page=0;render();
}
function render(){
 const per=Number(val('page-size')),first=page*per,last=Math.min(first+per,filtered.length);
 $('count').textContent=fmt(filtered.length)+' of '+fmt(data.rows.length)+' results';
 $('rows').innerHTML=filtered.slice(first,last).map(r=>'<tr><td><button class="result" data-id="'+esc(r.id)+'">'+esc(r.id)+'</button><span class="file">'+esc(r.path)+'</span></td><td>'+esc(field(r.field))+'</td><td>'+esc(date(r.provenance?.created))+'</td><td>'+esc(r.provenance?.author??'Unknown')+'</td><td>'+ (r.age===null?'Unknown':fmt(r.age)+' days')+'</td><td>'+pill(r)+'</td><td>'+(r.apiMap?'<span class="'+r.apiMap.source+'">'+esc(r.apiMap.source)+'</span><span class="file">'+esc(r.apiMap.label)+'</span>':'<span class="unknown">Unassigned</span>')+'</td></tr>').join('')||'<tr><td colspan="7" class="empty">No declarations match these filters.</td></tr>';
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
function show(id){
 const r=byId.get(id);if(!r)return;
 const p=r.provenance;
 $('detail').innerHTML='<div class="breadcrumb">'+esc(field(r.field))+'</div><h2 id="detail-title">'+esc(r.id)+'</h2><a href="'+esc(sourceLink(r))+'" target="_blank" rel="noopener">'+esc(r.path)+':'+r.line+' ↗</a><div class="detail-grid"><div><small>Merge indicator</small>'+pill(r)+'</div><div><small>Time in staging</small>'+ (r.age===null?'Unknown':fmt(r.age)+' days')+'</div><div><small>Date created</small>'+esc(date(p?.created))+'</div><div><small>Author</small>'+esc(p?.author??'Unknown')+'</div></div>'+
 (p?'<p class="small-note">Earliest observed header addition: <a href="'+upstream+'/commit/'+esc(p.commit)+'" target="_blank" rel="noopener">'+esc(p.commit.slice(0,12))+' ↗</a> · staged '+esc(date(p.staged))+(p.stagingCommit?' · <a href="'+upstream+'/commit/'+esc(p.stagingCommit)+'" target="_blank" rel="noopener">staging commit ↗</a>':'')+'</p>':'<p class="small-note">No matching Git creation evidence was found.</p>')+
 ((r.warnings.length||!r.valueAvailable)?'<div class="warning"><b>Separate review signals:</b> '+esc([...r.warnings,...(!r.valueAvailable?['No available declaration body']:[])].join(', '))+' (module flags may apply to other results in this file).</div>':'')+
 '<h3>Physlib Core dependencies · '+fmt(r.core.length)+'</h3>'+refList(r.core)+'<h3>Alpha dependencies · '+fmt(r.alpha.length)+'</h3>'+refList(r.alpha)+'<h3>Alpha dependants · '+fmt(r.dependants.length)+'</h3>'+refList(r.dependants)+
 '<h3>API map</h3><p>'+esc(r.apiMap?.label??'Unassigned')+(r.apiMap?' · '+esc(r.apiMap.source):'')+'</p><div class="label-form"><input id="label-input" aria-label="API map label" placeholder="API map path or title" value="'+esc(r.apiMap?.label??'')+'"><button class="button" id="propose">Propose label ↗</button></div><p class="small-note">Opens a prefilled GitHub issue in the dashboard repository. For immediate maintainer editing, <a href="'+repo+'/edit/main/config/api-maps.json" target="_blank" rel="noopener">edit the persistent label registry</a>. Approved edits appear after the next refresh. <button class="result" id="copy-label">Copy JSON entry</button><span role="status" id="copy-status"></span></p>';
 const roadmap=document.createElement('a');
 roadmap.className='button';roadmap.textContent='View upstream roadmap';
 roadmap.href='roadmaps.html?target='+encodeURIComponent(r.id);
 $('detail-title').after(roadmap,document.createElement('br'));
 $('propose').onclick=()=>{const label=$('label-input').value.trim();if(!label){$('label-input').focus();return}const title='API map label: '+r.id;const body='Declaration: `'+r.id+'`\n\nProposed API map: '+label+'\n\nSource: '+sourceLink(r)+'\n\nMaintainer: add the exact declaration and label to config/api-maps.json via PR.';window.open(repo+'/issues/new?title='+encodeURIComponent(title)+'&body='+encodeURIComponent(body),'_blank','noopener')};
 $('copy-label').onclick=async()=>{const label=$('label-input').value.trim();if(!label){$('label-input').focus();return}try{await navigator.clipboard.writeText(JSON.stringify(r.id)+': '+JSON.stringify(label));$('copy-status').textContent=' Copied.'}catch{$('copy-status').textContent=' Clipboard unavailable; use the issue link.'}};
 if(!$('inspector').open)$('inspector').showModal();$('inspector').scrollTop=0;$('close').focus();
}
document.addEventListener('click',e=>{const item=e.target.closest('[data-id]');if(item)show(item.dataset.id);const th=e.target.closest('th[data-key]');if(th&&data){if(sort===th.dataset.key)direction*=-1;else{sort=th.dataset.key;direction=1}apply()}const metric=e.target.closest('[data-indicator]');if(metric&&data){$('indicator').value=metric.dataset.indicator;apply();$('backlog-title').scrollIntoView({behavior:'smooth'})}});
$('close').onclick=()=>$('inspector').close();
for(const id of controls)$(id).addEventListener('input',apply);
$('reset').onclick=()=>{for(const id of controls)$(id).value='';apply()};
$('page-size').onchange=()=>{page=0;if(data)render()};
$('previous').onclick=()=>{if(page>0){page--;render()}};
$('next').onclick=()=>{if((page+1)*Number(val('page-size'))<filtered.length){page++;render()}};
async function load(){
 try{
  const response=await fetch('data/register.json',{cache:'no-cache'});
  if(!response.ok)throw Error('Register not yet published');
  data=await response.json();
  if(data.schemaVersion!==1||!Array.isArray(data.rows)||!data.rows.length||!/^[a-f0-9]{40}$/.test(data.revision))throw Error('Invalid snapshot');
  byId=new Map(data.rows.map(r=>[r.id,r]));
  $('source').innerHTML='Updated '+esc(new Date(data.generatedAt).toLocaleString('en-GB',{timeZone:'UTC'}))+' UTC · <a href="'+upstream+'/commit/'+data.revision+'">Physlib '+data.revision.slice(0,12)+' ↗</a> · six-hour refresh';
  $('total').textContent=fmt(data.rows.length);
  for(const key of Object.keys(labels))$(key).textContent=fmt(data.rows.filter(r=>r.indicator===key).length);
  $('median-note').textContent='Median nonzero coupling: '+data.threshold+'. Indicators measure unique direct Alpha links, not proof validity or review approval.';
  optionList('field',data.rows.map(r=>r.field),field);optionList('author',data.rows.map(r=>r.provenance?.author));
  apply();
  const selected=new URLSearchParams(location.search).get('result');
  if(selected)show(selected);
 }catch(e){$('source').textContent='Declaration register unavailable. No dependency claims are shown.';$('source').classList.add('source-error');$('rows').innerHTML='<tr><td colspan="7" class="empty">The declaration snapshot is not available. <a href="analytics.html">Open module analytics</a> or <a href="'+repo+'/actions">check refresh status</a>.</td></tr>';console.error(e)}
}
load();
