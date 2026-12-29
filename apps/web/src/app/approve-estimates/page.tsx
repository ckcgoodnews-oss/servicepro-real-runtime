'use client';
import {useState,FormEvent} from 'react';
import {apiUrl} from '@/auth/session';
import '@/components/plan-tools.css';

export default function Approvals(){
 const [rows,set]=useState<any[]>([]),[session,save]=useState<{tenant:string;token:string}>(),[msg,note]=useState('');
 async function call(tenant:string,path:string,token:string,body?:object){
   const r=await fetch(apiUrl('/portal/'+path),{method:body?'POST':'GET',cache:'no-store',headers:{'content-type':'application/json','x-tenant-id':tenant,...(token?{authorization:'Bearer '+token}:{})},body:body?JSON.stringify(body):undefined});
   if(!r.ok)throw Error();return (await r.json()).data;
 }
 async function login(e:FormEvent<HTMLFormElement>){
   e.preventDefault();const f=new FormData(e.currentTarget);const tenant=String(f.get('tenant')).trim();
   try{
     const {accessToken:token}=await call(tenant,'login','',{email:f.get('email'),password:f.get('password')});
     const data=await call(tenant,'api/estimates',token);
     save({tenant,token});set(data.filter((r:any)=>['sent','approved'].includes(r.status)));note('');
   }catch{note('Check your company ID and portal credentials or contact the company.')}
 }
 return <main className="planTools"><h1>Review your estimates</h1><p role="status">{msg}</p>
 {!session?<form className="panel" onSubmit={login}><label>Company ID<input name="tenant" required/></label><label>Portal email<input type="email" name="email" required/></label><label>Password<input type="password" name="password" required/></label><button>Sign in</button></form>:<>
 <button onClick={()=>{save(undefined);set([]);note('')}}>Sign out</button>
 {!rows.length&&<p>No estimates to review.</p>}
 {rows.map(r=><section className="panel" key={r.id}><h2>Estimate {r.id.slice(0,8)}</h2>
 {r.lines?.map((l:any,i:number)=><p key={i}>{l.name} {l.description} · {l.quantity} × ${l.unitPrice}</p>)}<b>Total ${r.total}</b>
 {r.status==='approved'?<p>Approved</p>:<button onClick={async()=>{
 if(!confirm('Approve this estimate for $'+r.total+'?'))return;
 try{await call(session.tenant,'api/estimates/'+r.id+'/approve',session.token,{version:r.updatedAt,total:r.total,confirm:true});
 set(rows.map(i=>i.id===r.id?{...i,status:'approved'}:i));note('Estimate approved.')}catch{note('Unable to approve. Sign in again to check for changes.')}
 }}>Approve estimate</button>}</section>)}</>}
 </main>
}
