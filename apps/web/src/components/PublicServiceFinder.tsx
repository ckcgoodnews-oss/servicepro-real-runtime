'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { apiUrl } from '@/auth/session';

type Provider = {slug:string; companyName:string; description:string; serviceArea:string; postalCodes:string[]; services:string[]};
export function PublicServiceFinder() {
  const [providers,setProviders]=useState<Provider[]>([]);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState(false);
  const [query,setQuery]=useState('');
  const [location,setLocation]=useState('');
  const [attempt,setAttempt]=useState(0);
  useEffect(()=>{
    const controller=new AbortController();
    setLoading(true);setError(false);
    fetch(apiUrl('/api/public/marketplace/providers'),{signal:controller.signal,cache:'no-store'})
      .then(async response=>{if(!response.ok)throw new Error('Unavailable');const body=await response.json();if(!Array.isArray(body.data))throw new Error('Invalid response');setProviders(body.data)})
      .catch(()=>{if(!controller.signal.aborted){setProviders([]);setError(true)}})
      .finally(()=>{if(!controller.signal.aborted)setLoading(false)});
    return ()=>controller.abort();
  },[attempt]);
  const visible=useMemo(()=>{
    const service=query.trim().toLowerCase(), area=location.trim().toLowerCase();
    return providers.filter(provider=>(!service || [provider.companyName,provider.description,...provider.services].join(' ').toLowerCase().includes(service)) &&
      (!area || provider.serviceArea.toLowerCase().includes(area) || provider.postalCodes.includes(area)));
  },[providers,query,location]);
  return <section aria-labelledby="providers-heading">
    <h2 id="providers-heading">Search participating service businesses</h2>
    <div className="mp-filters mp-filters-two">
      <label>What service do you need?<input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Plumbing, HVAC, repair…" /></label>
      <label>City or ZIP code<input value={location} onChange={e=>setLocation(e.target.value)} placeholder="City or ZIP" /></label>
    </div>
    {loading ? <p role="status" className="mp-empty">Loading participating businesses…</p> :
     error ? <div className="mp-empty"><p>The service finder is temporarily unavailable.</p><button type="button" className="button" onClick={()=>setAttempt(value=>value+1)}>Try again</button></div> :
     <><p className="mp-count" role="status">{visible.length} matching {visible.length===1?'business':'businesses'}</p>
     {visible.length ? <div className="mp-grid">{visible.map(provider=><article className="mp-card" key={provider.slug}>
       <p className="mp-kicker">Participating provider</p><h3>{provider.companyName}</h3>
       {provider.serviceArea && <p><strong>Service area:</strong> {provider.serviceArea}</p>}
       {provider.description && <p>{provider.description}</p>}
       {provider.services.length>0 && <ul>{provider.services.map(service=><li key={service}>{service}</li>)}</ul>}
       <Link className="button" href={'/p/?business='+encodeURIComponent(provider.slug)+'&source=marketplace&campaign=public-directory'}>View services and request a quote</Link>
     </article>)}</div> : <div className="mp-empty"><h3>{providers.length?'No businesses match your search':'No participating businesses are listed yet'}</h3><p>{providers.length?'Try another service or location.':'We are building the directory. Service businesses can request inclusion after publishing their storefront.'}</p>{providers.length>0&&<button type="button" className="mp-reset" onClick={()=>{setQuery('');setLocation('')}}>Clear search</button>}</div>}</>}
    <p className="mp-count">Listings are independent service businesses. Confirm coverage, pricing and any licensing or insurance requirements with the provider before hiring.</p>
  </section>;
}
