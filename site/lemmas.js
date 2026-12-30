const $=id=>document.getElementById(id);
const fmt=n=>n.toLocaleString('en-GB');
const params=new URLSearchParams(location.search);
const size=25;
let page=Math.max(0,Number.parseInt(params.get('page'),10)-1||0);
const filters=['q','area','status'];
function element(tag,text){
 const node=document.createElement(tag);
 if(text!=null)node.textContent=text;
 return node;
}
function result(row,revision){
 const item=element('article'),title=element('div'),refs=element('div'),state=element('div');
 const link=element('a',row.id);
 link.href='./?result='+encodeURIComponent(row.id);
 const source=element('a','Source ↗');
 source.href='https://github.com/leanprover-community/physlib/blob/'+revision+'/'+row.path.split('/').map(encodeURIComponent).join('/')+'#L'+row.line;
 const roadmap=element('a','Roadmap →');
 roadmap.href='lemma-roadmaps.html?target='+encodeURIComponent(row.id);
 title.append(link,element('small',row.path+' · L'+row.line),source,' · ',roadmap);
 for(const [key,label] of [['core','Physlib in statement'],['statement','Alpha in statement'],['proof','Alpha in proof']]){
   const ids=row[key];
   if(!ids.length)continue;
   const details=element('details');
   details.append(element('summary',label+' ('+ids.length+')'),...ids.map(id=>element('div',id)));
   refs.append(details);
 }
 if(!refs.children.length)refs.textContent='No direct Physlib or Alpha references in statement';
 const badge=element('strong',({candidate:'Core candidate',statement:'Statement needs Alpha',proof:'Proof needs Alpha',other:'No core reference',unknown:'Check proof'})[row.status]);
 badge.className=row.status;
 state.append(badge,element('small',fmt(row.uses)+' dependent constants'));
 item.append(title,refs,state);
 return item;
}
async function load(){
 const response=await fetch('data/lemmas.json',{cache:'no-cache'});
 if(!response.ok)throw Error('Missing index');
 const {revision,rows}=await response.json();
 if(!/^[a-f0-9]{40}$/.test(revision)||!rows?.length)throw Error('Invalid index');
 $('source').textContent=fmt(rows.length)+' lemmas and theorems · Physlib '+revision.slice(0,12)+' · Most dependants first';
 for(const field of [...new Set(rows.map(r=>r.field))].sort())$('area').add(new Option(field.replace(/([a-z])([A-Z])/g,'$1 $2'),field));
 for(const key of filters)if(params.has(key))$(key).value=params.get(key);
 if(!$('status').value)$('status').value='candidate';
 for(const [key,title,note] of [['candidate','Core candidates','No Alpha dependencies'],['proof','Proof needs Alpha','Statement clear of Alpha'],['statement','Statement needs Alpha','Alpha in the type'],['all','All lemmas','Includes other and incomplete proofs']]){
   const btn=element('button');
   btn.className='metric metric-button';
   btn.dataset.key=key;
   btn.append(element('span',title),element('strong',fmt(key==='all'?rows.length:rows.filter(r=>r.status===key).length)),element('small',note));
   btn.onclick=()=>{$('status').value=key;render(0)};
   $('metrics').append(btn);
 }
 function render(p){
   const q=$('q').value.trim().toLowerCase(),field=$('area').value,status=$('status').value;
   for(const btn of $('metrics').children)btn.setAttribute('aria-pressed',String(btn.dataset.key===status));
   const matches=rows.filter(r=>(status==='all'||r.status===status)&&(!field||field===r.field)&&
     (!q||[r.id,r.path,...r.core,...r.statement,...r.proof].join(' ').toLowerCase().includes(q)));
   page=Math.max(0,Math.min(p,Math.ceil(matches.length/size)-1));
   const start=page*size,visible=matches.slice(start,start+size);
   $('results').replaceChildren(...visible.map(r=>result(r,revision)));
   $('count').textContent=matches.length?(start+1)+'–'+(start+visible.length)+' of '+fmt(matches.length):'No matching lemmas';
   $('prev').disabled=!page;
   $('next').disabled=start+size>=matches.length;
   const url=new URL(location.href);
   for(const key of filters)$(key).value?url.searchParams.set(key,$(key).value):url.searchParams.delete(key);
   page?url.searchParams.set('page',page+1):url.searchParams.delete('page');
   history.replaceState(null,'',url);
 }
 for(const key of filters)$(key).oninput=()=>render(0);
 $('reset').onclick=()=>{$('q').value='';$('area').value='';$('status').value='candidate';render(0)};
 $('prev').onclick=()=>render(page-1);
 $('next').onclick=()=>render(page+1);
 render(page);
}
load().catch(error=>{$('source').textContent='Lemma index unavailable. No readiness claims are shown.';console.error(error)});
