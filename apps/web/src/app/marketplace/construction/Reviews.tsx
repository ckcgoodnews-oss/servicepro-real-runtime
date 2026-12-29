'use client';
import {useState,useEffect,FormEvent} from 'react';
import {apiUrl,authFetch} from '@/auth/session';

const publicPath='/api/public/construction-reviews/lgc';
const privatePath='/api/v1/tenant/construction-reviews';
const read='https://www.google.com/search?q=L+%26+G+Construction+Greenwood+IN+reviews#lrd=0x6b8cfc65b3410077:0x162ddcfe3feff9f3,1,,,,';
const write='https://search.google.com/local/writereview?placeid=ChIJdwBBs2X8jGsR8_nvP_7cLRY';
const excerpts=[
 ['Egypt Easterling','I would recommend this company for service and work.'],
 ['Akima Stargazer','The home once finished will be a Great asset to the neighborhood!'],
 ['Charles Phipps','Excellent work at a good price!']
];
type Review={name:string;text:string;stars:number;id?:string;state?:string;created_at:string};
function Stars({count}:{count:number}){return <span className="gwStars" aria-label={count+' out of 5 stars'}>{'★'.repeat(count)}{'☆'.repeat(5-count)}</span>}

export function SiteReviews({admin=false}:{admin?:boolean}){
 const [rows,setRows]=useState<Review[]>([]),[status,setStatus]=useState('Loading reviews…'),[version,setVersion]=useState(0);
 useEffect(()=>{
   let active=true;
   (admin?authFetch(privatePath):fetch(apiUrl(publicPath),{cache:'no-store'})).then(async r=>{
     if(!r.ok)throw Error();
     const b=await r.json();
     if(active){setRows(b.data);setStatus('')}
   }).catch(()=>{if(active)setStatus('Could not load website reviews. Please refresh.')});
   return ()=>{active=false};
 },[admin,version]);
 async function change(id:string,state:string){
   try{
     const r=await authFetch(privatePath,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id,state})});
     if(!r.ok)throw Error();
     setVersion(v=>v+1)
   }catch{setStatus('Could not update review. Please refresh.')}
 }
 return <section className="gwLocalReviews">
  <h2>{admin?'Manage website reviews':'Reviews submitted to L & G'}</h2>
  {admin&&<p>Check submissions for personal information before publishing. Google reviews are managed on Google.</p>}
  <p role="status">{status||(!rows.length?(admin?'No submissions yet.':'Be the first to review a project here.'):'')}</p>
  <div className="gwReviewGrid">{rows.map((r,i)=><article key={r.id||i}>
   <Stars count={r.stars}/><p style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{r.text}</p>
   <strong>{r.name}</strong> · {new Date(r.created_at).toLocaleDateString('en-US')}
   {admin&&r.id&&<div><b>{r.state}</b> {r.state!=='published'&&<button className="button" type="button" onClick={()=>change(r.id!,'published')}>Publish</button>} {r.state!=='hidden'&&<button className="button" type="button" onClick={()=>change(r.id!,'hidden')}>Hide</button>}</div>}
  </article>)}</div>
 </section>
}
export function Reviews({add}:{add:string}){
 return <section className="gwBlock"><div className="gwWrap">
  <small>Greenwood, Indiana</small><h1>Customer reviews</h1>
  <div className="gwLine"><div><strong style={{fontSize:28}}>5.0 </strong><Stars count={5}/><br/>35 Google reviews · Selected excerpts</div>
   <div className="gwActions"><a href={read} target="_blank" rel="noopener noreferrer">Read all on Google ↗</a><a className="gwCta" href={add}>Write a review</a></div></div>
  <div className="gwReviewGrid">{excerpts.map(([author,quote])=><article key={author}><Stars count={5}/><blockquote>“{quote}”</blockquote><strong>{author}</strong> · Google</article>)}</div>
  <p>Google rating and excerpts are a snapshot. See Google for the latest reviews.</p>
  <SiteReviews/>
 </div></section>
}
export function WriteReview({back}:{back:string}){
 const [busy,setBusy]=useState(false),[done,setDone]=useState(false),[error,setError]=useState('');
 async function submit(e:FormEvent<HTMLFormElement>){
   e.preventDefault();if(busy)return;
   const f=new FormData(e.currentTarget);
   setBusy(true);setError('');
   try{
    const r=await fetch(apiUrl(publicPath),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:f.get('name'),text:f.get('text'),stars:Number(f.get('stars')),website:f.get('website'),consent:f.has('consent')})});
    if(r.status===201)setDone(true);
    else setError((await r.json()).error?.message||'Please try again.');
   }catch{setError('Could not submit. Please check your connection.')}finally{setBusy(false)}
 }
 return <section className="gwBlock"><div className="gwWrap gwSplit">
 <div><a href={back}>← Customer reviews</a><h1>Review your project</h1>
 <p>Tell other homeowners what went well and what we could improve. Please leave out private contact details and addresses.</p>
 <p>This form sends your review to L &amp; G for approval on this website. Google currently has posting turned off for this listing.</p>
 <a style={{textDecoration:'underline'}} href={write} target="_blank" rel="noopener noreferrer">Check Google review availability ↗</a></div>
 {done?<div role="status"><h2>Thanks for your feedback.</h2><p>Your review is awaiting approval.</p><a href={back}>Back to reviews →</a></div>:
 <form className="gwFeedback" onSubmit={submit}>
 <label>Public display name<input name="name" required maxLength={60} placeholder="First name or initials"/></label>
 <label>Rating<select name="stars" required defaultValue=""><option value="" disabled>Choose a rating</option>{[5,4,3,2,1].map(n=><option key={n} value={n}>{'★'.repeat(n)} · {n} of 5</option>)}</select></label>
 <label>Your review<textarea name="text" required minLength={10} maxLength={1200} rows={5} placeholder="What did the crew work on?"/></label>
 <input hidden name="website" autoComplete="off"/>
 <label><input name="consent" type="checkbox" required/> L &amp; G may publish my display name, rating and review here.</label>
 {error&&<p role="alert">{error}</p>}<button type="submit" disabled={busy} className="gwCta">{busy?'Sending…':'Submit to L & G'}</button>
 </form>}
 </div></section>
}
