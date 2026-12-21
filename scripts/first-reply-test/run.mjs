// What someone gets back the first time they ask for a design review, in real Claude
// Code sessions: no screen, a screenshot then a fixed version, and a description only.
// Costs real usage, so it isn't in the test suite. Read replies.json, not just the counts.
import {spawn} from 'child_process';import fs from 'fs';import os from 'os';import path from 'path';
// --cases review (default) or empathy. A plugin dir of "none" runs plain Claude to compare.
const argv=process.argv.slice(2),ci=argv.indexOf('--cases'),set=ci<0?'review':argv.splice(ci,2)[1];
const T=import.meta.dirname,N=+(argv[0]||4),dirs=argv.slice(1),vers=dirs.map((_,i)=>`v${i+1}`);
if(!dirs.length){console.error('usage: node scripts/first-reply-test/run.mjs <runs> <plugin-dir> [<plugin-dir to compare>] [--cases review|empathy]');process.exit(2)}
const img=f=>({type:'image',source:{type:'base64',media_type:'image/png',data:fs.readFileSync(`${T}/${f}.png`).toString('base64')}}),t=x=>({type:'text',text:x});
const SETS={review:{nothing:[[t("Use Design with Claude to review a screen I'm working on. Ask me for what you need.")]],
 screen:[[img('a'),t("Use Design with Claude to review this signup screen.")],[img('b'),t("Here's the new version.")]],
 described:[[t("Use Design with Claude to review my screen: a checkout page on a phone. Order summary is at the bottom under a long form with 12 fields, the Pay button is grey, there's a promo code box at the top, and shipping cost only shows after you tap Pay.")]]},
empathy:{nothing:[[t("Use Design with Claude to show me what my screen assumes about its users. Ask me for what you need.")]],
 signup:[[img('a'),t("Use Design with Claude to show me what this screen assumes about its users.")],[t("Yes. Last week I watched my neighbour try it. She got to the phone number, said \"why do they need that?\" and closed the tab.")]],
 mealkit:[[img('c'),t("Use Design with Claude to show me what this screen assumes about its users.")],[t("I think people are fine with it, everyone's home these days.")]]}};
const C=SETS[set];if(!C){console.error('unknown --cases',set);process.exit(2)}
const env={...process.env,CLAUDE_CODE_DISABLE_CLAUDE_MDS:'1',CLAUDE_CODE_DISABLE_AUTO_MEMORY:'1'};
const base=fs.mkdtempSync(path.join(os.tmpdir(),'fv-'));const jobs=[];for(let n=1;n<=N;n++)for(const v of vers)for(const c in C)jobs.push({v,c,n});const res=[];
async function w(){for(let j;j=jobs.shift();){const cwd=`${base}/${j.v}-${j.c}-${j.n}`;fs.mkdirSync(cwd);
 await new Promise(d=>{const p=spawn('claude',['--setting-sources','project','-p','--input-format','stream-json','--output-format','stream-json','--verbose',...(dirs[vers.indexOf(j.v)]=='none'?[]:['--plugin-dir',path.resolve(dirs[vers.indexOf(j.v)])]),'--strict-mcp-config','--model','sonnet','--max-budget-usd','0.8','--tools','Skill','--allowedTools','Skill','--no-session-persistence'],{cwd,env,stdio:['pipe','pipe','pipe']});
 const q=[...C[j.c]],r={...j,skills:[],out:[],err:''};const send=()=>{const m=q.shift();m?p.stdin.write(JSON.stringify({type:'user',message:{role:'user',content:m}})+'\n'):p.stdin.end()};
 let b='';p.stdout.on('data',x=>{b+=x;let i;while((i=b.indexOf('\n'))>=0){let m;try{m=JSON.parse(b.slice(0,i))}catch{}b=b.slice(i+1);if(!m)continue;
  if(m.type=='assistant')for(const k of m.message.content)if(k.type=='tool_use')r.skills.push(k.input.skill);
  if(m.type=='result'){r.out.push(m.result||m.subtype);r.cost=m.total_cost_usd;send()}}});
 p.stderr.on('data',x=>r.err+=x);const k=setTimeout(()=>p.kill(),300000);p.on('close',()=>{clearTimeout(k);res.push(r);d()});send()})}}
await Promise.all([1,2,3,4,5,6].map(w));res.sort((a,b)=>(a.c+a.v+a.n).localeCompare(b.c+b.v+b.n));fs.writeFileSync(`${base}/replies.json`,JSON.stringify(res,null,1));
const s=x=>(x||'').trim();for(const r of res)r.out.forEach((o,i)=>console.log(`${r.c}#${i+1} ${r.v} ${r.n} | words ${s(o).split(/\s+/).length} | ? ${(o.match(/\?/g)||[]).length} | bullets ${(o.match(/^\s*([-*]|\d+\.)\s/gm)||[]).length} | invites-next ${/new (version|screen)|send (me )?(it|the|a|your)|share the/i.test(s(o).slice(-350))} | ${r.skills.map(x=>(x||'other-tool').replace('design-with-claude:','')).join('+')} ${r.err.slice(0,80)}`));
console.log('replies:',`${base}/replies.json`);console.log('cost',res.reduce((a,r)=>a+(r.cost||0),0).toFixed(2));
