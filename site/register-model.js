// Pure filtering/sorting functions shared by the UI and tests.
export function selectRows(rows,f,sort='age',direction=-1){
 const q=(f.search||'').toLowerCase().trim(),mq=(f['map-search']||'').toLowerCase().trim();
 const value=(r,k)=>r.declarations?r[k]:k==='created'?(r.provenance?.created?Date.parse(r.provenance.created):null):k==='author'?r.provenance?.author:k==='api'?r.apiMap?.label:r[k];
 const compare=(a,b)=>{
  const x=value(a,sort),y=value(b,sort);
  if(x==null&&y!=null)return 1;if(y==null&&x!=null)return -1;
  if(x==null&&y==null)return a.id.localeCompare(b.id);
  return direction*(typeof x==='number'?x-y:String(x).localeCompare(String(y)))||a.id.localeCompare(b.id);
 };
 return rows.filter(r=>{
  const created=r.created?new Date(r.created).toISOString().slice(0,10):r.provenance?.created?new Date(r.provenance.created).toISOString().slice(0,10):null,author=r.provenance?.author??'';
  return (!f.edited||r.edited&&new Date(r.edited).toISOString().slice(0,10)<=f.edited)&&['n','needs','used'].every(k=>!f[k]||r[k]>=Number(f[k]))&&(!q||[r.id,r.path,...(r.declarations||[])].join(' ').toLowerCase().includes(q))&&(!mq||(r.map??r.apiMap?.label??'').toLowerCase().includes(mq))&&
   (!f.field||r.field===f.field)&&(!f.author||author===f.author||r.authors?.includes(f.author))&&(!f.indicator||r.indicator===f.indicator)&&
   (!f.action||r.action===f.action)&&(!f.api||(r.sources?.length?r.sources.includes(f.api):(r.apiMap?.source??'none')===f.api))&&(!f.from||created&&created>=f.from)&&(!f.to||created&&created<=f.to)&&
   (f.min==null||f.min===''||r.age!==null&&r.age>=Number(f.min))&&(f.max==null||f.max===''||r.age!==null&&r.age<=Number(f.max))&&
   (!f.provenance||(r.created||r.provenance?'known':'unknown')===f.provenance);
 }).sort(compare);
}
export function recommend(r,days){
 const adoption=r.adoption?.[days];
 if(r.blocked||r.developmentIdle==null||r.age==null||!adoption?.complete)return 'Undetermined';
 if(r.developmentIdle>=days&&r.age>=days&&!adoption.added.length){
   if(r.counts[0]==null||r.counts[days]==null)return 'Undetermined';
   if(r.counts[0]>=r.counts[days]){
     if(r.used||r.peers.length)return 'Resolve blocker';
     return r.prs.length||r.map||r.warnings.length?'Review activity':'Review for deletion';
   }
 }
 if(r.prs.length||r.warnings.length)return 'Coordinate';
 return r.needs||r.peers.length?'Continue development':'Upstream';
}
