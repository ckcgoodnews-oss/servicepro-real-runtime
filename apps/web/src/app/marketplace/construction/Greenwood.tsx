'use client';
import {useEffect,useRef,useState} from 'react';
import {base,type Offering} from './catalog';
import Quote from './Quote';
import './greenwood.css';

type Trade=Offering & {slug:string;summary:string;headline:string;details:string;points:string[];group:string};
type Props={company:string;business:string;home:string;section:string;trades:Trade[];current?:Trade;initial:string};
const steps=[
 ['Initial consultation','Walk through the site with us and tell us what you want to change.'],
 ['Written estimate','Review materials, pricing and the project schedule before work begins.'],
 ['Construction','We coordinate the trades and keep you updated as the work progresses.'],
 ['Final walkthrough','Inspect the finished work together and go over care and maintenance.']
];
const groups=['All','Remodeling','Carpentry','Flooring & Epoxy','Exterior','Other'];
function group(t:Trade){
 if(t.group==='Exterior')return 'Exterior';
 return ({remodeling:'Remodeling',carpentry:'Carpentry',flooring:'Flooring & Epoxy'} as Record<string,string>)[t.slug] || 'Other';
}
function Phone(){return <a className="gwPhone" href="tel:+13174315301"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M4 3h4l2 5-3 2q2 5 7 7l2-3 5 2v4q0 2-3 2C9 21 3 15 2 6q0-3 2-3Z"/></svg>(317) 431-5301</a>}
export default function Greenwood({company,business,home,section,trades,current,initial}:Props){
 const [open,setOpen]=useState(false);
 const [search,setSearch]=useState('');
 const [filter,setFilter]=useState('All');
 const [photo,setPhoto]=useState<Trade>();
 const dialog=useRef<HTMLDialogElement>(null);
 const landing=!section&&!current;
 const ordered=[...trades].sort((a,b)=>(a.trade||99)-(b.trade||99));
 const photos=ordered.filter(s=>s.imageUrl);
 const hero=photos.find(s=>s.slug==='construction') || photos[0];
 const serviceLink=(s:Trade)=>base+s.slug+'/?business='+encodeURIComponent(business)+'&item='+encodeURIComponent(s.id);
 const estimate=base+'quote/?business='+encodeURIComponent(business);
 const anchor=(id:string)=>(landing?'':home)+'#'+id;
 const quoteLink=current?estimate+'&item='+encodeURIComponent(current.id):landing?'#quote':section==='quote'?'#quote':estimate;
 const visible=ordered.filter(s=>[s.name,s.summary,...s.points].join(' ').toLowerCase().includes(search.trim().toLowerCase()));
 const projects=photos.filter(s=>filter==='All'||group(s)===filter);
 const move=(delta:number)=>setPhoto(projects[(projects.findIndex(s=>s.id===photo?.id)+delta+projects.length)%projects.length]);
 useEffect(()=>{document.title=(current?.name || (section==='quote'?'Free Estimate':section==='gallery'?'Project Gallery':section==='process'?'Our Process':'Construction & Remodeling in Greenwood, IN'))+' | '+company;
   if(location.hash)document.getElementById(location.hash.slice(1))?.scrollIntoView();
 },[current?.name,company,section]);
 const logo=<a className="gwBrand" href={home}><svg aria-hidden="true" viewBox="0 0 44 44" width="42" height="42"><path fill="none" stroke="#fbbf24" strokeWidth="4" d="M3 21L22 5l19 16M8 17v21h10V25h8v13h10V17"/></svg><span>{company}<small>Greenwood, IN</small></span></a>;
 return <main className="greenwood">
  <header><div className="gwWrap">{logo}
    <nav className={open?'gwOpen':''} onClick={()=>setOpen(false)} id="gwNav">
      <a href={anchor('services')}>Services</a><a href={anchor('process')}>Process</a>
      <a href={anchor('gallery')}>Recent Work</a><a href={anchor('service-area')}>Service Area</a>
    </nav><Phone/><a className="gwCta" href={quoteLink}>Get a Free Estimate</a>
    <button className="gwMenu" aria-controls="gwNav" aria-expanded={open} aria-label="Toggle menu" onClick={()=>setOpen(!open)}>{open?'×':'☰'}</button>
  </div></header>
  {(landing||current)&&<section className="gwHero">
   {(current?current.imageUrl:hero?.imageUrl)&&<img src={current?current.imageUrl:hero?.imageUrl} alt={current?.name || 'L & G Construction residential project'} fetchPriority="high"/>}
   <div className="gwWrap">
     {current?<a href={anchor('services')}>← All services</a>:<span className="gwPill">Greenwood, IN &nbsp; • &nbsp; Residential &amp; Commercial Contractor</span>}
     <h1>{current?.name || 'Residential & Commercial Construction & Remodeling in Greenwood, IN'}</h1>
     <p>{current?.summary || 'From finish carpentry and epoxy flooring to whole-home remodeling and new construction, our Greenwood crew works with homeowners and businesses across Johnson County.'}</p>
     {current?.startingPrice&&<p>{current.startingPrice}</p>}
     <div className="gwActions"><a className="gwCta" href={quoteLink}>Get a Free Estimate →</a><Phone/></div>
     {landing&&<div className="gwTrust"><span>Free on-site estimates</span><span>Residential &amp; commercial</span><span>Local Greenwood crew</span></div>}
   </div>
  </section>}
  {current&&<section className="gwBlock"><div className="gwWrap gwSplit"><div><small>{current.group}</small><h2>{current.headline}</h2><p style={{whiteSpace:'pre-line'}}>{current.details}</p><a className="gwCta" href={quoteLink}>Request a quote →</a></div>
    <div className="gwCard">{current.imageUrl&&<img src={current.imageUrl} alt={current.name}/>}<ul>{current.points.map((p,i)=><li key={i}>{p}</li>)}</ul></div></div></section>}
  {landing&&<section id="services" className="gwBlock"><div className="gwWrap">
    <small>Our capabilities</small><div className="gwLine"><h2>{ordered.length} Specialized Construction &amp; Remodeling Services</h2>
    <input aria-label="Search services" type="search" placeholder="Search services…" value={search} onChange={e=>setSearch(e.target.value)}/></div>
    <div className="gwGrid">{visible.map(s=><a key={s.id} href={serviceLink(s)} className="gwCard">
      {s.imageUrl&&<img loading="lazy" src={s.imageUrl} alt={s.name}/>}
      <div><h3>{s.name}</h3><p>{s.summary}</p><ul>{s.points.slice(0,3).map((x,i)=><li key={i}>{x}</li>)}</ul><strong>View service →</strong></div>
    </a>)}</div>{!visible.length&&<button onClick={()=>setSearch('')}>No matching services. Clear search</button>}
  </div></section>}
  {(landing||section==='process')&&<section id="process" className="gwBlock"><div className="gwWrap">
    <small>How we work</small><h2>A Straightforward 4-Step Process</h2>
    <div className="gwGrid">{steps.map(([title,text],i)=><article key={title}><b>0{i+1}</b><h3>{title}</h3><p>{text}</p></article>)}</div>
  </div></section>}
  {(landing||section==='gallery')&&<section className="gwBlock" id="gallery"><div className="gwWrap">
    <small>Portfolio</small><h2>Recent Projects Across Johnson County</h2>
    <div className="gwFilters">{groups.filter(g=>g==='All'||photos.some(s=>group(s)===g)).map(g=><button key={g} aria-pressed={filter===g} onClick={()=>setFilter(g)}>{g}</button>)}</div>
    <div className="gwPhotos">{projects.map(s=><button key={s.id} onClick={()=>{setPhoto(s);dialog.current?.showModal()}}>
      <img src={s.imageUrl} alt="" loading="lazy"/><span>{s.name} ↗</span></button>)}</div>
    <dialog ref={dialog} aria-label="Project photo" onKeyDown={e=>{if(e.key==='ArrowLeft')move(-1);if(e.key==='ArrowRight')move(1)}}>
      {photo&&<><img src={photo.imageUrl} alt={photo.name}/><div><button aria-label="Previous photo" onClick={()=>move(-1)}>←</button>
       <a href={serviceLink(photo)}>{photo.name} ↗</a><button aria-label="Next photo" onClick={()=>move(1)}>→</button>
       <button onClick={()=>dialog.current?.close()}>Close</button></div></>}
    </dialog>
  </div></section>}
  {landing&&<section id="service-area" className="gwBlock"><div className="gwWrap gwLine"><div><small>Service area</small><h2>Greenwood, Johnson County &amp; Greater Indianapolis</h2><p>Tell us your ZIP code so we can confirm service at your property.</p></div><Phone/></div></section>}
  {(landing||section==='quote')&&<section id="quote" className="gwBlock"><div className="gwWrap gwSplit">
   <div><small>Free estimate</small><h2>Request Your Free Project Estimate</h2><p>Choose a service and describe your project. You can review the details before sending your request to {company}.</p><Phone/></div>
   <Quote embedded options={ordered} initial={ordered.some(s=>s.id===initial)?initial:''} endpoint={'/api/public/construction/'+business}/>
  </div></section>}
  <footer><div className="gwWrap gwLine">{logo}<a href={anchor('services')}>Services</a><a href={anchor('gallery')}>Recent Work</a><a href={quoteLink}>Free Estimate</a><Phone/></div></footer>
 </main>;
}
