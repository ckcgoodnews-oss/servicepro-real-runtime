'use client';
import {useEffect,useState,FormEvent} from 'react';
import {authFetch} from '@/auth/session';
import '@/components/plan-tools.css';

const forms:Record<string,string[]>={
 publicAnswer:['Publish public Q&A','Question','Approved answer visible to visitors'],
 staffAnswer:['Employee knowledge','Question','Employee-only answer'],
 repeat:['Schedule repeat visits','Series name',''],
 route:['Order stops','Route name','One stop per line, name, latitude, longitude. Starts at the first stop and chooses the closest next stop by straight-line distance.'],
 vehicle:['Fleet register','Vehicle or asset ID','Driver, mileage and maintenance notes'],
 expense:['Record job cost','Cost description','Cost in USD'],
 photo:['Publish gallery photo','Photo caption',''],
 location:['Add business location','Location name','Address'],
 brand:['Storefront branding','Change reference',''],
 support:['Priority support','Subject','Describe your issue'],
 manager:['Request an account manager','Contact name','Preferred contact method'],
 onboarding:['Personalized onboarding','Contact name','Training needs and preferred times'],
 integration:['Custom AI integration request','Provider name','Describe the workflow. Do not include credentials or customer data.'],
 domain:['Custom domain request','Domain name','Published storefront slug'],
 extension:['Marketplace extension request','Extension name','Describe your configuration needs']
};
const requests=['manager','support','onboarding','domain','integration','extension'];
const fields=['title','status','customer','created_at'];
async function api(body?:object){
 const r=await authFetch('/api/v1/workspace-tools',body?{method:'POST',body:JSON.stringify(body)}:{});
 const x=await r.json();if(!r.ok)throw Error(x.error?.message||'Unable to complete this action.');return x.data;
}
function csv(rows:any[],keys:string[]){
 const cell=(v:unknown)=>'"'+String(v??'').replace(/^([\s]*[=+@-])/,"'$1").replace(/"/g,'""')+'"';
 const a=document.createElement('a');
 const url=URL.createObjectURL(new Blob([[keys,...rows.map(r=>keys.map(k=>r[k]))].map(row=>row.map(cell).join(',')).join('\r\n')],{type:'text/csv'}));
 a.href=url;a.download='servicepro.csv';a.click();URL.revokeObjectURL(url);
}
async function image(file:File){
 if(!file?.size||file.size>10000000)throw Error('Choose a photo up to 10 MB.');
 const img=await createImageBitmap(file),canvas=document.createElement('canvas'),scale=Math.min(1,800/Math.max(img.width,img.height));
 canvas.width=img.width*scale;canvas.height=img.height*scale;
 canvas.getContext('2d')!.drawImage(img,0,0,canvas.width,canvas.height);img.close();
 return canvas.toDataURL('image/jpeg',.66);
}
export default function PlanTools(){
 const [data,set]=useState<any>(),[msg,note]=useState(''),[kind,pick]=useState(''),[query,search]=useState(''),[cols,choose]=useState(fields),[busy,lock]=useState(false);
 useEffect(()=>{let active=true;const reload=()=>window.location.reload();window.addEventListener('servicepro:workspace',reload);api().then(x=>{if(active)set(x)}).catch(e=>note(e.message));return()=>{active=false;window.removeEventListener('servicepro:workspace',reload)}},[]);
 async function run(input:any,form?:HTMLFormElement){
   if(busy)return;lock(true);note('');
   try{
     if(input.kind==='photo'&&!input.remove)input.image=await image(input.file);
     delete input.file;
     const response=await api({...input,workspace:data.workspace});
     note(response.reply||(requests.includes(input.kind)?'Request sent to the ServicePro administrator queue.':'Saved.'));
     form?.reset();set(await api());
   }catch(e){note((e as Error).message)}finally{lock(false)}
 }
 function submit(e:FormEvent<HTMLFormElement>){
   e.preventDefault();const f=new FormData(e.currentTarget);
   run({...Object.fromEntries(f),kind,days:Number(f.get('days')),count:Number(f.get('count')),hide:f.has('hide')},e.currentTarget);
 }
 if(!data)return <section className="panel"><h1>Plan tools</h1><p role="status">{msg||'Loading your workspace…'}</p><a href="/settings/upgrade/">Workspace pricing</a></section>;
 const {jobs,visits,allowed,records,ledger,performance,plan}=data;
 const filtered=jobs.filter((j:any)=>[j.title,j.customer,j.status].join(' ').toLowerCase().includes(query.toLowerCase()));
 const total=(arr:any[],key:string)=>arr.reduce((n,x)=>n+Math.round(Number(x[key])*100),0);
 const money=(v:number)=>(v/100).toLocaleString('en-US',{style:'currency',currency:'USD'});
 const actions=allowed.filter((k:string)=>forms[k]);
 return <main className="planTools">
 <header><small>ServicePro · {plan}</small><h1>Plan tools</h1><p>Only tools available to your workspace and role appear here.</p></header>
 <div role="status">{msg}</div>
 {plan!=='starter'&&<p><a href="/approve-estimates/">Customer estimate approvals</a> · Send this page and your company ID to customers with portal accounts.</p>}
 {data.staff&&<form className="panel" onSubmit={e=>{e.preventDefault();run({kind:'ask',title:new FormData(e.currentTarget).get('question')})}}>
 <h2>Ask your company</h2><label>Search approved answers<input name="question" required maxLength={240}/></label><button>Ask</button></form>}
 {actions.length>0&&<section className="panel"><h2>Manage your services</h2>
 <label>Choose a tool<select value={kind} onChange={e=>{pick(e.target.value);note('')}}><option value="">Select a tool</option>{actions.map((k:string)=><option key={k} value={k}>{forms[k][0]}</option>)}</select></label>
 {kind&&<form key={kind} onSubmit={submit}>
 <label>{forms[kind][1]}<input name="title" required maxLength={240}/></label>
 {forms[kind][2]&&<label>{forms[kind][2]}<textarea name="detail" required rows={3} maxLength={1800}/></label>}
 {kind==='repeat'&&<><label>Original visit<select name="visit" required>{visits.map((a:any)=><option key={a.id} value={a.id}>{a.title} · {new Date(a.start_time).toLocaleString()}</option>)}</select></label>
 <label>Interval in days (fixed UTC time)<select name="days">{[7,14,28].map(d=><option key={d}>{d}</option>)}</select></label><label>New visits<input name="count" type="number" defaultValue="2" min="1" max="12" required/></label></>}
 {kind==='expense'&&<label>Job<select name="job" required>{jobs.map((a:any)=><option key={a.id} value={a.id}>{a.title}</option>)}</select></label>}
 {kind==='photo'&&<><label>Service<select name="service" required>{data.services.map((a:any)=><option key={a.id} value={a.id}>{a.name}</option>)}</select></label><label>Photo for your public gallery<input type="file" name="file" accept="image/jpeg,image/png,image/webp" required/></label></>}
 {kind==='brand'&&<label><input type="checkbox" name="hide"/> Hide the ServicePro footer on your storefront</label>}
 <button disabled={busy}>{requests.includes(kind)?'Send request':kind==='photo'||kind==='publicAnswer'?'Publish publicly':kind==='repeat'?'Schedule visits':'Save'}</button>
 </form>}
 {records.filter((r:any)=>r.kind===kind||['unanswered','followup'].includes(r.kind)&&!r.payload.done).map((r:any)=><article key={r.id}>
 <small>{forms[r.kind]?.[0]||r.kind}</small><h3>{r.payload.title}</h3><p>{r.payload.result||r.payload.detail}</p><b>{r.payload.response}</b>
 {!requests.includes(r.kind)&&<button disabled={busy} onClick={()=>{if(r.kind==='followup'||confirm('Remove this entry?'))run({kind:r.kind,remove:r.id})}}>{r.kind==='followup'?'Mark complete':'Remove'}</button>}</article>)}
 </section>}
 <section className="panel"><h2>Field visits</h2>{!visits.length&&<p>No assigned visits found.</p>}
 {visits.map((v:any)=><article key={v.id}><b>{v.title} · {v.status}</b><p>{new Date(v.start_time).toLocaleString()} · {v.name}</p>
 {['scheduled','in_progress'].includes(v.status)&&<button disabled={busy} onClick={()=>run({kind:'visit',id:v.id,status:v.status==='scheduled'?'in_progress':'completed'})}>{v.status==='scheduled'?'Start visit':'Complete visit'}</button>}</article>)}</section>
 {data.owner&&<section className="panel"><h2>Service history</h2><label>Search the latest 500 jobs by customer, title or status<input type="search" value={query} onChange={e=>search(e.target.value)}/></label>
 {plan==='enterprise'&&<><h3>Custom job report</h3>{fields.map(k=><label key={k}><input type="checkbox" checked={cols.includes(k)} onChange={()=>choose(cols.includes(k)?cols.filter(x=>x!==k):[...cols,k])}/>{k}</label>)}<button disabled={!cols.length} onClick={()=>csv(filtered,cols)}>Download filtered report</button>
 {allowed.includes('expense')&&<button onClick={()=>csv(ledger,['id','job_id','total','paid_amount','status','created_at'])}>Export latest 500 invoices for accounting</button>}</>}
 {filtered.map((j:any)=>{
 const revenue=total(ledger.filter((i:any)=>i.job_id===j.id&& !['draft','void','cancelled'].includes(i.status)),'total');
 const cost=total(records.filter((r:any)=>r.kind==='expense'&&r.payload.job===j.id).map((r:any)=>r.payload),'detail');
 return <article key={j.id}><b>{j.customer} · {j.title}</b><p>{j.status} · {new Date(j.created_at).toLocaleDateString()}</p>
 {allowed.includes('expense')&&<small>Invoiced {money(revenue)} · Costs {money(cost)} · Estimated profit {money(revenue-cost)} (recent records only)</small>}</article>})}</section>}
 {performance.length>0&&<section className="panel"><h2>Technician performance</h2>{performance.map((v:any,i:number)=><p key={i}>{v.name} · {v.completed} of {v.visits} visits completed</p>)}</section>}
 {plan==='enterprise'&&<a href="/organization/">Manage locations</a>} <a href="/profile/">Profile and security</a>
 </main>
}
