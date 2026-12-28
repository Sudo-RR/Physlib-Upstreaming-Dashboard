export function credits(source,authors){
  const header=source.match(/^\s*\/-[\s\S]*?-\//)?.[0]||'';
  const credit=header.match(/^\s*Authors?:\s*([^\n]*?(?:\s*,[ \t]*\r?\n[^\n]*)*)\s*$/im)?.[1]?.replace(/-\/$/,'').replace(/\s+/g,' ').trim();
  if(credit)return credit;
  const names=[...new Set(authors.filter(Boolean))];
  return names.length?names.join(', ')+' (Git declaration credits)':'Uncredited';
}
