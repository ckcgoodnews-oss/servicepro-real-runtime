'use client';
import {useState,useEffect,FormEvent} from 'react';
import {apiUrl,authFetch,tenantId} from '@/auth/session';
import './ReviewCenter.css';
type Entry={name:string;text:string;stars:number;date:string;source:string;state?:string;id?:string;featured?:boolean;created_at?:string};
type Result={data:Entry[];workspace?:string;slug?:string;company:string;lg:boolean;google:boolean;links:Record<string,string>;total:number};
const adminPath='/api/v1/tenant/review-center';
const fields=['name','stars','text','date','source'];
const brands:Record<string,[string,string,string]>={
 facebook:['Facebook','#1263cc','Read or recommend'],
 instagram:['Instagram','#ab2462','View profile'],
 yelp:['Yelp','#bb181c','Read reviews'],
 google:['Google','#245abc','Read reviews'],
 googleWrite:['Google','#245abc','Write a review'],
 angi:['Angi','#b93425','Read reviews'],
 angiWrite:['Angi','#b93425','Write a review'],
 houzz:['Houzz','#306929','Read reviews'],
 houzzWrite:['Houzz','#306929','Write a review'],
 trustpilot:['Trustpilot','#00684a','Read reviews'],
 trustpilotWrite:['Trustpilot','#00684a','Write a review'],
 bbb:['BBB','#125775','Business profile'],
 nextdoor:['Nextdoor','#39741c','View profile']
};
const profiles=Object.keys(brands);
function BrandIcon({site}:{site:string}){
 const [label,color]=brands[site];
 return <svg viewBox="0 0 32 32" width="34" height="34" aria-hidden="true" focusable="false">
 <rect width="32" height="32" rx="9" fill={color}/>
 {site==='instagram'?<g stroke="white" strokeWidth="2" fill="none"><rect x="6" y="6" width="20" height="20" rx="6"/><circle cx="16" cy="16" r="4.6"/><circle cx="22" cy="10" r=".7"/></g>:
 site==='facebook'?<path fill="white" d="M18 30V18h4l.7-5H18v-2.6c0-1.6.5-2.4 2.5-2.4H23V4.2c-.7-.1-2-.2-3.7-.2C15 4 13 6.4 13 10v3H9v5h4v12z"/>:
 site==='yelp'?<path fill="white" d="M15 15L9 5l6-2 2 12zM13 17L5 14l-1 6 9-1zM14 20l-6 6 5 3 3-8zM18 21l3 7 5-4-7-5zM19 15l6-6 3 6-9 2z"/>:
 <text x="16" y="23" textAnchor="middle" fontSize="20" fontFamily="Arial,sans-serif" fontWeight="bold" fill="white">{label[0]}</text>}
 </svg>
}
export function ReviewLinks({links,lg=false}:{links:Record<string,string>;lg?:boolean}){
 if(!profiles.some(k=>links[k]))return null;
 return <nav className="rcSocial" aria-label="Social profiles and external reviews">
 {profiles.filter(k=>links[k]).map(k=><a key={k} href={links[k]} target="_blank" rel="noopener noreferrer" aria-label={brands[k][0]+' · '+brands[k][2]+' (opens in a new tab)'}>
 <BrandIcon site={k}/><span><strong>{brands[k][0]}</strong><br/>{brands[k][2]} ↗</span></a>)}
 {lg&&<p>Google has turned off new posts for this listing. You can still review your project here. Facebook may require sign-in.</p>}
 </nav>
}

