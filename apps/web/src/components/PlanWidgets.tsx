'use client';
import {useState,useEffect} from 'react';
import {apiUrl,authFetch} from '@/auth/session';
import './plan-tools.css';
export function PublicTools({slug}:{slug:string}){
 const [data,set]=useState<any>(),[reply,note]=useState('');
 const url=apiUrl('/api/public/workspace-tools/'+encodeURIComponent(slug));
 useEffect(()=>{let active=true;set(null);note('');fetch(url,{credentials:'omit'}).then(r=>r.json()).then(x=>{if(active)set(x.data)}).catch(()=>{});return()=>{active=false}},[url]);
 if(!data)return null;
 return <section className="spAsk">
 {data.photos.length>0&&<><h2>Project gallery</h2><div>{data.photos.map((p:any,i:number)=><figure key={i}><img alt={p.label} loading="lazy" src={'data:image/jpeg;base64,'+p.image}/><figcaption>{p.label}</figcaption></figure>)}</div></>}
 {data.chat&&<><h2>Ask a question</h2><form onSubmit={async e=>{
 e.preventDefault();note('Looking up your question…');
 const question=new FormData(e.currentTarget).get('question');
 try{const r=await fetch(url,{method:'POST',headers:{'content-type':'application/json'},credentials:'omit',body:JSON.stringify({question})});const x=await r.json();note(x.data?.reply||'Please contact our office.')}catch{note('Please contact our office.')}}}>
 <label>Questions may be saved for review. Leave out personal information.<input name="question" maxLength={240} required/></label><button>Ask</button></form><p role="status">{reply}</p></>}
 </section>
}
export function SupportQueue(){
 const [rows,set]=useState<any[]>([]),[note,message]=useState('');
 const path='/api/v1/platform/tool-requests';
 function load(){authFetch(path).then(r=>r.json()).then(x=>{if(x.data)set(x.data);else message('Queue unavailable')}).catch(()=>message('Queue unavailable'))}
 useEffect(load,[]);
 return <details className="panel planQueue"><summary>Support and setup requests ({rows.length})</summary><p role="status">{note}</p><button onClick={load}>Refresh</button>
 {rows.map(r=><article key={r.id}><small>{r.tenant_id} · {r.kind}</small><h3>{r.payload.title}</h3><p>{r.payload.detail}</p>
 <form onSubmit={async e=>{e.preventDefault();const detail=new FormData(e.currentTarget).get('detail');const res=await authFetch(path,{method:'POST',body:JSON.stringify({id:r.id,tenant:r.tenant_id,detail})});message(res.ok?'Response saved.':'Unable to save.');load()}}>
 <label>Assignment or reply visible to the owner<input name="detail" maxLength={600} defaultValue={r.payload.response} required/></label><button>Save reply</button></form></article>)}</details>
}