import {draw,label} from './atlas.js';
import {closure,route} from './routes.js';
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const github='https://github.com/leanprover-community/physlib';
const name=u=>u.files[0].replace(/^PhyslibAlpha\//,'').replace(/\.lean$/,'')+(u.files.length>1?' +'+(u.files.length-1):'');
const number=n=>n.toLocaleString('en-GB');
let units,rev,search=[],plan,selected,target,rows;
const done=new Set(), reach=new Map();
const pick=(i,text,extra='')=>'<button type="button" class="unit '+(i===selected?'selected':'')+'" data-unit="'+i+'">'+esc(text)+'<small>'+esc(extra)+'</small></button>';
const fields=['field','map','stream'];
function selectTarget(value){
  target=value;
  fields.forEach(k=>$(k).value='');
  $('query').value=value||'';$('suggestions').replaceChildren();
  history.replaceState(null,'',value?'?target='+encodeURIComponent(value):location.pathname);
  selected=undefined;refresh();
}
function refresh(){
  const found=target?search.find(([s])=>s===target):null;
  const roots=target?(found?[found[1]]:[]):units.filter(u=>
    (!$('field').value||u.fields.includes($('field').value))&&
    (!$('map').value||u.maps.includes($('map').value))&&
    (!$('stream').value||u.stream===Number($('stream').value))).map(u=>u.i);
  plan=route(units,roots,done);
  rows=new Map(plan.rows.map(u=>[u.i,u]));
  $('target').textContent=target?(found?'Target · '+target:'Target absent from this snapshot · '+target):'';
  const ready=plan.rows.filter(u=>u.ready);
  const overlap=plan.rows.filter(u=>u.prs.length);
  $('summary').innerHTML=[[plan.rows.length,'remaining units'],[ready.length,'dependency-ready'],[plan.chain.length,'waves'],[overlap.length,'with open PRs'],[plan.included.size-roots.length,'additional prerequisites']].map(([n,s])=>'<span><b>'+number(n)+'</b>'+s+'</span>').join('')+
    (done.size?'<button class="button secondary" id="undo">Reset simulation ('+done.size+')</button>':'');
  if(done.size)$('undo').onclick=()=>{done.clear();refresh()};
  if(!rows.has(selected))selected=found&&rows.has(found[1])?found[1]:plan.chain[0];
  $('path').innerHTML=plan.chain.length?'<b>Longest remaining chain</b><div>'+plan.chain.map(i=>pick(i,name(units[i]))).join(' → ')+'</div>':roots.length?'All selected units simulated.':'No matching files. Clear the selection to see all workstreams.';
  renderWaves();inspect();
}
function score(u){
  const k=$('rank').value;
  if(k==='reach'){
    if(!reach.has(u.i))reach.set(u.i,closure(units,[u.i],'out').size-1);
    return reach.get(u.i);
  }
  return k==='out'?u.out.length:u[k]??-1;
}
function renderWaves(){
  const groups=[];
  for(const u of plan.rows)(groups[u.level-1]??=[]).push(u);
  const max=Math.max(1,...groups.map(g=>g.length));
  $('waves').replaceChildren();
  groups.forEach((g,k)=>{
    const d=document.createElement('details');
    d.innerHTML='<summary>Wave '+(k+1)+'<span><i style="width:'+100*g.length/max+'%"></i></span><small>'+g.length+' units</small></summary><div></div>';
    const fill=()=>{
      if(!d.open||d.lastElementChild.childElementCount)return;
      g.sort((a,b)=>score(b)-score(a)||a.i-b.i);
      d.lastElementChild.innerHTML=g.map(u=>pick(u.i,name(u),
        (u.blocked?'Blocked':u.ready?'Ready':u.pending.length+' prerequisites')+' · '+u.unlocks+' unlocks'+
        (u.prs.length?' · PR overlap':'')+(u.warnings.length?' · review flags':'')+
        ($('rank').value==='unlocks'?'':' · '+$('rank').selectedOptions[0].text+': '+(score(u)<0?'unknown':score(u))))).join('');
    };
    d.ontoggle=fill;d.open=k===0;fill();$('waves').append(d);
  });
}
function paint(){
 draw(plan,units,selected,!target&&!fields.some(k=>$(k).value),esc,pick);
 if($('trace'))$('trace').onclick=()=>selectTarget(units[selected].files[0]);
}
function inspect(){
  paint();
  const u=rows.get(selected);
  document.querySelectorAll('[data-unit]').forEach(el=>el.classList.toggle('selected',Number(el.dataset.unit)===selected));
  const box=$('inspect');box.scrollTop=0;
  const side=(ids,label)=>'<div><b>'+label+' ('+ids.length+')</b>'+ids.slice(0,3).map(i=>pick(i,name(units[i]),done.has(i)?'Simulated':'')).join('')+(ids.length>3?'See all in inspector':'')+'</div>';
  $('branch').innerHTML=u?side(u.deps,'Prerequisites')+'<span>→</span><div><b>Wave '+u.level+'</b>'+pick(u.i,name(u))+'</div><span>→</span>'+side(u.out,'Dependants'):'';
  if(!u){box.textContent='Select a file to inspect its prerequisites.';return}
  const links=ids=>ids.map(i=>pick(i,name(units[i]),done.has(i)?'Simulated':rows.has(i)?'Wave '+rows.get(i).level:'Outside selection')).join('')||'<p>None</p>';
  const alerts=[...u.warnings,...u.missing,u.blocked?'Unresolved prerequisite in this route':'',u.prs.length?'Check overlapping PRs before starting':''].filter(Boolean);
  box.innerHTML='<div class="breadcrumb">Wave '+u.level+' · Workstream '+u.stream+'</div><h2>'+esc(name(u))+'</h2>'+
    '<p>'+u.pending.length+' pending prerequisites · '+u.out.length+' direct dependants · '+u.depth+' downstream levels</p>'+
    (alerts.length?'<div class="warning">'+esc(alerts.join(' · '))+'</div>':'')+
    u.prs.map(n=>'<a href="'+github+'/pull/'+Number(n)+'">Open PR #'+Number(n)+' ↗</a>').join('')+
    u.files.map(f=>'<a href="'+github+'/blob/'+rev+'/'+f.split('/').map(encodeURIComponent).join('/')+'">'+esc(f)+' ↗</a>').join('')+
    '<button class="button secondary" id="focus">Plan this file</button> '+
    (u.ready?'<button class="button" id="simulate">Simulate upstreaming</button>':'')+
    '<h3>Prerequisites</h3>'+links(u.deps)+'<h3>Dependants</h3>'+links(u.out)+
    '<h3>API maps</h3><p>'+esc(u.maps.join(', ')||'Unassigned')+'</p>'+
    '<details><summary>Staged declarations ('+u.results.length+')</summary>'+u.results.map(id=>'<a class="result" href="./?result='+encodeURIComponent(id)+'">'+esc(id)+'</a>').join('')+'</details>';
  $('focus').onclick=()=>selectTarget(u.files[0]);
  if(u.ready)$('simulate').onclick=()=>{done.add(u.i);refresh()};
}
async function start(){
 const response=await fetch('data/roadmaps.json',{cache:'no-cache'});
 if(!response.ok)throw Error('Missing graph');
 const data=await response.json();units=data.units;rev=data.revision;
 if(!/^[a-f0-9]{40}$/.test(rev)||!units.length)throw Error('Invalid graph');
 $('source').textContent='Physlib '+rev.slice(0,12)+' · '+data.streams+' workstreams · '+new Date(data.generatedAt).toUTCString()+' · six-hour refresh';
 for(const u of units)for(const s of [...u.files,...u.results])search.push([s,u.i,s.toLowerCase()]);
 for(const k of ['field','map'])for(const s of [...new Set(units.flatMap(u=>u[k+'s']))].sort())$(k).add(new Option(label(s),s));
 const sizes=new Map();
 for(const u of units)sizes.set(u.stream,(sizes.get(u.stream)||0)+1);
 for(const [i,n] of [...sizes].sort((a,b)=>b[1]-a[1]))$('stream').add(new Option('Stream '+i+' · '+n+' units',i));
 $('query').oninput=()=>{
   const q=$('query').value.trim().toLowerCase();
   if(!q){selectTarget(null);return}
   const matches=search.filter(x=>x[2].includes(q)).sort((a,b)=>(b[2]===q)-(a[2]===q)).slice(0,15);
   $('suggestions').innerHTML=matches.map(([s])=>'<button type="button" class="unit" data-target="'+esc(s)+'">'+esc(s)+'</button>').join('')||'No matching declaration or file';
 };
 $('scope').onsubmit=e=>{e.preventDefault();$('suggestions').querySelector('button')?.click()};
 $('scope').onreset=()=>setTimeout(()=>selectTarget(null),0);
 for(const k of fields)$(k).onchange=()=>{target=null;selected=undefined;$('query').value='';$('suggestions').replaceChildren();history.replaceState(null,'',location.pathname);refresh()};
 const scene=$('scene');
 $('back').onclick=()=>selectTarget(null);
 for(const id of ['minus','plus','fit'])$(id).onclick=()=>{
   const svg=scene.querySelector('svg');if(!svg)return;
   const old=Number(scene.dataset.scale||1);
   const scale=id==='fit'?Math.min(1,scene.clientWidth/svg.viewBox.baseVal.width,640/svg.viewBox.baseVal.height):Math.min(3,Math.max(.05,old*(id==='plus'?1.25:.8)));
   scene.dataset.scale=scale;scene.dataset.zoom="1";
   const x=scene.scrollLeft+scene.clientWidth/2,y=scene.scrollTop+scene.clientHeight/2;
   svg.setAttribute('width',svg.viewBox.baseVal.width*scale);
   svg.setAttribute('height',svg.viewBox.baseVal.height*scale);
   scene.scrollTo(x*scale/old-scene.clientWidth/2,y*scale/old-scene.clientHeight/2);
 };
 function activate(e){
   const item=e.target.closest('[data-area],[data-node]');if(!item)return;
   if(item.dataset.area){
     $('map').value=$('stream').value='';
     $('field').value=item.dataset.area;$('field').onchange();
     $('atlas-title').scrollIntoView({block:'start'});
   }else{selected=Number(item.dataset.node);inspect()}
 }
 scene.onclick=activate;
 $('distribution').onclick=activate;
 scene.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();activate(e)}};
 scene.onmouseover=e=>{
   const f=e.target.closest('[data-area]')?.dataset.area;
   for(const path of scene.querySelectorAll('[data-edge]'))path.style.opacity=!f||path.dataset.edge.split('|').includes(f)?1:.08;
 };
 scene.onmouseleave=()=>scene.querySelectorAll('[data-edge]').forEach(p=>p.style.opacity=1);
 $('rank').onchange=renderWaves;
 document.addEventListener('click',e=>{
   const b=e.target.closest('button');if(!b)return;
   if(b.dataset.target)selectTarget(b.dataset.target);
   if(b.dataset.unit!==undefined){
     const i=Number(b.dataset.unit);
     if(!rows.has(i)){if(!done.has(i))selectTarget(units[i].files[0]);return}
     selected=i;inspect();$('inspect').focus({preventScroll:true});
     if(innerWidth<=900)$('inspect').scrollIntoView();
   }
 });
 selectTarget(new URLSearchParams(location.search).get('target'));
}
start().catch(e=>{$('source').textContent='Roadmap unavailable. Check the latest dashboard build.';console.error(e)});
