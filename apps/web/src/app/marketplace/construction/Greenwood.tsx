'use client';
import {StoreReviewLinks} from '@/components/ReviewCenter';
import {useEffect,useRef,useState} from 'react';
import {base,type Offering,type Site} from './catalog';
import {Reviews,WriteReview} from './Reviews';
import Estimate from './Estimate';
import {apiUrl} from '@/auth/session';
import './greenwood.css';

type Trade=Offering & {slug:string;summary:string;headline:string;details:string;points:string[];group:string};
type Props={site:Site;company:string;business:string;home:string;section:string;trades:Trade[];current?:Trade;initial:string};
const steps=[
 ['Initial consultation','Walk through the site with us and tell us what you want to change.'],
 ['Written estimate','Review materials, pricing and the project schedule before work begins.'],
 ['Construction','We coordinate the trades and keep you updated as the work progresses.'],
 ['Final walkthrough','Inspect the finished work together and go over care and maintenance.']
];
type Project={trade:Trade;full:string;thumb:string;number:number};
function Phone(){return <a className="gwPhone" href="tel:+13174315301"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M4 3h4l2 5-3 2q2 5 7 7l2-3 5 2v4q0 2-3 2C9 21 3 15 2 6q0-3 2-3Z"/></svg>(317) 431-5301</a>}
export default function Greenwood({site,company,business,home,section,trades,current,initial}:Props){
 const [open,setOpen]=useState(false);
 const [search,setSearch]=useState('');
 const [filter,setFilter]=useState('All');
 const [photo,setPhoto]=useState<Project>();
 const [limit,setLimit]=useState(12);
 const dialog=useRef<HTMLDialogElement>(null);
 const landing=!section&&!current;
 const Heading=landing||current?'h2':'h1';
 const ordered=[...trades].sort((a,b)=>(a.trade||99)-(b.trade||99));
 const photos=ordered.filter(s=>s.imageUrl);
 const hero=photos.find(s=>s.slug==='construction') || photos[0];
 const serviceLink=(s:Trade)=>base+s.slug+'/?business='+encodeURIComponent(business)+'&item='+encodeURIComponent(s.id);
 const estimate=base+'quote/?business='+encodeURIComponent(business);
 const anchor=(id:string)=>base+id+'/?business='+encodeURIComponent(business);
 useEffect(()=>{
   if(!landing)return;
   const follow=()=>{const id=location.hash.slice(1);if(['services','gallery','process','service-area','reviews','quote'].includes(id))location.replace(base+id+'/?business='+encodeURIComponent(business))};
   follow();window.addEventListener('hashchange',follow);return ()=>window.removeEventListener('hashchange',follow)
 },[landing,business]);
 const quoteLink=current?estimate+'&item='+encodeURIComponent(current.id):estimate;
 const visible=ordered.filter(s=>[s.name,s.summary,...s.points].join(' ').toLowerCase().includes(search.trim().toLowerCase()));
 const albums=ordered.map(trade=>{
   const images:Project[]=trade.imageUrl ? [{trade,full:trade.imageUrl,thumb:trade.imageUrl,number:1}] : [];
   for(const id of trade.projects || []){
     const url=apiUrl('/api/public/construction/'+encodeURIComponent(business)+'/gallery/'+id+'/');
     images.push({trade,full:url+'full',thumb:url+'thumb',number:images.length+1});
   }
   return {trade,images};
 }).filter(a=>a.images.length && (!current || a.trade.id===current.id));
 const all=albums.flatMap(a=>a.images).sort((a,b)=>a.number-b.number);
 const projects=filter==='All'?all:all.filter(p=>p.trade.id===filter);
 const position=projects.findIndex(p=>p.full===photo?.full);
 const move=(delta:number)=>setPhoto(projects[(position+delta+projects.length)%projects.length]);
 useEffect(()=>{document.title=document.querySelector<HTMLMetaElement>('meta[property="og:title"]')?.content || (current?.name || (section==='quote'?'Free Estimate':section==='gallery'?'Project Gallery':section==='process'?'Our Process':'Construction & Remodeling in Greenwood, IN'))+' | '+company;
   if(location.hash)document.getElementById(location.hash.slice(1))?.scrollIntoView();
 },[current?.name,company,section]);
 const logo=<a className="gwBrand" href={home}><svg aria-hidden="true" viewBox="0 0 44 44" width="42" height="42"><path fill="none" stroke="#fbbf24" strokeWidth="4" d="M3 21L22 5l19 16M8 17v21h10V25h8v13h10V17"/></svg><span>{company}<small>Greenwood, IN</small></span></a>;
 const color=(v:string|undefined,fallback:string)=>v&&/^#[a-f0-9]{6}$/i.test(v)?v:fallback;
 return <main className="greenwood" style={{'--navy':color(site.primary,'#0f172a'),'--accent':color(site.accent,'#d97706')} as React.CSSProperties}>
  <header><div className="gwWrap">{logo}
    <nav className={open?'gwOpen':''} onClick={()=>setOpen(false)} id="gwNav">
      <a href={anchor('services')}>Services</a><a href={anchor('process')}>Process</a>
      <a href={anchor('gallery')}>Gallery</a><a href={anchor('service-area')}>Service Area</a>
      <a href={anchor('reviews')}>Reviews</a>
    </nav><Phone/><a className="gwCta" href={quoteLink}>Get a Free Estimate</a>
    <button className="gwMenu" aria-controls="gwNav" aria-expanded={open} aria-label="Toggle menu" onClick={()=>setOpen(!open)}>{open?'×':'☰'}</button>
  </div></header>
  {(landing||current)&&<section className="gwHero">
   {(current?current.imageUrl:hero?.imageUrl)&&<img src={current?current.imageUrl:hero?.imageUrl} alt={current?.name || 'L & G Construction residential project'} fetchPriority="high"/>}
   <div className="gwWrap">
     {current?<a href={anchor('services')}>← All services</a>:<span className="gwPill">Greenwood, IN &nbsp; • &nbsp; Residential &amp; Commercial Contractor</span>}
     <h1>{current?.name || site.headline || 'Residential & Commercial Construction & Remodeling in Greenwood, IN'}</h1>
     <p>{current?.summary || site.description || 'From finish carpentry and epoxy flooring to whole-home remodeling and new construction, our Greenwood crew works with homeowners and businesses across Johnson County.'}</p>
     {current?.startingPrice&&<p>{current.startingPrice}</p>}
     <div className="gwActions"><a className="gwCta" href={quoteLink}>Get a Free Estimate →</a><Phone/></div>
     {landing&&<div className="gwTrust"><span>Free on-site estimates</span><span>Residential &amp; commercial</span><a href={anchor('reviews')}><b aria-hidden="true" style={{color:'#fbbf24'}}>★★★★★</b> 5.0 · 35 Google reviews →</a></div>}
   </div>
  </section>}
  {current&&<section className="gwBlock"><div className="gwWrap gwSplit"><div><small>{current.group}</small><h2>{current.headline}</h2><p style={{whiteSpace:'pre-line'}}>{current.details}</p><a className="gwCta" href={quoteLink}>Request a quote →</a></div>
    <div className="gwCard">{current.imageUrl&&<img src={current.imageUrl} alt={current.name}/>}<ul>{current.points.map((p,i)=><li key={i}>{p}</li>)}</ul></div></div></section>}
  {section==='reviews'&&<Reviews add={anchor('write-review')}/>}
  {section==='write-review'&&<WriteReview back={anchor('reviews')}/>}
  {(landing||section==='services')&&<section id="services" className="gwBlock"><div className="gwWrap">
    <small>Our capabilities</small><div className="gwLine"><Heading>{landing?'Explore our services':ordered.length+' Specialized Construction & Remodeling Services'}</Heading>
    <input aria-label="Search services" type="search" placeholder="Search services…" value={search} onChange={e=>setSearch(e.target.value)}/></div>
    <div className="gwGrid">{(landing&&!search?visible.slice(0,4):visible).map(s=><a key={s.id} href={serviceLink(s)} className="gwCard">
      {s.imageUrl&&<img loading="lazy" src={s.imageUrl} alt={s.name}/>}
      <div><h3>{s.name}</h3><p>{s.summary}</p><ul>{s.points.slice(0,3).map((x,i)=><li key={i}>{x}</li>)}</ul><strong>View service →</strong></div>
    </a>)}</div>{landing&&<a className="gwCta" style={{marginTop:24}} href={anchor('services')}>Browse all services →</a>}{!visible.length&&<button onClick={()=>setSearch('')}>No matching services. Clear search</button>}
  </div></section>}
  {section==='process'&&<section id="process" className="gwBlock"><div className="gwWrap">
    <small>How we work</small><Heading>A Straightforward 4-Step Process</Heading>
    <div className="gwGrid">{steps.map(([title,text],i)=><article key={title}><b>0{i+1}</b><h3>{title}</h3><p>{text}</p></article>)}</div>
  </div></section>}
  {(current||section==='gallery')&&all.length>0&&<section className="gwBlock" id="gallery"><div className="gwWrap">
    <small>Portfolio</small><Heading>{current?current.name+' projects':'Recent Projects Across Johnson County'}</Heading>
    {!current&&<div className="gwFilters" aria-label="Filter projects by service">
      {[{id:'All',name:'All',count:all.length},...albums.map(a=>({id:a.trade.id,name:a.trade.name,count:a.images.length}))].map(g=>
        <button type="button" key={g.id} aria-pressed={filter===g.id} onClick={()=>{setFilter(g.id);setLimit(12);setPhoto(undefined)}}>{g.name} ({g.count})</button>)}
    </div>}
    <div className="gwPhotos">{projects.slice(0,limit).map(p=><button key={p.full} onClick={()=>{setPhoto(p);dialog.current?.showModal()}}>
      <img src={p.thumb} alt="" loading="lazy"/><span>{p.trade.name} · {p.number} ↗</span></button>)}</div>
    <div className="gwFilters"><span aria-live="polite">Showing {Math.min(limit,projects.length)} of {projects.length} photos</span>
      {projects.length>limit&&<button onClick={()=>setLimit(n=>n+12)}>Show more photos</button>}

    </div>
    <dialog ref={dialog} onClose={()=>setPhoto(undefined)} aria-label="Project photo" onKeyDown={e=>{if(e.key==='ArrowLeft')move(-1);if(e.key==='ArrowRight')move(1)}}>
      {photo&&<><img key={photo.full} src={photo.full} alt={photo.trade.name+" project "+photo.number}/><div><button aria-label="Previous photo" onClick={()=>move(-1)}>←</button>
       <a href={serviceLink(photo.trade)}>{photo.trade.name} ↗</a><span aria-live="polite">{position+1} / {projects.length}</span><button aria-label="Next photo" onClick={()=>move(1)}>→</button>
       <button onClick={()=>dialog.current?.close()}>Close</button></div></>}
    </dialog>
  </div></section>}
  {section==='service-area'&&<section id="service-area" className="gwBlock"><div className="gwWrap gwLine"><div><small>Service area</small><Heading>{site.area || 'Greenwood, Johnson County & Greater Indianapolis'}</Heading><p>Based in Greenwood, we work with homeowners and businesses across Johnson County and Greater Indianapolis. Call with your ZIP code to confirm service at your property.</p></div><Phone/></div></section>}
  {section==='quote'&&<section id="quote" className="gwBlock"><div className="gwWrap gwSplit">
   <div><small>Free estimate</small><Heading>Request Your Free Project Estimate</Heading><p>Choose a service and tell {company} about your project. You can include up to three photos to help us prepare your estimate.</p><Phone/></div>
   <Estimate options={ordered} initial={ordered.some(s=>s.id===initial)?initial:''} endpoint={'/api/public/construction/'+business}/>
  </div></section>}
  {!landing&&!current&&section!=='quote'&&section!=='write-review'&&<div className="gwWrap" style={{paddingBottom:44}}><a className="gwCta" href={quoteLink}>Request a free estimate →</a></div>}
  {(landing||section==='write-review')&&<div className="gwWrap"><StoreReviewLinks slug={business}/></div>}
  <footer><div className="gwWrap gwLine">{logo}<a href={anchor('services')}>Services</a><a href={anchor('gallery')}>Recent Work</a><a href={anchor('reviews')}>Read reviews</a><a href={anchor('write-review')}>Write a review</a><a href={quoteLink}>Free Estimate</a><Phone/></div></footer>
 </main>;
}
