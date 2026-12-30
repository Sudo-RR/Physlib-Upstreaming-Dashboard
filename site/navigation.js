// Keep the URL shareable. Scroll positions and simulations belong to this tab.
export function navigation(key,read,restore){
 const ids=['board','task','scene','strip','waves','inspect','inspector','.table-scroll'];
 const element=id=>id.startsWith('.')?document.querySelector(id):document.getElementById(id);
 let restoring=false,started=false;
 history.scrollRestoration='manual';
 function save(){
   if(!started||restoring)return;
   const scroll={window:[scrollX,scrollY]};
   for(const id of ids){
     const el=element(id);if(el)scroll[id]=[el.scrollLeft,el.scrollTop];
   }
   history.replaceState({...history.state,scroll},'');
 }
 const button=document.getElementById('return');
 const base=new URL('.',location.href);
 const previous=document.referrer?new URL(document.referrer):null;
 if(!history.state&&previous&&previous.origin===base.origin&&
    [base.pathname,base.pathname+'index.html',base.pathname+'lemmas.html',base.pathname+'lemma-roadmaps.html',base.pathname+'lemma-planner.html',base.pathname+'planner.html',base.pathname+'roadmaps.html'].includes(previous.pathname)){
   history.replaceState({depth:1},'');
 }
 function update(){
   button.hidden=!history.state?.depth;
   button.textContent=history.state?.depth?'← Back':'';
 }
 function record(replace=false){
   if(restoring||!started)return;
   const {params,extra}=read();
   const url=location.pathname+(params.size?'?'+params:'');
   const same=history.state?.key===key&&location.pathname+location.search===url&&JSON.stringify(extra)===JSON.stringify(history.state.extra);
   if(same)return;
   const depth=history.state?.depth||0;
   if(replace)history.replaceState({key,extra,depth},'',url);
   else history.pushState({key,extra,depth:depth+1},'',url);
   update();
 }
 function visit(){
   const state=history.state||{};
   restoring=true;
   restore(new URLSearchParams(location.search),state.extra||{});
   restoring=false;
   started=true;
   record(true);
   update();
   if(state.scroll){
     for(const [id,xy] of Object.entries(state.scroll)){
       const el=id==='window'?window:element(id);el?.scrollTo({left:xy[0],top:xy[1],behavior:'instant'});
     }
   }
 }
 button.onclick=()=>history.back();
 for(const event of ['click','keydown','change','beforeinput'])document.addEventListener(event,save,true);
 window.addEventListener('pagehide',save);
 window.addEventListener('popstate',()=>{if(started)visit()});
 return {visit,record};
}