export const publicPath=(slug:string)=>'/api/public/reviews/'+encodeURIComponent(slug);
export const reviewLink=(slug:string,write=false)=>'/'+(write?'write-review':'reviews')+'/?business='+encodeURIComponent(slug);
export function StoreReviewLinks({slug}:{slug:string}){
 const [links,setLinks]=useState<Record<string,string>>({});
 useEffect(()=>{
  let current=true;
  setLinks({});
  if(slug)fetch(apiUrl(publicPath(slug)+'/1'),{cache:'no-store'}).then(r=>r.ok?r.json():null).then(b=>{if(current&&b?.links)setLinks(b.links)}).catch(()=>{});
  return ()=>{current=false}
 },[slug]);
 return <ReviewLinks links={links}/>
}
function cards(row:Entry){
 return <><span className="rcRating" aria-label={row.stars+' out of 5'}>{'★'.repeat(Math.max(0,Math.min(5,row.stars)))}</span>
 <p>{row.text}</p><strong>{row.name}</strong> · {row.date||row.created_at?.slice(0,10)} · {row.source||'Website'}</>
}
async function parseFile(file:File){
 if(!file||!file.size||file.size>1500000)throw Error('Choose a CSV or XLSX file under 1.5 MB.');
 let rows:unknown[][];
 if(/\.xlsx$/i.test(file.name)){
   const read=(await import('read-excel-file')).default;
   rows=await read(file);
 }else{
   const {parse}=await import('csv-parse/browser/esm/sync');
   rows=parse(await file.text(),{bom:true,skip_empty_lines:true,trim:true});
 }
 const names=rows.shift()?.map(v=>String(v).trim().toLowerCase())||[];
 if(fields.slice(0,4).some(k=>!names.includes(k))||!rows.length||rows.length>100)throw Error('Use the template headers and 1–100 rows.');
 return rows.map((row,i)=>{
  const get=(key:string)=>row[names.indexOf(key)];
  const string=(key:string)=>String(get(key)??'').trim();
  const d=get('date'),date=d instanceof Date?d.toISOString().slice(0,10):string('date');
  const item={name:string('name'),stars:Number(get('stars')),text:string('text'),date,source:string('source')||'Previous website'};
  if(!item.name||item.name.length>60||!item.text||item.text.length>1200||item.source.length>60||/google/i.test(item.source)||!Number.isInteger(item.stars)||item.stars<1||item.stars>5||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date||date>new Date().toISOString().slice(0,10))throw Error('Check row '+(i+2)+'. Google reviews use the Google connection.');
  return item;
 });
}
export default function ReviewCenter({admin=false,slug=''}:{admin?:boolean;slug?:string}){
 const [result,setResult]=useState<Result>(),[filter,setFilter]=useState('all'),[page,setPage]=useState(1);
 const [version,refresh]=useState(0),[status,setStatus]=useState(''),[error,setError]=useState(''),[busy,pending]=useState(false);
 const [batch,setBatch]=useState<Entry[]>([]),[feed,setFeed]=useState<{rows:Entry[];next?:string;rating:number;total:number}>();
 useEffect(()=>{
  if(!admin)return;
  const original=tenantId();
  function check(){if(tenantId()!==original)location.reload()}
  window.addEventListener('storage',check);
  window.addEventListener('focus',check);
  return ()=>{window.removeEventListener('storage',check);window.removeEventListener('focus',check)}
 },[admin]);
 const path=admin?adminPath:publicPath(slug);
 useEffect(()=>{
  let alive=true;
  const url=path+'/'+page+(admin?'/'+filter:'');
  setResult(undefined);setError('');
  (admin?authFetch(url):fetch(apiUrl(url),{cache:'no-store'})).then(async r=>{
   if(!r.ok)throw Error();
   const body=await r.json();if(alive)setResult(body);
  }).catch(()=>{if(alive)setError(admin?'Select an active workspace with storefront management permission.':'Reviews unavailable. Check the website address.')});
  return ()=>{alive=false};
 },[page,version,path,filter,admin]);
 async function save(input:Record<string,unknown>){
  if(busy||!result)return;
  pending(true);setStatus('');
  try{
   const init={method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...input,workspace:result.workspace})};
   const r=await (admin?authFetch(path,init):fetch(apiUrl(path),init));
   const body=await r.json();
   if(!r.ok)throw Error(body.error?.message||'Unable to save.');
   if(input.action==='google'){setFeed(body.data);return}
   if(input.action==='import'){setBatch([]);setStatus(body.data.added+' pending · '+body.data.duplicates+' duplicates skipped');setFilter('pending')}
   else setStatus('Saved.');
   setPage(1);refresh(v=>v+1)
  }catch(e){setStatus(e instanceof Error?e.message:'Unable to save.')}finally{pending(false)}
 }
 function saveLinks(e:FormEvent<HTMLFormElement>){e.preventDefault();save({action:'links',links:Object.fromEntries(new FormData(e.currentTarget))})}
 return <section className="rc">
 {admin&&<><small>STOREFRONT</small><h1>Review Management Center</h1></>}
 {status&&<p role="status">{status}</p>}
 {!result?<p role="status">{error||'Loading reviews…'}</p>:<>
 {admin&&<>
 <div className="rcBar"><strong>{result.company}</strong>{result.slug?<><a href={reviewLink(result.slug)} target="_blank" rel="noreferrer">Public reviews ↗</a><a href={reviewLink(result.slug,true)} target="_blank" rel="noreferrer">Submission form ↗</a></>:<a href="/storefront-builder/">Publish your storefront to accept reviews</a>}</div>
 <details><summary>Import reviews from CSV or Excel</summary>
 <p>Use one sheet with up to 100 rows. Include display name, 1–5 stars, text, original date (YYYY-MM-DD) and source. Imports start as pending.</p>
 <a download="servicepro-reviews.csv" href={'data:text/csv;charset=utf-8,'+encodeURIComponent(fields.join(',')+'\r\n')}>Download CSV template</a>
 <input aria-label="Select CSV or Excel file" type="file" accept=".csv,.xlsx" disabled={busy} onChange={async e=>{
  const file=e.target.files?.[0];setBatch([]);setStatus('');if(!file)return;
  pending(true);try{setBatch(await parseFile(file))}catch(err){setStatus(err instanceof Error?err.message:'Check your file.')}finally{pending(false)}
 }}/>
 {batch.length>0&&<form onSubmit={e=>{e.preventDefault();save({action:'import',rows:batch,consent:true})}}>
 <p>{batch.length} reviews ready for approval</p><div className="rcPreview">{batch.map((r,i)=><article key={i}>{cards(r)}</article>)}</div>
 <label><input type="checkbox" required/> I have permission to republish these reviews for this company.</label>
 <button disabled={busy}>Import for review</button></form>}
 </details>
 <details><summary>Google connection and review site links</summary>
 <p>{result.google?'Google Business Profile connection configured. Load reviews below to check access.':'Live Google feed needs a verified Business Profile and an authorized connection configured by the platform administrator.'}</p>
 <p>Paste direct HTTPS links. Leave a field blank to hide it. Use the Facebook recommendations page and your Instagram profile.</p><form className="rcSocialForm" onSubmit={saveLinks}>{profiles.map(key=><label key={key}>{brands[key][0]} · {brands[key][2]}<input name={key} type="url" placeholder="https://" defaultValue={result.links[key]||''}/></label>)}<button disabled={busy}>Save links</button></form></details>
 <div className="rcBar">{['all','pending','approved','published','hidden'].map(f=><button type="button" key={f} aria-pressed={filter===f} onClick={()=>{setFilter(f);setPage(1)}}>{f}</button>)}</div>
 <p>Approve to keep a review private until publication. Publish makes it visible immediately. Hide removes it from the website.</p></>}
 <ReviewLinks links={result.links} lg={result.lg}/>
 {!admin&&<h2>Reviews submitted to {result.company}</h2>}
 {!result.data.length&&<p>{admin?'No reviews in this view.':'No published website reviews yet.'}</p>}
 <div className="rcGrid">{result.data.map((r,i)=><article key={r.id||i}>
 {r.featured&&<small>Featured</small>}{admin&&<small>{r.state}</small>}{cards(r)}
 {admin&&<div className="rcBar">{(r.state==='published'?[r.featured?'unfeature':'feature','hidden']:r.state==='approved'?['published','hidden']:r.state==='pending'?['approved','hidden']:['approved']).map(action=><button disabled={busy} key={action} onClick={()=>save({id:r.id,state:action})}>{({approved:'Approve',published:'Publish',hidden:'Hide',feature:'Feature',unfeature:'Unfeature'} as Record<string,string>)[action]}</button>)}</div>}</article>)}</div>
 {(page>1||result.total>10)&&<div className="rcBar"><button disabled={page===1} onClick={()=>setPage(page-1)}>Previous</button>Page {page} of {Math.max(page,Math.ceil(result.total/10))}<button disabled={page*10>=result.total} onClick={()=>setPage(page+1)}>Next</button></div>}
 {result.google&&<section><h2>Google reviews</h2>{feed&&<><p>{feed.rating} out of 5 · {feed.total} on Google</p><div className="rcGrid">{feed.rows.map((r,i)=><article key={i}>{cards({...r,source:'Google'})}</article>)}</div></>}
 {(!feed||feed.next)&&<button disabled={busy} onClick={()=>save({action:'google',token:feed?.next})}>{feed?'Next Google reviews':'Load Google reviews'}</button>}</section>}
 </>}
 </section>
}
