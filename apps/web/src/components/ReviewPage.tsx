'use client';
import {useEffect,useState} from 'react';
import {apiUrl} from '@/auth/session';
import {publicPath,reviewLink} from './ReviewCenter';
import {Reviews,WriteReview} from '@/app/marketplace/construction/Reviews';
import '@/app/marketplace/construction/greenwood.css';
export default function ReviewPage({write=false}:{write?:boolean}){
 const [site,setSite]=useState<{company:string;slug:string;lg:boolean}>(),[failed,fail]=useState(false);
 useEffect(()=>{
  const slug=new URLSearchParams(location.search).get('business')||'';
  if(!/^[a-z0-9_-]{1,100}$/i.test(slug)){fail(true);return}
  fetch(apiUrl(publicPath(slug)+'/1'),{cache:'no-store'}).then(async r=>{if(!r.ok)throw Error();const data=await r.json();setSite({company:data.company,slug,lg:data.lg})}).catch(()=>fail(true));
 },[]);
 if(!site)return <main className="rc">{failed?'This review page is unavailable.':'Loading website…'}</main>;
 return <main className="greenwood"><header><div className="gwWrap"><a href={'/?business='+encodeURIComponent(site.slug)}>← {site.company}</a><a href={reviewLink(site.slug,!write)}>{write?'Customer reviews':'Write a review'}</a></div></header>
 {write?<WriteReview back={reviewLink(site.slug)} {...site}/>:<Reviews add={reviewLink(site.slug,true)} {...site}/>}</main>
}
