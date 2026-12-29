'use client';
import {useState} from 'react';
import groups from '@/data/planComparison.json';
import {contact} from './Aardvark';

const plans=[
 {name:'Starter',base:4900,seats:3,jobs:100,copy:'For small teams managing customers, scheduling and invoices.'},
 {name:'Professional',base:14900,seats:12,jobs:500,copy:'For growing crews that need dispatch, estimates and reporting.'},
 {name:'Enterprise',base:29900,seats:Infinity,jobs:Infinity,copy:'For larger operations that need a tailored agreement and priority support.'}
];
const rows=groups.flatMap(g=>g.rows);
const usd=(c:number)=>'$'+(c/100).toLocaleString('en-US',{minimumFractionDigits:c%100?2:0,maximumFractionDigits:2});
const bill=(p:typeof plans[number],people:number)=>{
 const extra=Math.max(people-p.seats,0), month=p.base+1500*extra,year=Math.round(month*12*0.85);
 return {extra,month,year,saved:month*12-year};
};
const none='–';
function Cell({value,annual}:{value:string;annual:boolean}){
 if(value==='Included')return <span className="pcYes" aria-label="Included" role="img">✓</span>;
 if(value===none)return <span aria-label="Not offered" role="img">—</span>;
 return <span className={value==='Ask'?'pcAsk':value==='Setup'?'pcSetup':''}>{value==='Seat'?(annual?'$153/yr':'$15/mo'):value==='Trial'?'14 days':value}</span>;
}
export function PlanComparison(){
 const [annual,toggle]=useState(false);
 const [size,setSize]=useState('3');
 const [volume,setVolume]=useState(0);
 const [services,setServices]=useState(0);
 const [needs,select]=useState<string[]>([]);
 const [tip,explain]=useState('');
 const [only,filter]=useState(false);
 const [expanded,expand]=useState([groups[0].title]);
 const people=Number(size);
 const valid=Number.isInteger(people)&&people>=1&&people<=10003;
 const estimates=plans.map(p=>bill(p,valid?people:1));
 const chosen=rows.filter(r=>needs.includes(r.name));
 const matches=plans.map((_,i)=>i>=Math.max(volume,services)&&chosen.every(r=>r.values[i]!==none &&
   !(r.values[i]==='Ask'&&r.values.includes('Included'))));
 const best=plans.map((_,i)=>i).filter(i=>matches[i]).sort((a,b)=>estimates[a].month-estimates[b].month)[0];
 const pending=chosen.filter(r=>['Ask','Setup'].includes(r.values[best]));
 const period=annual?'annual':'monthly';
 const term=annual?'year':'month';
 const visible=only&&chosen.length>0;
 const sales=contact+'?subject='+encodeURIComponent('ServicePro '+period+' plan enquiry')+'&body='+encodeURIComponent(
   'Please confirm pricing and availability for '+(valid?people+' users':'my team')+'.'+(needs.length?'\nRequested features: '+needs.join(', '):''));
 function change(name:string){
   if(needs.includes(name)){select(needs.filter(n=>n!==name));if(needs.length===1)filter(false);}
   else select([...needs,name]);
 }
 return <section className="aeWrap aeSection pc" id="pricing" onKeyDown={e=>{if(e.key==='Escape')explain('')}}>
 <div className="aeKicker">Plans in USD</div>
 <div className="aeRow"><h2>Choose a plan for your team</h2>
 <div className="aeSwitch">{['Monthly','Annual (save 15%)'].map((v,i)=><button key={v} aria-pressed={annual===!!i} onClick={()=>toggle(!!i)}>{v}</button>)}</div></div>
 <p>New customer rates. Existing workspaces keep their current pricing. <a href="/settings/upgrade/">View your workspace rates →</a></p>
 <div className="pcGuide">
 <div className="pcInputs">
 <label>How many users?<input type="number" min="1" max="10003" value={size} aria-invalid={!valid} onChange={e=>setSize(e.target.value)}/></label>
 <label>How many active jobs?<select value={volume} onChange={e=>setVolume(Number(e.target.value))}>
 {['Up to 100','101–500','More than 500'].map((v,i)=><option key={v} value={i}>{v}</option>)}</select></label>
 <label>How many service pages?<select value={services} onChange={e=>setServices(Number(e.target.value))}>
 {['Up to 5','6–25','26–999'].map((v,i)=><option key={v} value={i}>{v}</option>)}</select></label>
 <a href="#compare">Select features ({chosen.length}) ↓</a>
 </div>
 <div className="pcMatch" aria-live="polite">{valid?<><b>{plans[best].name} · {best===2?'from ':''}{usd(annual?estimates[best].year:estimates[best].month)}/{term}</b>
 <span>Lowest listed price for your team, jobs and service pages{chosen.length?' among possible matches':''}. {pending.length?pending.length+(pending.length===1?' selection needs setup or confirmation.':' selections need setup or confirmation.') :''}</span></>:<b>Enter a whole number from 1 to 10,003. For larger teams, contact sales.</b>}</div>
 </div>
 <div className="aePlans">{plans.map(({name,seats,jobs,copy},i)=>{
   const q=estimates[i];
   return <article key={name}>
   <div className="aeRow"><h3>{name}</h3>{i===1&&<span className="pcBadge">Recommended</span>}</div>
   <div>{i===2&&<small>From </small>}<strong>{usd(annual?q.year:q.month)}</strong><small> / {term}</small></div>
   <b>{i===2?'Unlimited users and jobs':seats+' users included · '+jobs+' active jobs'}</b>
   <small>{valid&&q.extra?q.extra+' extra users · '+usd(q.extra*(annual?15300:1500))+' included in total':valid?'No extra user fees for this team':'Base price shown'}</small>
   <div className="pcSavings">{annual?'You save ':'Save '}{usd(q.saved)} a year{annual?'':' with annual billing'}{i===2?' at base rate':''}</div>
   <p>{copy}</p>
   <a className={'aeBtn '+(i===1?'':'pale')} href={i===2?sales:'/start-free/?source='+name+'&plan='+name.toLowerCase()+'&billing='+period+'&extra='+q.extra}>{i===2?'Contact sales':'Start free trial'} →</a></article>
 })}</div>
 <p>Additional users on Starter and Professional cost {annual?'$153 per year':'$15 per month'} each. Annual billing saves 15% on plans and extra users. Estimates exclude optional services and taxes. Paid access is arranged with ServicePro.</p>
 <div id="compare">
 <div className="aeRow"><h3>Which features do you need?</h3>
 <div className="aeActions"><button onClick={()=>expand(expanded.length===groups.length?[]:groups.map(g=>g.title))}>{expanded.length===groups.length?'Collapse all':'Expand all'}</button>
 <button disabled={!chosen.length} aria-pressed={visible} onClick={()=>{filter(!visible);expand(groups.map(g=>g.title))}}>Selected only ({chosen.length})</button>
 <button onClick={()=>{select([]);filter(false);setSize('3');toggle(false);setVolume(0);setServices(0);explain('');expand([groups[0].title])}}>Reset</button></div></div>
 <p><span className="pcYes">✓</span> Included · <b className="pcSetup">Setup</b> requires an enabled module, role or template · <b className="pcAsk">Ask</b> needs sales confirmation · — Not offered in this comparison. The trial previews selected Professional tools.</p>
 <div className="pcHead" aria-live="polite"><b>{valid?plans[best].name+' suggested':'Compare plans'}</b>{plans.map(({name},i)=><span key={name}>{name}<small>{!matches[i]?'Outside needs':valid?(i===2?'From ':'')+usd(annual?estimates[i].year:estimates[i].month)+'/'+(annual?'yr':'mo'):'—'}</small></span>)}</div>
 {groups.map(g=>{
 const items=g.rows.filter(r=>!visible||needs.includes(r.name));
 if(!items.length)return null;
 const open=expanded.includes(g.title);
 const count=items.filter(r=>needs.includes(r.name)).length;
 return <div key={g.title}>
 <button className="pcGroup" aria-expanded={open} onClick={()=>expand(open?expanded.filter(k=>k!==g.title):[...expanded,g.title])}>{g.title} <small>{count?count+' selected · ':''}{items.length} {open?'−':'+'}</small></button>
 {open&&<table aria-label={g.title}><thead><tr>{['Feature',...plans.map(p=>p.name)].map(n=><th key={n} scope="col"><span className="pcHidden">{n}</span></th>)}</tr></thead>
 <tbody>{items.map(({name,values,help})=><tr key={name} className={needs.includes(name)?'pcSelected':''}><th scope="row">
 <div><label><input type="checkbox" checked={needs.includes(name)} onChange={()=>change(name)}/>{name}</label>
 <button className="pcInfo" aria-label={'About '+name} aria-expanded={tip===name} onClick={()=>explain(tip===name?'':name)}>?</button></div>
 {tip===name&&<small role="status">{help}</small>}</th>
 {values.map((v,i)=><td key={i}><Cell value={v} annual={annual}/></td>)}</tr>)}</tbody></table>}
 </div>})}
 <div className="pcBottom"><div aria-live="polite"><b>{chosen.length} selected{valid?' · '+plans[best].name+' suggested':''}</b>
 {valid&&pending.length>0&&<div>Confirm with sales: {pending.map(r=>r.name).join(', ')}.</div>}</div>
 <div className="aeActions"><a href="#pricing">Review costs ↑</a><a href={sales} className="aeBtn">Ask sales about my list →</a></div></div>
 </div></section>
}
