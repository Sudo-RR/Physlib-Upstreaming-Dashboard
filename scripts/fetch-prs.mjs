import fs from 'node:fs';
const out=process.argv[2]||'prs.json';
const repo='leanprover-community/physlib';
const token=process.env.GITHUB_TOKEN||process.env.GH_TOKEN;
const headers={'Accept':'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'};
if(token)headers.Authorization=`Bearer ${token}`;
async function gh(url){const r=await fetch(url,{headers});if(!r.ok)throw Error(`${url}: HTTP ${r.status}`);return {items:await r.json(),link:r.headers.get('link')||''}}
async function fetchAll(url){let items=[],next=url;while(next){const page=await gh(next);items.push(...page.items);const m=page.link.match(/<([^>]+)>;\s*rel="next"/);next=m?m[1]:null}return items}
const prs=await fetchAll(`https://api.github.com/repos/${repo}/pulls?state=open&per_page=100`);
const result=[];
for(const pr of prs){const files=await fetchAll(`https://api.github.com/repos/${repo}/pulls/${pr.number}/files?per_page=100`);result.push({number:pr.number,title:pr.title,html_url:pr.html_url,draft:pr.draft,labels:pr.labels.map(x=>x.name),files:files.map(x=>x.filename)});}
fs.writeFileSync(out,JSON.stringify(result,null,2));
console.log(`Retrieved ${result.length} open PRs and their changed filenames`);
