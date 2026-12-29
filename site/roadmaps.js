import {navigation} from './navigation.js';
import {impacts,graphRows,fileCount} from './waves.js';
let wave=1,list=[],impact,overview=false,highlight=false;
const files=n=>n+(n===1?' file':' files');
const credit=u=>u.credits?.join(' · ')||'Uncredited';
import {draw,label} from './atlas.js';
import {closure,route} from './routes.js';
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const github='https://github.com/leanprover-community/physlib';
const name=u=>u.files[0].replace(/^PhyslibAlpha\//,'').replace(/\.lean$/,'')+(u.files.length>1?' +'+(u.files.length-1):'');
const number=n=>n.toLocaleString('en-GB');
let units,rev,search=[],plan,selected,target,rows;
const reach=new Map();
const pick=(i,text,extra='')=>'<button type="button" class="unit '+(i===selected?'selected':'')+'" data-unit="'+i+'">'+esc(text)+'<small>'+esc(extra)+'</small></button>';
const fields=['field','map','stream'];
const nav=navigation('roadmap',()=>{
 const params=new URLSearchParams();
 if(target)params.set('target',target);
 for(const k of fields)if($(k).value)params.set(k,$(k).value);
 if($('rank').value!=='unlocks')params.set('rank',$('rank').value);
 if(highlight)params.set('wave',wave);
 if(selected!==undefined&&selected!==list[0]?.i)params.set('file',units[selected].files[0]);
 if(overview)params.set('view','atlas');
 return {params,extra:{}};
},(params,extra)=>{
 const files=new Map(units.flatMap(u=>u.files.map(f=>[f,u.i])));
 target=params.get('target');
 for(const k of [...fields,'rank']){
   const el=$(k);el.value=params.get(k)||'';if(el.selectedIndex<0)el.selectedIndex=0;
 }
 $('query').value=target||'';$('suggestions').replaceChildren();
 selected=files.get(params.get('file'));
 refresh();
 const level=Number(params.get('wave'))||1;
 if(rows.size&&plan.rows.some(u=>u.level===level)&&params.has('wave'))choose(level,selected);
 if(params.get('view')==='atlas'){overview=true;paint()}
});
function selectTarget(value){
  target=value;
  fields.forEach(k=>$(k).value='');
  $('query').value=value||'';$('suggestions').replaceChildren();

  selected=undefined;refresh();
}
function refresh(){
  const found=target?search.find(([s])=>s===target):null;
  const roots=target?(found?[found[1]]:[]):units.filter(u=>
    (!$('field').value||u.fields.includes($('field').value))&&
    (!$('map').value||u.maps.includes($('map').value))&&
    (!$('stream').value||u.stream===Number($('stream').value))).map(u=>u.i);
  plan=route(units,roots,new Set());
  rows=new Map(plan.rows.map(u=>[u.i,u]));
  $('target').textContent=target?(found?'Target · '+target:'Target absent from this snapshot · '+target):'';
  const ready=plan.rows.filter(u=>u.ready);
  const overlap=plan.rows.filter(u=>u.prs.length);
  $('summary').innerHTML=[[plan.rows.length,'remaining units'],[ready.length,'dependency-ready'],[plan.chain.length,'waves'],[overlap.length,'with open PRs'],[plan.included.size-roots.length,'additional prerequisites']].map(([n,s])=>'<span><b>'+number(n)+'</b>'+s+'</span>').join('');
  impact=impacts(route(units,units.map(u=>u.i),new Set()).rows);
  const sizes=[];
  for(const u of plan.rows){
    u.unlocks=fileCount(impact.get(u.i));
    sizes[u.level-1]=(sizes[u.level-1]||0)+u.files.length;
  }
  const peak=Math.max(1,...sizes);
  $('strip').innerHTML=sizes.map((n,i)=>'<button data-wave="'+(i+1)+'"><strong>Wave '+(i+1)+'</strong><span>'+files(n)+'</span><i style="width:'+100*n/peak+'%"></i></button>').join('');
  const id=selected??found?.[1];
  choose(rows.get(id)?.level||1,id,false);
}
function score(u){
  const k=$('rank').value;
  if(k==='reach'){
    if(!reach.has(u.i))reach.set(u.i,closure(units,[u.i],'out').size-1);
    return reach.get(u.i);
  }
  return k==='out'?u.out.length:u[k]??-1;
}
function choose(level,id,focus=true){
 wave=level;overview=false;highlight=focus;
 list=plan.rows.filter(u=>u.level===level).sort((a,b)=>score(b)-score(a)||a.i-b.i);
 selected=list.some(u=>u.i===id)?id:list[0]?.i;
 const max=Math.max(1,...list.map(u=>u.unlocks));
 const groups=new Map();
 for(const u of list){
   const f=u.fields[0];
   if(!groups.has(f))groups.set(f,[]);
   groups.get(f).push(u);
 }
 $('strip').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',highlight&&Number(b.dataset.wave)===wave));
 const tab=$('strip').querySelector('[aria-pressed=true]');
 if(tab)$('strip').scrollLeft=tab.offsetLeft-$('strip').offsetLeft-20;
 $('order').textContent='Wave '+wave+' · '+files(fileCount(list));
 $('waves').innerHTML=list.map((u,i)=>pick(u.i,(i+1)+'. '+name(u),credit(u)+' · '+u.unlocks+' unlocked'+(u.blocked?' · blocked':'')+(u.prs.length?' · PR overlap':'')+(u.warnings.length?' · review':'')+($('rank').value==='unlocks'?'':' · '+$('rank').selectedOptions[0].text+' '+score(u)))).join('');
 $('heat-title').textContent='Wave '+wave+' · unlocks by area';
 $('tiles').innerHTML=[...groups].map(([f,g])=>'<div><b>'+esc(label(f))+' <small>'+fileCount(g)+'</small></b><div>'+g.map(u=>{
   const t=Math.log1p(u.unlocks)/Math.log1p(max);
   return '<button data-unit="'+u.i+'" style="background:hsl(215 68% '+(96-61*t)+'%);color:'+(t>.6?'white':'#102e54')+'" title="'+esc(name(u)+' · '+credit(u))+'" aria-label="'+esc(name(u)+' unlocks '+u.unlocks)+'">'+u.unlocks+'</button>';
 }).join('')+'</div></div>').join('');
 inspect();nav.record();
}
function paint(){
 $('overview').textContent=overview?'Wave graph':'Physics atlas';
 const offset=Math.max(0,Math.floor(list.findIndex(u=>u.i===selected)/6)*6);
 const batch=list.slice(offset,offset+6);
 const graph=plan.rows;
 draw(overview?plan:{rows:graph,wave:highlight?wave:null},units,highlight?selected:undefined,overview,esc,pick);
 $('all-waves').setAttribute('aria-pressed',String(!highlight&&!overview));
 const params=new URLSearchParams();
 if(target)params.set('target',target);else for(const k of fields)if($(k).value)params.set(k,$(k).value);
 $('plan-link').href='planner.html?'+params;
 $('pages').innerHTML='';
 if(!overview){
   $('atlas-title').textContent=highlight?'Wave '+wave+' · '+files(fileCount(list)):'All waves · '+files(fileCount(graph));
   $('legend').textContent='White · earlier prerequisites. Blue · chosen wave. Green · files unlocked next. Arrows show dependencies along these routes.';
   if(highlight&&list.length>6){
     $('pages').innerHTML='<button id="prev">‹ Previous</button> '+(offset+1)+'–'+(offset+batch.length)+' of '+list.length+' <button id="next">Next ›</button>';
     $('prev').disabled=!offset;$('next').disabled=offset+6>=list.length;
     $('prev').onclick=()=>choose(wave,list[offset-6].i);
     $('next').onclick=()=>choose(wave,list[offset+6].i);
   }
   if($('trace')){
     $('details-link').href='planner.html?target='+encodeURIComponent(units[selected].files[0]);
     $('trace').onclick=()=>selectTarget(units[selected].files[0]);
     const by=document.createElement('div');by.textContent='Contributors · '+credit(rows.get(selected));$('focus-card').append(by);
   }
   const scene=$('scene'),node=scene.querySelector('[data-node="'+selected+'"]');
   if(node&&highlight&&!scene.dataset.zoom){
     const a=node.getBoundingClientRect(),b=scene.getBoundingClientRect();
     scene.scrollLeft+=a.left-b.left-(scene.clientWidth-a.width)/2;
     scene.scrollTop+=a.top-b.top-(scene.clientHeight-a.height)/2;
   }
 }
}
function inspect(){
  paint();
  const u=rows.get(selected);
  document.querySelectorAll('[data-unit]').forEach(el=>el.classList.toggle('selected',Number(el.dataset.unit)===selected));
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
   if(!q){$('suggestions').replaceChildren();if(target)selectTarget(null);return}
   const matches=search.filter(x=>x[2].includes(q)).sort((a,b)=>(b[2]===q)-(a[2]===q)).slice(0,15);
   $('suggestions').innerHTML=matches.map(([s])=>'<button type="button" class="unit" data-target="'+esc(s)+'">'+esc(s)+'</button>').join('')||'No matching declaration or file';
 };
 $('scope').onsubmit=e=>{e.preventDefault();$('suggestions').querySelector('button')?.click()};
 $('scope').onreset=()=>setTimeout(()=>selectTarget(null),0);
 for(const k of fields)$(k).onchange=()=>{target=null;selected=undefined;$('query').value='';$('suggestions').replaceChildren();refresh()};
 const scene=$('scene');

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
   }else{const i=Number(item.dataset.node);if(rows.has(i))choose(rows.get(i).level,i);else selectTarget(units[i].files[0])}
 }
 scene.onclick=activate;
 $('overview').onclick=()=>{overview=!overview;paint();nav.record()};
 $('all-waves').onclick=()=>choose(wave,selected,false);
 $('strip').onclick=e=>{const b=e.target.closest('button');if(b)choose(Number(b.dataset.wave))};
 scene.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();activate(e)}};
 scene.onmouseover=e=>{
   const f=e.target.closest('[data-area]')?.dataset.area;
   for(const path of scene.querySelectorAll('[data-edge]'))path.style.opacity=!f||path.dataset.edge.split('|').includes(f)?1:.08;
 };
 scene.onmouseleave=()=>scene.querySelectorAll('[data-edge]').forEach(p=>p.style.opacity=1);
 $('rank').onchange=()=>choose(wave,selected,highlight);
 document.addEventListener('click',e=>{
   const b=e.target.closest('button');if(!b)return;
   if(b.dataset.target)selectTarget(b.dataset.target);
   if(b.dataset.unit!==undefined){
     const i=Number(b.dataset.unit);
     if(!rows.has(i)){selectTarget(units[i].files[0]);return}
     const tile=b.closest('#tiles');choose(rows.get(i).level,i);if(tile){$('atlas-title').scrollIntoView();return}
     $('atlas-title').scrollIntoView();
   }
 });
 nav.visit();
}
start().catch(e=>{$('source').textContent='Roadmap unavailable. Check the latest dashboard build.';console.error(e)});
