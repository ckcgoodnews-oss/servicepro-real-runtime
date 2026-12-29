'use client';
import {useRef,useState,type FormEvent} from 'react';
import {apiUrl} from '@/auth/session';
import {type Offering} from './catalog';

async function prepare(file:File){
 if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>12*1024*1024)throw Error();
 const photo=await createImageBitmap(file);
 try{
  const canvas=document.createElement('canvas');
  const ctx=canvas.getContext('2d');
  if(!ctx)throw Error();
  for(const max of [1440,1080,800,600,420]){
   const scale=Math.min(1,max/Math.max(photo.width,photo.height));
   canvas.width=Math.max(1,Math.round(photo.width*scale));
   canvas.height=Math.max(1,Math.round(photo.height*scale));
   ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
   ctx.drawImage(photo,0,0,canvas.width,canvas.height);
   const src=canvas.toDataURL('image/jpeg',.8);
   if(src.length<=300000)return src;
  }
  throw Error();
 }finally{photo.close();}
}

export default function Estimate({options,initial,endpoint}:{options:Offering[];initial:string;endpoint:string}){
 const [images,setImages]=useState<string[]>([]);
 const [property,setProperty]=useState('Residential');
 const [error,setError]=useState('');
 const [busy,setBusy]=useState('');
 const [receipt,setReceipt]=useState('');
 const key=useRef('');
 const lock=useRef(false);
 const picker=useRef<HTMLInputElement>(null);
 async function add(files:File[]){
  if(!files.length||lock.current)return;
  if(images.length+files.length>3){setError('Please choose up to three photos.');return;}
  lock.current=true;setBusy('Preparing photos…');setError('');
  try{
   const prepared=[];
   for(const file of files)prepared.push(await prepare(file));
   setImages([...images,...prepared]);
  }catch{setError('Please use JPG, PNG or WebP photos up to 12 MB each.');}
  finally{lock.current=false;setBusy('');}
 }
 async function send(e:FormEvent<HTMLFormElement>){
  e.preventDefault();
  if(lock.current)return;
  const data=Object.fromEntries(new FormData(e.currentTarget)) as Record<string,string>;
  if(!data.name.trim()||!data.serviceId||!/^1?\d{10}$/.test(data.phone.replace(/\D/g,''))||!/^[+() .0-9-]+$/.test(data.phone)){
    setError('Please enter your full name, a valid US phone number and the service needed.');return;
  }
  if(!e.currentTarget.reportValidity())return;
  lock.current=true;setBusy('Sending…');setError('');
  try{
   key.current ||= crypto.randomUUID();
   const res=await fetch(apiUrl(endpoint),{method:'POST',credentials:'omit',headers:{'content-type':'application/json'},
     body:JSON.stringify({...data,propertyType:property,images,submissionId:key.current})});
   const payload=await res.json();
   if(!res.ok||!payload.data?.requestId)throw Error();
   setReceipt(payload.data.requestId);setImages([]);
  }catch{setError('We could not confirm delivery. Please retry or call (317) 431-5301.');}
  finally{lock.current=false;setBusy('');}
 }
 if(receipt)return <section role="status"><h2>Request received</h2><p>Reference {receipt}</p></section>;
 return <section><form noValidate onSubmit={send} className="gwEstimate">
  {error&&<div role="alert">{error}</div>}
  <fieldset disabled={!!busy}>
    <label>Full Name *<input name="name" required autoComplete="name" maxLength={90} placeholder="John Smith"/></label>
    <label>Phone Number *<input name="phone" type="tel" required autoComplete="tel" maxLength={25} placeholder="(317) 555-0199"/></label>
    <label>Service Needed *<select name="serviceId" defaultValue={initial} required>
      <option value="">Select a service…</option>{options.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}
    </select></label>
    <div className="gwType">Property Type *<div>{['Residential','Commercial'].map(p=><button type="button" key={p} aria-pressed={property===p} onClick={()=>setProperty(p)}>{p}</button>)}</div></div>
    <label>Email (optional)<input name="email" type="email" autoComplete="email" maxLength={200} placeholder="you@example.com" pattern=".+@.+[.].+"/></label>
    <label>Project Timeline (optional)<select name="timeline"><option value="">Select a timeline…</option>
      {['As soon as possible','Within 1 month','1–3 months','3–6 months','Planning ahead'].map(t=><option key={t}>{t}</option>)}
    </select></label>
    <label className="wide">Project Description (optional)<textarea rows={3} name="message" maxLength={1200} placeholder="Briefly describe your project, approximate size or goals…"/></label>
    <div className="wide">Project Photos (optional, up to 3 images)
      <input type="file" aria-label="Project photos" ref={picker} multiple accept="image/jpeg,image/png,image/webp" style={{display:'none'}} onChange={e=>{void add(Array.from(e.target.files||[]));e.target.value=''}}/>
      <button className="drop" type="button" onClick={()=>picker.current?.click()} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();void add(Array.from(e.dataTransfer.files))}}>
        Click to upload or drag &amp; drop photos<br/>JPG, PNG or WebP · 12 MB per image
      </button>
      {images.map((src,i)=><button type="button" className="remove" key={i} onClick={()=>setImages(images.filter((_,n)=>n!==i))}><img src={src} alt={'Photo '+(i+1)}/> Remove</button>)}
      <div style={{fontWeight:400}}>Photos are shared privately with L &amp; G for your estimate.</div>
    </div>
    <button className="wide" type="submit">{busy||'Request My Free Estimate'}</button>
  </fieldset>
 </form></section>;
}
