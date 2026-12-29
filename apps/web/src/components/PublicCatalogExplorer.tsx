'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import catalog from '@/data/publicMarketplaceCatalog.json';

const labels: Record<string,string> = {service_pack:'Industry pack',connector:'Connector',extension:'Extension',theme:'Theme'};
export const itemTypeLabel = (type: string) => labels[type] || type;
export const industryLabel = (value: string) => value === 'hvac' ? 'HVAC' : value.replace(/_/g,' ').replace(/\b\w/g, letter => letter.toUpperCase());

export function PublicCatalogExplorer() {
  const [query, setQuery] = useState('');
  const [type, setType] = useState('all');
  const [industry, setIndustry] = useState('all');
  const industries = useMemo(() => Array.from(new Set(catalog.flatMap(item => item.industries))).filter(name=>name!=='all').sort(), []);
  const visible = useMemo(() => catalog.filter(item =>
    (type === 'all' || item.itemType === type) &&
    (industry === 'all' || item.industries.includes('all') || item.industries.includes(industry)) &&
    [item.name,item.description,item.category,...item.features,...item.industries].join(' ').toLowerCase().includes(query.trim().toLowerCase())
  ), [query,type,industry]);

  return <section aria-labelledby="catalog-heading">
    <h2 id="catalog-heading">Explore the catalog</h2>
    <div className="mp-filters">
      <label>Search catalog<input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search services, tools or features" /></label>
      <label>Type<select value={type} onChange={e=>setType(e.target.value)}><option value="all">All types</option>{Object.entries(labels).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
      <label>Industry<select value={industry} onChange={e=>setIndustry(e.target.value)}><option value="all">All industries</option>{industries.map(value=><option key={value} value={value}>{industryLabel(value)}</option>)}</select></label>
    </div>
    <p className="mp-count" aria-live="polite">{visible.length} catalog {visible.length === 1 ? 'item' : 'items'}</p>
    {visible.length ? <div className="mp-grid">{visible.map(item=><article className="mp-card" key={item.code}>
      <p className="mp-kicker">{itemTypeLabel(item.itemType)}</p>
      <h3><Link href={'/apps/'+item.code}>{item.name}</Link></h3>
      <p>{item.description}</p>
      <ul>{item.features.map(feature=><li key={feature}>{feature}</li>)}</ul>
      <Link className="mp-card-link" href={'/apps/'+item.code}>Explore details <span aria-hidden="true">→</span></Link>
    </article>)}</div> : <p className="mp-empty">No matching items. Try a different search or clear the filters.</p>}
    {(query || type !== 'all' || industry !== 'all') && <button className="mp-reset" type="button" onClick={()=>{setQuery('');setType('all');setIndustry('all')}}>Clear filters</button>}
  </section>;
}
