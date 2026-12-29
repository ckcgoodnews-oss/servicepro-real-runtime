'use client';
import {useState} from 'react';
import {authFetch} from '@/auth/session';

type Estimate={jobId:string;customerId:string;title:string;stage:string;propertyType:string;timeline:string;description:string;photos:string[]};
export default function EstimateDetails({type,id}:{type:'jobs'|'crm/leads';id:string}){
 const [estimate,setEstimate]=useState<Estimate>();
 const [message,setMessage]=useState('');
 const [large,setLarge]=useState(-1);
 async function load(){
   if(estimate||message==='Loading…')return;
   setMessage('Loading…');
   try{
     const res=await authFetch('/api/v1/'+type+'/'+id+'/construction-estimate');
     if(!res.ok)throw Error();
     const {data}=await res.json();
     setEstimate(data);
     setMessage(data?'':'No attached estimate.');
   }catch{setMessage('Could not load the estimate.');}
 }
 return <details onToggle={event=>{if(event.currentTarget.open)void load()}} style={{overflowWrap:'anywhere'}}>
  <summary style={{cursor:'pointer',fontWeight:700}}>Project details &amp; photos</summary>
  {message&&<p>{message}</p>}
  {estimate&&<div>
    <p>{estimate.propertyType} · {estimate.timeline||'Flexible timing'}</p>
    <p style={{whiteSpace:'pre-line'}}>{estimate.description}</p>
    <p>Work order {estimate.jobId}</p><p>Customer {estimate.customerId}</p>
    <p>{estimate.photos.length} private photos</p>
    {estimate.photos.map((src,i)=><button key={i} type="button" aria-label={'Toggle photo '+(i+1)} onClick={()=>setLarge(large===i?-1:i)} style={{padding:2,maxWidth:'100%'}}>
      <img src={src} alt={'Customer project '+(i+1)} style={{width:large===i?'100%':80,maxHeight:420,objectFit:'contain'}}/>
    </button>)}
  </div>}
 </details>
}
