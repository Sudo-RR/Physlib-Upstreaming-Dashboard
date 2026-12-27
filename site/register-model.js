// Pure filtering/sorting functions shared by the UI and tests.
export function selectRows(rows,f,sort='age',direction=-1){
 const q=(f.search||'').toLowerCase().trim(),mq=(f['map-search']||'').toLowerCase().trim();
 const value=(r,k)=>k==='created'?(r.provenance?.created?Date.parse(r.provenance.created):null):k==='author'?r.provenance?.author:k==='api'?r.apiMap?.label:r[k];
 const compare=(a,b)=>{
  const x=value(a,sort),y=value(b,sort);
  if(x==null&&y!=null)return 1;if(y==null&&x!=null)return -1;
  if(x==null&&y==null)return a.id.localeCompare(b.id);
  return direction*(typeof x==='number'?x-y:String(x).localeCompare(String(y)))||a.id.localeCompare(b.id);
 };
 return rows.filter(r=>{
  const created=r.provenance?.created?new Date(r.provenance.created).toISOString().slice(0,10):null,author=r.provenance?.author??'';
  return (!q||[r.id,r.path].join(' ').toLowerCase().includes(q))&&(!mq||(r.apiMap?.label??'').toLowerCase().includes(mq))&&
   (!f.field||r.field===f.field)&&(!f.author||author===f.author)&&(!f.indicator||r.indicator===f.indicator)&&
   (!f.api||(r.apiMap?.source??'none')===f.api)&&(!f.from||created&&created>=f.from)&&(!f.to||created&&created<=f.to)&&
   (f.min==null||f.min===''||r.age!==null&&r.age>=Number(f.min))&&(f.max==null||f.max===''||r.age!==null&&r.age<=Number(f.max))&&
   (!f.provenance||(r.provenance?'known':'unknown')===f.provenance);
 }).sort(compare);
}
