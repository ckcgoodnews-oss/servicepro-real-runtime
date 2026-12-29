'use client';
import {useState,FormEvent} from 'react';
import {apiUrl} from '@/auth/session';

import ReviewCenter,{publicPath} from '@/components/ReviewCenter';
const read='https://www.google.com/search?q=L+%26+G+Construction+Greenwood+IN+reviews#lrd=0x6b8cfc65b3410077:0x162ddcfe3feff9f3,1,,,,';
const write='https://search.google.com/local/writereview?placeid=ChIJdwBBs2X8jGsR8_nvP_7cLRY';
const excerpts=[
 ['Egypt Easterling','I would recommend this company for service and work.'],
 ['Akima Stargazer','The home once finished will be a Great asset to the neighborhood!'],
 ['Charles Phipps','Excellent work at a good price!']
];
function Stars({count}:{count:number}){return <span className="gwStars" aria-label={count+' out of 5 stars'}>{'★'.repeat(count)}{'☆'.repeat(5-count)}</span>}

export function Reviews({add,slug='lgc',lg=true,company='L & G Construction'}:{add:string;slug?:string;lg?:boolean;company?:string}){
 return <section className="gwBlock"><div className="gwWrap">
  <small>{lg?'Greenwood, Indiana':company}</small><h1>Customer reviews</h1>
  <div className="gwLine">{lg&&<div><strong style={{fontSize:28}}>5.0 </strong><Stars count={5}/><br/>35 Google reviews · Selected excerpts</div>}
   <div className="gwActions">{lg&&<a href={read} target="_blank" rel="noopener noreferrer">Read all on Google ↗</a>}<a className="gwCta" href={add}>Write a review</a></div></div>
  {lg&&<><div className="gwReviewGrid">{excerpts.map(([author,quote])=><article key={author}><Stars count={5}/><blockquote>“{quote}”</blockquote><strong>{author}</strong> · Google</article>)}</div>
  <p>Google rating and excerpts are a snapshot. See Google for the latest reviews.</p></>}
  <ReviewCenter slug={slug}/>
 </div></section>
}
export function WriteReview({back,slug='lgc',lg=true,company='L & G'}:{back:string;slug?:string;lg?:boolean;company?:string}){
 const [busy,setBusy]=useState(false),[done,setDone]=useState(false),[error,setError]=useState('');
 async function submit(e:FormEvent<HTMLFormElement>){
   e.preventDefault();if(busy)return;
   const f=new FormData(e.currentTarget);
   setBusy(true);setError('');
   try{
    const r=await fetch(apiUrl(publicPath(slug)),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:f.get('name'),text:f.get('text'),stars:Number(f.get('stars')),website:f.get('website'),consent:f.has('consent')})});
    if(r.status===201)setDone(true);
    else setError((await r.json()).error?.message||'Please try again.');
   }catch{setError('Could not submit. Please check your connection.')}finally{setBusy(false)}
 }
 return <section className="gwBlock"><div className="gwWrap gwSplit">
 <div><a href={back}>← Customer reviews</a><h1>Review your experience</h1>
 <p>Tell other customers what went well and what we could improve. Please leave out private contact details and addresses.</p>
 <p>This form sends your review to {company} for approval on this website. {lg&&'Google currently has posting turned off for this listing.'}</p>
 {lg&&<a style={{textDecoration:'underline'}} href={write} target="_blank" rel="noopener noreferrer">Check Google review availability ↗</a>}</div>
 {done?<div role="status"><h2>Thanks for your feedback.</h2><p>Your review is awaiting approval.</p><a href={back}>Back to reviews →</a></div>:
 <form className="gwFeedback" onSubmit={submit}>
 <label>Public display name<input name="name" required maxLength={60} placeholder="First name or initials"/></label>
 <label>Rating<select name="stars" required defaultValue=""><option value="" disabled>Choose a rating</option>{[5,4,3,2,1].map(n=><option key={n} value={n}>{'★'.repeat(n)} · {n} of 5</option>)}</select></label>
 <label>Your review<textarea name="text" required minLength={10} maxLength={1200} rows={5} placeholder="How was your experience?"/></label>
 <input type="hidden" name="website" value=""/>
 <label><input name="consent" type="checkbox" required/> {company} may publish my display name, rating and review here.</label>
 {error&&<p role="alert">{error}</p>}<button type="submit" disabled={busy} className="gwCta">{busy?'Sending…':'Submit to '+company}</button>
 </form>}
 </div></section>
}
