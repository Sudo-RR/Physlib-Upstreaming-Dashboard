import {closure} from './routes.js';
const palette=['#3065bc','#8054bb','#168388','#bc633a','#ad4881','#5867bc','#297396','#916635'];
export const label=f=>f==='Basic.lean'?'Shared foundations':f.replace(/([a-z])([A-Z])/g,'$1 $2');
export function areas(rows){
  const groups=new Map(),byId=new Map(rows.map(u=>[u.i,u]));
  for(const u of rows)for(const f of u.fields){
    if(!groups.has(f))groups.set(f,{f,items:[],links:new Map()});
    const g=groups.get(f);
    g.items.push(u);
    for(const j of u.deps)for(const h of byId.get(j)?.fields||[]){
      if(!u.fields.includes(h))g.links.set(h,(g.links.get(h)||0)+1);
    }
  }
  return [...groups.values()].sort((a,b)=>a.f.localeCompare(b.f));
}
export function creditLines(by){
  const lines=[];
  for(const word of by.split(/\s+/)){
    if(lines.length&&lines.at(-1).length+word.length<31)lines[lines.length-1]+=' '+word;
    else lines.push(...(word.match(/.{1,30}/gu)||[]));
  }
  return lines;
}
export function layout(rows){
  // A preview can skip entire waves. Pack only occupied columns while
  // retaining the original wave numbers for headings and highlights.
  const levels=[...new Set(rows.map(u=>u.level))].sort((a,b)=>a-b);
  const column=new Map(levels.map((level,i)=>[level,i]));
  const pos=new Map(),counts=[];
  const lines=Math.max(1,...rows.map(u=>creditLines(u.credits?.join(' · ')||'Uncredited').length));
  const stride=90+16*(lines-1);
  for(const u of rows){
    const k=column.get(u.level);
    counts[k]=(counts[k]||0)+1;
    pos.set(u.i,{x:22+340*k,y:52+stride*(counts[k]-1)});
  }
  return {pos,counts,levels,nodeHeight:stride-16,width:Math.max(330,counts.length*340+20),height:Math.max(240,Math.max(0,...counts)*stride+65)};
}
export function draw(plan,units,selected,overview,esc,pick){
 const el=id=>document.getElementById(id);
 const {rows}=plan;
 const groups=areas(rows);
 
 const title=u=>u.files[0].replace(/^PhyslibAlpha\//,'').replace(/\.lean$/,'');
 const short=u=>title(u).split('/').slice(-2).join('/');
 const panel=el('scene');
 const key=overview?'atlas':JSON.stringify([plan.wave,...rows.map(u=>u.i)]);
 const changed=panel.dataset.key!==key;
 if(panel.dataset.key!==key){
   panel.dataset.key=key;panel.scrollTo(0,0);panel.dataset.scale='1';delete panel.dataset.zoom;
 }
 let w=1060,h=620,body='';
 const green='#109768';
 const edges=groups.flatMap(g=>[...g.links].map(([f,n])=>({from:f,to:g.f,n}))).sort((a,b)=>b.n-a.n);
 el('atlas-title').textContent=overview?'Physics fields':'Dependency waves';
 el('legend').textContent=overview?'Each dot is a unit. Green dots are ready. Curves connect fields that share dependencies. Select a field to explore.':'Arrows lead from prerequisites to dependants. Select a unit to trace its prerequisites. Scroll to explore.';

 if(overview){
   const compact=panel.clientWidth<760;
   if(compact)w=360;
   const split=compact?groups.length:Math.ceil(groups.length/2);
   h=Math.max(320,split*68+24);
   const coords=new Map();
   groups.forEach(({f},i)=>{
     const left=i<split;
     coords.set(f,{x:compact?237:left?303:w-303,y:12+(i%split+.5)*(h-24)/(left?split:groups.length-split),left});
   });
   for(const {from,to,n} of edges){
     const a=coords.get(from),b=coords.get(to);
     const bend=a.left===b.left?(a.left?1:-1)*(compact?40+Math.abs(a.y-b.y)*.09:65+Math.abs(a.y-b.y)*.34):0;
     body+='<path data-edge="'+esc(from+'|'+to)+'" d="M'+a.x+' '+a.y+' C'+(bend?a.x+bend:w/2)+' '+a.y+' '+(bend?b.x+bend:w/2)+' '+b.y+' '+b.x+' '+b.y+'" fill="none" stroke="#7298c8" stroke-opacity=".36" stroke-width="'+(1+Math.log2(n)*.85)+'"><title>'+esc(label(to)+' uses '+label(from)+' · '+n+' links')+'</title></path>';
   }
   groups.forEach(({f,items},i)=>{
     const {x,y,left}=coords.get(f),c=palette[i%palette.length],tx=left?x-48:x+48;
     const ready=items.filter(u=>u.ready).length;
     const r=Math.min(28,6+Math.sqrt(items.length)*1.6);
     body+='<g tabindex="0" role="button" data-area="'+esc(f)+'" aria-label="'+esc(label(f))+'"><rect x="'+(left?6:w-348)+'" y="'+(y-32)+'" width="342" height="64" rx="9" fill="transparent"/><g text-anchor="'+(left?'end':'start')+'"><text x="'+tx+'" y="'+(y-3)+'" font-size="16" font-weight="600">'+esc(label(f))+'</text><text x="'+tx+'" y="'+(y+16)+'" font-size="13" fill="#516680">'+items.length+(items.length===1?' unit · ':' units · ')+ready+' ready</text></g><circle cx="'+x+'" cy="'+y+'" r="'+(r+4)+'" fill="#fff" stroke="'+c+'" stroke-opacity=".32"/>';
     const dots=items.length>250&&plan.lemma?Array.from({length:250},(_,j)=>({ready:j<Math.round(250*ready/items.length)})):items;
     dots.forEach((u,j)=>{
       const d=r*Math.sqrt(j/dots.length),a=2.4*j;
       body+='<circle cx="'+(x+d*Math.cos(a)).toFixed(1)+'" cy="'+(y+d*Math.sin(a)).toFixed(1)+'" r="'+Math.min(4,r/Math.sqrt(dots.length)*.78)+'" fill="'+(u.ready?green:c)+'"/>';
     });
     body+='</g>';
   });
 }else{
   const grid=layout(rows);w=grid.width;h=grid.height;
   const active=grid.pos.has(selected)?closure(units,[selected]):new Set();
   for(const u of rows)if(u.pending.includes(selected))active.add(u.i);
   body='<defs><marker id="tip" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto"><path d="M0 0L6 3L0 6Z" fill="#5378aa"/></marker></defs>';
   grid.counts.forEach((n,k)=>body+='<text x="'+(22+340*k)+'" y="29" font-size="13" font-weight="600">Wave '+grid.levels[k]+' · '+n+'</text>');
   for(const u of rows){
     const {x,y}=grid.pos.get(u.i);
     for(const j of u.pending){
       const p=grid.pos.get(j);if(!p)continue;const start=p.x+244,mid=(start+x)/2;
       body+='<path d="M'+start+' '+(p.y+grid.nodeHeight/2)+' C'+mid+' '+(p.y+grid.nodeHeight/2)+' '+mid+' '+(y+grid.nodeHeight/2)+' '+(x-3)+' '+(y+grid.nodeHeight/2)+'" stroke="#5378aa" stroke-width="1.6" fill="none" marker-end="url(#tip)" opacity="'+(plan.wave===null||active.has(u.i)||u.level===plan.wave?1:.27)+'"/>';
     }
   }
   for(const u of rows){
     const {x,y}=grid.pos.get(u.i),by=u.credits?.join(' · ')||'Uncredited',s=short(u),focus=u.i===selected;
     body+='<g role="button" tabindex="0" data-node="'+u.i+'" transform="translate('+x+' '+y+')" opacity="'+(plan.wave===null||active.has(u.i)||u.level===plan.wave?1:.42)+'"><title>'+esc(title(u)+' · '+by)+'</title><rect width="244" height="'+grid.nodeHeight+'"  rx="9" fill="'+(focus?'#173f76':u.level===plan.wave?'#e2edff':plan.wave!==null&&u.level>plan.wave?'#dbf8ee':'#fff')+'" stroke="'+(plan.wave!==null&&u.level>plan.wave?green:'#7d9dcc')+'"/><g fill="'+(focus?'white':'#16355b')+'"><text x="10" y="22" font-size="12" font-weight="600">'+esc(s.length>24?'…'+s.slice(-23):s)+'</text><text x="10" y="42" font-size="11">'+esc(label(u.fields[0]))+' · '+(u.blocked?'blocked':plan.wave===null?u.unlocks+' new':u.level>plan.wave?'later':u.level===plan.wave?u.unlocks+' new':'prior')+'</text>'+creditLines(by).map((line,k)=>'<text x="10" y="'+(61+k*16)+'" font-size="12" font-weight="500">'+esc(line)+'</text>').join('')+'</g></g>';
   }
 }
 if(!panel.dataset.zoom)panel.dataset.scale=overview?Math.min(1,panel.clientWidth/w):Math.min(1,panel.clientWidth/w,(parseFloat(getComputedStyle(panel).maxHeight)||640)/h);
 if(plan.lemma&&!overview&&!panel.dataset.zoom)panel.dataset.scale=Math.max(.95,Number(panel.dataset.scale));
 const scale=Number(panel.dataset.scale||1);
 panel.innerHTML=rows.length?'<svg viewBox="0 0 '+w+' '+h+'" width="'+w*scale+'" height="'+h*scale+'" fill="#16355b" aria-label="Upstream roadmap">'+body+'</svg>':'No remaining units in this selection.';
 if(plan.lemma&&!overview&&plan.wave&&changed)panel.scrollLeft=panel.scrollWidth;
 const chosen=rows.find(u=>u.i===selected);
 el('focus-card').innerHTML=!overview&&chosen?'<b>'+esc(title(chosen))+'</b> · '+chosen.pending.length+' prerequisites · '+chosen.unlocks+' file'+(chosen.unlocks===1?'':'s')+' unlocked <button id="trace">Focus graph</button> <a class="button" id="details-link">Plan this for Upstreaming →</a>':'';
 }
