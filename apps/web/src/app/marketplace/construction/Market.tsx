'use client';
import {StoreReviewLinks} from '@/components/ReviewCenter';
import { apiUrl } from '@/auth/session';
import { useEffect, useState } from 'react';
import { base, catalog, type Site, type Offering, stages } from './catalog';
import {PublicTools} from '@/components/PlanWidgets';
import Quote from './Quote';
import Greenwood from './Greenwood';
import './market.css';

const drawings = [
 'M40 192V60H280V192ZM120 60V192M200 60V192M40 126H280M105 90v12M135 90v12M215 90v12M52 48H268',
 'M45 52H203V112H45ZM203 82H231V132H125V157M115 157H135V209H115ZM67 112V137M85 112V124M45 66H203',
 'M40 196V44H280V196ZM146 44V99M146 136V196M146 99A37 37 0 0 1 183 136H146M40 73H115V44M173 164H280M215 44V103H280M62 119H121V158H62Z',
 'M25 161L156 57L294 161L156 217ZM58 135L193 202M91 109L228 188M124 83L260 175M72 181L204 93M120 201L249 127',
 'M20 127L160 31L300 127H271V202H49V127ZM49 127H271M49 149H271M49 170H271M49 185H271M99 113L160 70L221 113Z',
 'M52 37V205H268V37ZM67 37V205M253 37V205M67 66Q160 8 253 66Q160 124 67 66M67 121Q160 63 253 121Q160 179 67 121M67 176Q160 118 253 176Q160 234 67 176',
 'M30 98L168 42L266 98H30ZM214 98V121H270V98M229 121V150L196 172V212H213V181L246 158V121M42 98V212M58 112V212M82 50L72 70M108 18L98 38M252 41L242 61',
 'M22 204H298M42 204V102L119 39L196 102V204M22 114L119 31L217 114M157 65H248L298 115H217M278 115V204M71 204V130H115V204M136 130H173V173H136ZM218 142H257V181H218ZM104 89H134V111H104Z'
];
function Drawing({index}:{index:number}){
 return <svg className="lgDrawing" viewBox="0 0 320 240" aria-hidden="true">
  <g stroke="currentColor" fill="none" strokeWidth="2.5" strokeLinejoin="round">
   <path d={drawings[index]}/><path opacity=".5" strokeWidth="1" strokeDasharray="4 4" d="M10 204H310M42 18V225M278 18V225"/>
   <path stroke="#ffb56e" d="M42 220H278M37 225L47 215M273 225L283 215"/>
  </g>
 </svg>;
}
export default function Market({section}:{section:string}){
 const [search,setSearch]=useState('');
 const [site,setSite]=useState<Site>();
 const [error,setError]=useState(false);
 const [query,setQuery]=useState<URLSearchParams>();
 useEffect(()=>{
   const params=new URLSearchParams(location.search);
   setQuery(params);
   if(!params.has('business')) return;
   const slug=params.get('business') || '';
   if(!/^[a-z0-9_-]{1,100}$/i.test(slug)){setError(true);return;}
   const controller=new AbortController();
   fetch(apiUrl('/api/public/construction/'+slug),{signal:controller.signal,credentials:'omit',cache:'no-store'})
    .then(async r=>{if(!r.ok) throw Error();return (await r.json()).data;})
    .then(data=>{if(!controller.signal.aborted) setSite(data);})
    .catch(()=>{if(!controller.signal.aborted) setError(true);});
   return ()=>controller.abort();
 },[]);
 useEffect(()=>{
   if(!site || site.design==='greenwood')return;
   const title=document.querySelector<HTMLMetaElement>('meta[property="og:title"]')?.content;
   if(title)document.title=title;
 },[site]);
 const business=query?.get('business');
 if(error) return <main className="lgMarket"><section><h1>Website unavailable</h1><p>Please check the company link or try again later.</p></section></main>;
 if(!query || (query.has('business') && !site)) return <main className="lgMarket" role="status">Loading company website…</main>;
 const live=Boolean(site);
 const suffix=business?'?business='+encodeURIComponent(business):'';
 const home=business?'/'+suffix:base;
 const quote=base+'quote/'+suffix;
 const company=site?.companyName || 'Construction Marketplace';
 const options:Offering[]=site?.services || catalog.map((s,i)=>({id:s.slug,name:s.name,trade:i+1,description:s.summary}));
 const trades=options.map(service=>{
   const i=service.trade ? service.trade-1 : catalog.findIndex(s=>s.name===service.name);
   const template=catalog[i];
   const benefits=service.benefits?.split('\n').map(line=>line.trim()).filter(Boolean);
   return {...service,imageUrl:service.imageUrl?.startsWith('/api/public/construction/') ? apiUrl(service.imageUrl) : service.imageUrl,...(template || {slug:'construction',group:'Project',guide:'Share the location, dimensions and preferred timeline.',scope:['Project scope','Timing','Materials']}),headline:service.pageHeadline || 'What to include in your request',
     details:service.pageBody || template?.guide || 'Share the location, dimensions and preferred timeline.',
     points:benefits?.length ? benefits : template?.scope || [],
     index:i<0?7:i,id:service.id,name:service.name,summary:service.description || template?.summary || 'Contact us to discuss this project.'};
 });
 const current=trades.find(s=>(s.slug===section || (!section && query?.has('item'))) && (!query?.has('item') || query.get('item')===s.id));
 const itemLink=(id:string)=>suffix+(suffix?'&':'?')+'item='+encodeURIComponent(id);
 if(!current && ((!section && query?.has('item')) || !['','gallery','process','quote'].includes(section) && !(business==='lgc' && site?.design==='greenwood' && ['services','service-area','reviews','write-review'].includes(section)))) return <main className="lgMarket"><section><h1>Service unavailable</h1><a href={home}>All services</a></section></main>;
 const gallery=section==='gallery';
 const filtered=trades.filter(s=>[s.name,s.group,s.summary,...s.scope].join(' ').toLowerCase().includes(search.trim().toLowerCase()));
 if(site?.design==='greenwood' && business) return <Greenwood site={site} company={company} business={business} home={home}
    section={section} trades={trades} current={current} initial={query?.get('item') || ''}/>;
 return <main className="lgMarket">
  <header><a href={home}><b>{company}</b></a>
    <nav>{[['','Services'],['gallery','Gallery'],['process','Our process']].map(([path,label])=>
     <a key={label} aria-current={section===path?'page':undefined} href={path?base+path+'/'+suffix:home}>{label}</a>)}</nav>
    <a className="lgButton" href={quote}>Get a quote ↗</a>
  </header>
  {section==='quote'? <Quote key={query?.toString() || 'preview'} options={options} endpoint={business?'/api/public/construction/'+business:''} initial={options.find(o=>o.id===query?.get('item'))?.id || ''}/> : section==='process'? <section>
   <small>HOW WE WORK</small><h1>From first call to final walkthrough</h1>
   {stages.map(([title,body],i)=><article className="lgStep" key={title}><b>0{i+1}</b><h2>{title}</h2><p>{body}</p></article>)}
   <a className="lgButton" href={quote}>Start a project ↗</a>
  </section>:current?<section>
   <a href={home}>← All services</a>
   <div className="lgHero"><div><small>{current.group}</small><h1>{current.name}</h1><p>{current.summary}</p>
   {current.startingPrice && <p><strong>{current.startingPrice}</strong></p>}
   <a className="lgButton" href={base+'quote/'+itemLink(current.id)}>Request a quote ↗</a></div>
   {current.imageUrl ? <img className="lgDrawing" src={current.imageUrl} alt={current.name}/> : <Drawing index={current.index}/>}</div>
   <h2>{current.headline}</h2><p style={{whiteSpace:'pre-line'}}>{current.details}</p>
   <ul>{current.points.map((item,i)=><li key={i}>{item}</li>)}</ul>
  </section>:<section>
    <div className="lgHero"><div><small>{site?.area || 'Residential + Commercial'}</small>
     <h1>{gallery?'Project gallery':company}</h1>
     <p>{gallery?(trades.some(s=>s.imageUrl)?'Explore project images by trade. Select a service to plan your project.':'Concept illustrations by trade. These are not photographs of completed work.'):'Explore our trades, plan the scope and ask for a project quote.'}</p>
     {!gallery&&<input type="search" aria-label="Search services" value={search} placeholder="Search decks, kitchens, epoxy…" onChange={e=>setSearch(e.target.value)}/>}
    </div><Drawing index={gallery?2:7}/></div>
    <h2 aria-live="polite">{filtered.length} {gallery?'projects':'services'}</h2>
    {!filtered.length && !search && <p>No services published yet.</p>}{!filtered.length&&search&&<button onClick={()=>setSearch('')}>Clear search</button>}
    <div className="lgGrid">{filtered.map(s=><a key={s.id} href={base+s.slug+'/'+itemLink(s.id)}>
     {s.imageUrl ? <img className="lgDrawing" style={{height:175,objectFit:'cover'}} src={s.imageUrl} alt=""/> : <Drawing index={s.index}/>}<div><small>{s.group}</small><h3>{s.name} ↗</h3>
     <p>{gallery?s.points.join(' · '):s.summary}</p></div></a>)}</div>
  </section>}
  {site?.workspaceTools&&business&&<PublicTools slug={business}/>}
  {live&&business&&<div style={{padding:'26px 6%',display:'flex',gap:24,flexWrap:'wrap'}}><a href={'/reviews/'+suffix}>Customer reviews →</a><a href={'/write-review/'+suffix}>Write a review →</a></div>}
  {live&&business&&<div style={{padding:'0 6%'}}><StoreReviewLinks slug={business}/></div>}
  <footer>{company} {site?.area} <span>{live?(site?.whiteLabel?'':'ServicePro'):'Preview · Requests disabled'}</span></footer>
 </main>;
}
