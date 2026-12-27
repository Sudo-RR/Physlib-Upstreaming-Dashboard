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
export function layout(rows){
  const pos=new Map(),counts=[];
  for(const u of rows){
    const k=u.level-1;
    counts[k]=(counts[k]||0)+1;
    pos.set(u.i,{x:22+242*k,y:52+72*(counts[k]-1)});
  }
  return {pos,counts,width:Math.max(330,counts.length*242+20),height:Math.max(240,Math.max(0,...counts)*72+65)};
}
export function draw(plan,units,selected,overview,esc,pick){
 const el=id=>document.getElementById(id);
 const {rows}=plan;
 const groups=areas(rows);
 const top=rows.filter(u=>u.ready).sort((a,b)=>b.unlocks-a.unlocks||b.depth-a.depth);
 const title=u=>u.files[0].replace(/^PhyslibAlpha\//,'').replace(/\.lean$/,'');
 const short=u=>title(u).split('/').slice(-2).join('/');
 const panel=el('scene');
 const key=overview?'atlas':JSON.stringify(rows.map(u=>u.i));
 if(panel.dataset.key!==key){
   panel.dataset.key=key;panel.scrollTo(0,0);panel.dataset.scale='1';delete panel.dataset.zoom;
 }
 let w=1060,h=620,body='';
 const green='#109768';
 const edges=groups.flatMap(g=>[...g.links].map(([f,n])=>({from:f,to:g.f,n}))).sort((a,b)=>b.n-a.n);
 el('atlas-title').textContent=overview?'Physics fields':el('field').value?label(el('field').value):'Dependency waves';
 el('legend').textContent=overview?'Each dot is a unit. Green dots are ready. Curves connect fields that share dependencies. Select a field to explore.':'Arrows lead from prerequisites to dependants. Select a unit to trace its prerequisites. Scroll to explore.';
 el('back').hidden=overview;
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
     items.forEach((u,j)=>{
       const d=r*Math.sqrt(j/items.length),a=2.4*j;
       body+='<circle cx="'+(x+d*Math.cos(a)).toFixed(1)+'" cy="'+(y+d*Math.sin(a)).toFixed(1)+'" r="'+Math.min(4,r/Math.sqrt(items.length)*.78)+'" fill="'+(u.ready?green:c)+'"/>';
     });
     body+='</g>';
   });
 }else{
   const grid=layout(rows);w=grid.width;h=grid.height;
   const active=grid.pos.has(selected)?closure(units,[selected]):new Set();
   body='<defs><marker id="tip" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto"><path d="M0 0L6 3L0 6Z" fill="#5378aa"/></marker></defs>';
   grid.counts.forEach((n,k)=>body+='<text x="'+(22+242*k)+'" y="29" font-size="13" font-weight="600">Wave '+(k+1)+' · '+n+'</text>');
   for(const u of rows){
     const {x,y}=grid.pos.get(u.i);
     for(const j of u.pending){
       const p=grid.pos.get(j),start=p.x+196,mid=(start+x)/2;
       body+='<path d="M'+start+' '+(p.y+28)+' C'+mid+' '+(p.y+28)+' '+mid+' '+(y+28)+' '+(x-3)+' '+(y+28)+'" stroke="#5378aa" stroke-width="1.6" fill="none" marker-end="url(#tip)" opacity="'+(active.has(u.i)?1:.27)+'"/>';
     }
   }
   for(const u of rows){
     const {x,y}=grid.pos.get(u.i),s=short(u),focus=u.i===selected;
     body+='<g role="button" tabindex="0" data-node="'+u.i+'" transform="translate('+x+' '+y+')" opacity="'+(active.has(u.i)||active.size<=1?1:.62)+'"><title>'+esc(title(u))+'</title><rect width="196" height="56" rx="9" fill="'+(focus?'#173f76':u.ready?'#ebfbf4':'#fff')+'" stroke="'+(u.ready?green:'#7d9dcc')+'"/><g fill="'+(focus?'white':'#16355b')+'"><text x="10" y="22" font-size="12" font-weight="600">'+esc(s.length>24?'…'+s.slice(-23):s)+'</text><text x="10" y="42" font-size="11">'+esc(label(u.fields[0]))+' · '+(u.blocked?'blocked':u.ready?'ready':u.pending.length+' deps')+'</text></g></g>';
   }
 }
 if(overview&&!panel.dataset.zoom)panel.dataset.scale=Math.min(1,panel.clientWidth/w);
 const scale=Number(panel.dataset.scale||1);
 panel.innerHTML=rows.length?'<svg viewBox="0 0 '+w+' '+h+'" width="'+w*scale+'" height="'+h*scale+'" fill="#16355b" aria-label="Upstream roadmap">'+body+'</svg>':'No remaining units in this selection.';
 const chosen=rows.find(u=>u.i===selected);
 el('focus-card').innerHTML=!overview&&chosen?'<b>'+esc(title(chosen))+'</b> · '+chosen.pending.length+' prerequisites · '+chosen.unlocks+' immediate unlocks <a href="#inspect">Inspect ↓</a> <button id="trace">Plan this file</button>':'';
 const critical=rows.filter(u=>u.out.length).sort((a,b)=>b.out.length-a.out.length);
 el('insights').innerHTML='<div><h3>Start here</h3>'+top.slice(0,3).map(u=>pick(u.i,short(u),u.unlocks+' immediate unlocks'+(u.prs.length?' · check PR':''))).join('')+'</div><div><h3>Shared prerequisites</h3>'+critical.slice(0,3).map(u=>pick(u.i,short(u),u.out.length+' direct dependants overall')).join('')+'</div><div><h3>Cross-field links</h3>'+edges.slice(0,3).map(e=>'<p>'+esc(label(e.to)+' uses '+label(e.from))+' <b>× '+e.n+'</b></p>').join('')+'</div>';
 el('distribution').innerHTML=groups.map(({f,items})=>{
    const n=items.length,review=items.filter(u=>u.prs.length||u.blocked||u.warnings.length).length;
    const ready=items.filter(u=>u.ready&&!u.prs.length&&!u.warnings.length).length;
    return '<button data-area="'+esc(f)+'">'+esc(label(f))+' · '+n+'<span><i style="width:'+100*ready/n+'%"></i><i style="width:'+100*review/n+'%"></i></span><small>'+ready+' clear · '+(n-review-ready)+' waiting · '+review+' review</small></button>';
 }).join('');
}
