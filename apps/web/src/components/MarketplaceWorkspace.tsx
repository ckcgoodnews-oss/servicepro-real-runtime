'use client';
import {useEffect,useRef,useState} from 'react';
import {apiUrl,authFetch,readSession,tenantId} from '@/auth/session';
import {type Item,Header,Footer,Art,Demo,catalog,title,isPack,keyOf,trial,contact} from './Aardvark';

const categories=['All industries','Home services','Field operations','Commercial trades','Professional services','Add-on modules'];
function group(i:Item){
 if(!isPack(i))return 5;
 const k=keyOf(i);
 if(['home-inspection','property-maintenance','locksmith-security','restoration'].includes(k))return 4;
 if(['construction','roofing','electrical','commercial-cleaning','flooring','solar','fencing','painting'].includes(k))return 3;
 if(['landscape','moving','irrigation','snow-removal','junk-removal','tree-care','pressure-washing','septic'].includes(k))return 2;
 return 1;
}
const modules=['CRM','Scheduling','Dispatch','Invoicing','Client portal','AI tools'];
const plans=['Starter','Professional','Enterprise'];
const types:Record<string,string>={service_pack:'Service packs',connector:'Connectors',extension:'Extensions',theme:'Themes'};
function included(i:Item){
 if(isPack(i))return modules;
 if(i.itemType==='connector')return ['Invoicing'];
 return i.itemType==='theme'?['CRM']:['CRM','Client portal','Scheduling'];
}
function minPlan(i:Item,index:number){return index===5?2:(!isPack(i)||index===2||index===4)?1:0}
function urlState(){return Object.fromEntries(new URLSearchParams(window.location.search))}
const typeLabels=['New workspace','Existing workspace'];
async function request(path:string,init:RequestInit={}){
 const r=await authFetch('/api/v1/'+path,init);
 if(r.status===204)return;
 const body=await r.json();
 if(!r.ok)throw new Error(body.error?.message || 'Unable to update this workspace.');
 return body.data;
}
type Install={id:string;itemId:string;status:string};
export function MarketplaceWorkspace(){
 const [items,update]=useState<Item[]>(catalog),[state,set]=useState<Record<string,string>>({});
 const [rows,save]=useState<Install[]>([]),[workspace,identify]=useState(''),[busy,wait]=useState(false),[status,notify]=useState(''),[error,warn]=useState('');
 const dialog=useRef<HTMLDialogElement>(null);
 useEffect(()=>{
   const read=()=>set(urlState());read();window.addEventListener('popstate',read);
   const c=new AbortController();
   async function load(){
    try{
     const r=await fetch(apiUrl('/api/public/blueprints'),{signal:c.signal});
     if(!r.ok)throw Error();
     const publicItems:Item[]=(await r.json()).data;
     update(publicItems);
     if(!readSession())return;
     const access=await request('access/modules');
     if(!access?.platformAdmin || c.signal.aborted)return;
     const current=tenantId();
     const [admin,installed]=await Promise.all([request('app-marketplace'),request('app-marketplace/installations')]);
     if(c.signal.aborted||current!==tenantId())return;
     update(publicItems.map(i=>({...i,id:admin.find((a:Item)=>a.code===i.code)?.id})));
     save(installed);identify(current);
    }catch{if(!c.signal.aborted)warn('Showing the public catalog. Sign in again to refresh workspace controls.')}
   }
   void load();return ()=>{c.abort();window.removeEventListener('popstate',read)};
 },[]);
 function change(patch:Record<string,string>,push=false){
   const next={...state,...patch};
   for(const k in next)if(!next[k])delete next[k];
   const params=new URLSearchParams(next).toString();
   window.history[push?'pushState':'replaceState'](null,'',location.pathname+(params?'?'+params:''));
   set(next);notify('');
 }
 const reset=()=>{set({});history.replaceState(null,'',location.pathname);notify('')};
 const selected=items.find(i=>i.code===state.preview);
 useEffect(()=>{if(selected)dialog.current?.showModal();else dialog.current?.close()},[selected?.code]);
 const installed=(item:Item)=>rows.find(r=>r.status==='active'&&r.itemId===item.id);
 const industries=Array.from(new Set(items.flatMap(i=>isPack(i)?[keyOf(i)]:[]))).sort((a,b)=>a.localeCompare(b));
 const visible=items.filter(i=>{
  const search=[title(i),i.code,i.description,i.itemType,...i.features,...i.industries,...included(i)].join(' ').toLowerCase();
  if(!(state.q||'').trim().toLowerCase().split(/\s+/).every(word=>search.includes(word)))return false;
  if(state.category && group(i)!==+state.category)return false;
  if(state.industry && keyOf(i)!==state.industry)return false;
  if(state.kind && !(state.kind==='installed'?installed(i):state.kind===i.itemType))return false;
  const idx=modules.findIndex(m=>m.toLowerCase()===state.module);
  if(state.module && !included(i).includes(modules[idx]))return false;
  if(state.plan && plans.findIndex(p=>p.toLowerCase()===state.plan)<minPlan(i,idx))return false;
  return state.deploy!=='new'||isPack(i);
 }).sort((a,b)=>state.sort==='popular'?(a.rank??9999)-(b.rank??9999)||a.name.localeCompare(b.name):
   state.sort==='newest'?String(b.createdAt).localeCompare(String(a.createdAt)):catalog.findIndex(t=>t.code===a.code)-catalog.findIndex(t=>t.code===b.code));
 async function install(i:Item){
   if(busy||!workspace||!i.id)return;
   if(tenantId()!==workspace){notify('Your active workspace changed. Reload before installing.');return}
   const current=installed(i);
   if(current&&!window.confirm('Remove '+i.name+' from '+workspace+'? A linked storefront may become unavailable.'))return;
   wait(true);
   try{
    if(current){
     await request('app-marketplace/installations/'+current.id,{method:'DELETE'});
     save(v=>v.filter(x=>x.id!==current.id));notify(i.name+' removed.');
    }else{
     const row=await request('app-marketplace/installations',{method:'POST',body:JSON.stringify({itemId:i.id})});
     save(v=>[row,...v]);notify(i.name+' installed in '+workspace+'.');
    }
   }catch(e){notify(e instanceof Error?e.message:'Installation failed.')}finally{wait(false)}
 }
 function filter(key:string,label:string,options:string[],values=options.map(s=>s.toLowerCase())){
  return <label>{label}<select value={state[key]||''} onChange={e=>change({[key]:e.target.value})}><option value="">{key==='industry'?'All service industries':'All'}</option>{options.map((o,i)=><option key={o} value={values[i]}>{o}</option>)}</select></label>
 }
 function useItem(i:Item,detail=false){
   if(workspace&&i.id)return <button className="aeBtn" type="button" disabled={busy} onClick={()=>void install(i)}>{busy?'Working…':installed(i)?'Uninstall':isPack(i)?'Deploy this CRM':'Install'}</button>;
   return <a className="aeBtn" href={isPack(i)?trial(i):contact+'?subject='+encodeURIComponent(i.name)}>{isPack(i)?detail?'Deploy this CRM →':'Use template':'Request access'}</a>
 }
 return <div className="ae"><Header/><main id="main-content" tabIndex={-1}>
  <section className="aeMarketHead"><div className="aeWrap"><div className="aeKicker">ServicePro marketplace</div>
  <h1>Find your industry CRM</h1><p>Preview the workflow. Choose a template. Make it yours.</p>
  <label className="aeSearch"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>
  <input type="search" placeholder="Search industries, workflows or modules" aria-label="Search marketplace" value={state.q||''} onChange={e=>change({q:e.target.value})}/></label>
  <div className="aeChips">{categories.map((v,n)=><button key={v} aria-pressed={+(state.category||0)===n} onClick={()=>change({category:n?String(n):'',industry:'',kind:''})}>{v}</button>)}</div>
  </div></section>
  <div className="aeWrap aeResults">
  {workspace&&<p>Managing <b>{workspace}</b> · <a href="/dashboard/">Switch workspace</a> · <a href="/storefront-builder/">Customize storefront</a></p>}
  <div className="aeFilters">
   {filter('industry','Industry',industries.map(k=>title(items.find(i=>keyOf(i)===k)!)),industries)}
   {filter('module','Module',modules)}{filter('plan','Plan guide',plans)}
   {filter('deploy','Deployment',typeLabels,['new','existing'])}
   {filter('kind','Item type',[...Object.values(types),...(workspace?['Installed']:[])],[...Object.keys(types),'installed'])}
   <button onClick={reset}>Clear filters</button>
  </div>
  <div className="aeRow"><b aria-live="polite">{visible.length} {visible.length===1?'result':'results'}</b><select aria-label="Sort results" value={state.sort||'featured'} onChange={e=>change({sort:e.target.value})}><option value="featured">Featured</option><option value="popular">Most popular</option><option value="newest">Newest</option></select></div>
  {error&&<p role="alert">{error}</p>}{!selected&&<p role="status">{status}</p>}
  <div className="aeCards">{visible.map((i,n)=><article key={i.code} className="aeCard" onClick={e=>{if(!(e.target as HTMLElement).closest('a,button'))change({preview:i.code},true)}}>
    <Art item={i} priority={n<3}/><div><h2>{title(i)} {installed(i)&&<small>Installed</small>}</h2><p>{i.description}</p>
    <div className="aeTags">{i.features.slice(0,3).map(f=><span key={f}>{f}</span>)}</div>
    <div className="aeActions"><button type="button" className="aeBtn pale" aria-label={'Live preview of '+i.name} onClick={()=>change({preview:i.code},true)}>Live preview</button>{useItem(i)}</div></div>
  </article>)}</div>
  {!visible.length&&<div className="aeEmpty"><h2>Don’t see your industry?</h2><p>Start with a blank workspace and add the services you offer.</p><a className="aeBtn" href="/start-free/?industry=other&source=custom">Build a custom CRM →</a></div>}
  </div>
  <dialog ref={dialog} aria-labelledby="ae-detail" onCancel={e=>{e.preventDefault();change({preview:''})}} onClick={e=>{if(e.target===dialog.current)change({preview:''})}}>
  {selected&&<div className="aeDrawer" key={selected.code}><div className="aeRow"><span className="aeKicker">{types[selected.itemType]}</span><button type="button" autoFocus aria-label="Close preview" onClick={()=>change({preview:''})}>×</button></div>
  <h2 id="ae-detail">{selected.name}</h2><p>{selected.description}</p>
  <Demo item={selected}/>{!isPack(selected)&&<p>Every service industry</p>}<h3>Included capabilities</h3><ul>{selected.features.map(f=><li key={f}>{f}</li>)}</ul>
  <h3>Modules &amp; plans</h3><p>Suggested plans for this preview. Confirm module access with sales. Generative AI is disabled. <a href="/#compare">Compare features</a></p>{included(selected).map(m=><div key={m} className="aeRow"><span>{m}</span><span>{plans[minPlan(selected,modules.indexOf(m))]}</span></div>)}
  <h3>Workflow & automation</h3><p>{isPack(selected)?'Schedule work from customer records. Add Customer Communications for appointment reminders and follow-ups. New workspaces start with a Professional trial.':'Install in an existing workspace through your platform administrator. Automation depends on your connected services.'}</p>
  {selected.code==='pack-construction'&&<a href="/marketplace/construction/">Preview construction website →</a>}
  <p role="status">{status}</p><div className="aeActions">{useItem(selected,true)}{workspace?<a href="/storefront-builder/">Customize site</a>:<a href="/login/">Existing workspace? Sign in</a>}</div>
  {workspace&&<small>Active workspace · {workspace}</small>}</div>}
  </dialog>
 </main><Footer/></div>
}