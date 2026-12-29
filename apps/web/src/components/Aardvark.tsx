'use client';
import {useState,useEffect} from 'react';
import {readSession} from '@/auth/session';
import defaults from '@/data/blueprints.json';
export type Item=typeof defaults[number] & {rank?:number;createdAt?:string;id?:string};
export const catalog:Item[]=defaults;
export const keyOf=(item:Item)=>item.code.replace(/^pack-/,'');
export const title=(item:Item)=>item.name.replace(/ (Operations |Service )?Pack$| Marketplace$/,'');
export const isPack=(item:Item)=>item.itemType==='service_pack';
export const trial=(item:Item)=>'/start-free/?source=marketplace&industry='+encodeURIComponent(keyOf(item));
export function Logo(){
 return <a className="aeLogo" href="/" aria-label="Aardvark Enterprises home">
  <svg width="37" height="36" viewBox="0 0 40 38" fill="currentColor" aria-hidden="true"><path d="M0 34 16 3h8L8 34Z"/><path d="m21 15 5-9 14 28H30l-3-6H15l4-8h5Z"/></svg>
  <span>Aardvark<small>Enterprises</small></span></a>
}
export function Header(){
 const [open,set]=useState(false),[signed,sign]=useState(false);
 useEffect(()=>{sign(!!readSession())},[]);
 return <><a className="skip-link" href="#main-content">Skip to main content</a>
 <header className="aeHeader" onKeyDown={e=>{if(e.key==='Escape')set(false)}}>
  <div className="aeWrap ae-flex ae-items-center ae-justify-between">
   <Logo/><nav id="ae-nav" className={open?'expanded':''} onClick={()=>set(false)}>
   <a href="/#builder">Builder</a><a href="/marketplace/">Marketplace</a><a href="/#platform">Platform</a>
   <a href="/#pricing">Pricing</a><a href="/#resources">Resources</a></nav>
   <div className="ae-flex ae-items-center ae-gap-5"><a href={signed?'/dashboard/':'/login/'}>{signed?'Workspace':'Sign in'}</a>
   <a className="aeBtn" href={signed?'/storefront-builder/':'/start-free/'}>{signed?'Open builder':'Start free'} <span>↗</span></a>
   <button type="button" className="aeMenu" aria-expanded={open} aria-controls="ae-nav" aria-label="Toggle navigation" onClick={()=>set(!open)}>{open?'×':'☰'}</button></div>
  </div>
 </header></>
}
export const contact='mailto:support@aardvark-enterprises.net';
export function Footer(){return <footer id="resources" className="aeWrap aeFooter">
 <div><Logo/><p>ServicePro by Aardvark Enterprises</p><small>© 2026 Aardvark Enterprises</small></div>
 <div><b>Product</b><a href="/#builder">CRM builder</a><a href="/marketplace/">Marketplace</a><a href="/#pricing">Compare plans</a></div>
 <div><b>Resources</b><a href="/#faq">Common questions</a><a href="/docs/">Workspace docs ↗</a><a href={contact}>Contact support</a></div>
 <div><b>Trust & legal</b><a href="/#platform">Security & access</a><a href={contact+'?subject=Privacy%20request'}>Request privacy policy</a><a href={contact+'?subject=Service%20terms'}>Request service terms</a></div>
 </footer>}
export function Art({item,priority=false}:{item:Item;priority?:boolean}){
 const key=keyOf(item);
 const image=key==='construction'?'construction':item.industries[0]?.replaceAll('_','-');
 const [failed,fail]=useState(false);
 return <div className={'aeArt '+(!isPack(item)?'addon':'')}>
 {isPack(item)&&!failed?<img style={{maxWidth:"100%"}} width="1200" height="600" loading={priority?'eager':'lazy'} decoding="async" alt="" src={'/blueprints/'+image+'.webp'} onError={()=>fail(true)}/>:<strong>{title(item)}</strong>}
 <small>{isPack(item)?'Industry CRM':item.itemType}</small></div>
}
const jobs:Record<string,string[]>={hvac:['AC tune-up','Airflow check','Heat pump service'],construction:['Kitchen remodel','Deck framing','Roof estimate'],plumbing:['Leak detection','Water heater','Drain cleaning'],electrical:['Panel upgrade','Lighting install','Outlet repair'],landscape:['Spring cleanup','Garden design','Lawn service']};
const people=['Avery Cole','Sam Rivera','Jordan Lee'];
const tabs=['Pipeline','Dispatch','Client portal','AI assistant'];
export function Demo({item,initial=0}:{item:Item;initial?:number}){
 const [tab,change]=useState(initial),[job,pick]=useState(0),[draft,generate]=useState(false);
 const tasks=jobs[keyOf(item)] || item.features;
 const task=tasks[job%tasks.length] || item.name;
 const next=()=>{pick((job+1)%3);generate(false)};
 return <div className="aeDemo">
  <div className="aeDemoTop"><b><i/> ServicePro</b><span>{title(item)} • Demo</span><span className="aeAvatar">JR</span></div>
  <div className="aeTabs" aria-label="Preview view">{tabs.map((t,i)=><button type="button" aria-pressed={i===tab} onClick={()=>change(i)} key={t}>{t}</button>)}</div>
  <div className="aeScreen">
    <div className="aeRow"><strong>{['Sales pipeline','Crew schedule','Your appointment','Follow-up assistant'][tab]}</strong><button type="button" onClick={next}>Next job →</button></div>
    {tab===0?<><div className="aeStats">{['Open leads','Pipeline value','Win rate'].map((t,i)=><div key={t}><small>{t}</small><b>{['24','$38,450','68%'][i]}</b>
      <svg viewBox="0 0 92 32" aria-hidden="true"><path d={['M1 28L18 18 31 21 46 9 61 14 77 6 91 4','M1 26L16 25 29 12 43 21 60 16 74 18 91 3','M1 26L17 19 33 21 47 12 60 16 74 7 91 2'][i]} stroke={['#5c50dd','#148361','#b45a16'][i]} fill="none" strokeWidth="3"/></svg></div>)}</div>
      <div className="aeDeals">{['New lead','Estimate sent','Scheduled'].map((t,i)=><button type="button" key={t} aria-pressed={i===job} onClick={()=>{pick(i);generate(false)}}><small>{t}</small><strong>{tasks[i%tasks.length]}</strong><span>{people[i]}</span><b>{['$680','$2,400','$980'][i]}</b></button>)}</div></>
    :tab===1?<div className="aeSchedule">{people.map((p,i)=><button key={p} aria-pressed={job===i} onClick={()=>{pick(i);generate(false)}}><b>{['9 AM','11 AM','2 PM'][i]}</b><span>{tasks[i%tasks.length]}</span><small>Crew {i+1} · {p}</small></button>)}</div>
    :<div className="aeMessage"><small>{people[job]} · {task}</small><strong>{['9 AM','11 AM','2 PM'][job]} · Thursday</strong>
    {tab===2?<p>Your visit is scheduled. Crew {job+1} will contact you before arrival.</p>:draft?<p>Hi {people[job].split(' ')[0]}, we’re confirming your Thursday appointment for {task.toLowerCase()}. Is there anything we should know before we arrive?</p>:<button type="button" className="aeBtn" onClick={()=>generate(true)}>Show sample reminder</button>}</div>}
  </div>
  <div className="aeDemoFoot"><span>Sample data</span><span>{people[job]} · {task}</span></div>
 </div>
}
