'use client';
import {useState} from 'react';

type Topic = {code:string;name:string;industry:string;keywords:string[]};
type Page = {id:string;code:string;name:string;seoTitle?:string;description?:string;benefits?:string};
export function ServiceSearch({pages,topics,area,onTitle}:{
  pages:Page[];topics:Topic[];area:string;onTitle:(id:string,title:string)=>void;
}) {
  const [choice,setChoice]=useState('');
  const [query,setQuery]=useState('');
  const page=pages.find(p=>p.id===choice) || pages[0];
  if(!page)return null;
  const topic=topics.find(t=>t.code===page.code && t.name===page.name)
    || topics.find(t=>t.name===page.name);
  const terms=[...new Set([page.name,...(topic?.keywords || [page.name+' estimate',page.name+' company']),...(page.benefits || '').split('\n')].map(v=>v.trim()).filter(Boolean))];
  const place=area.trim() || 'near me';
  const phrase=(query.trim() || page.seoTitle || topic?.keywords?.[0] || page.name)+' '+place;
  return <section className="storefront-starter-pack" aria-label="Service SEO">
    <div style={{display:'grid',gap:12,width:'100%',maxWidth:820}}>
      <h3>Local search by service</h3>
      <p>Choose a page to research nearby providers. Only the search phrase and area go to Google when you open results.</p>
      <label>Service to research
        <select value={page.id} onChange={e=>{setChoice(e.target.value);setQuery('')}}>
          {pages.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </label>
      <div style={{display:'flex',flexWrap:'wrap',gap:8}}>
        {terms.map(t=><button type="button" key={t} className="button button-small" onClick={()=>setQuery(t)}>{t}</button>)}
      </div>
      <label>Search phrase<input type="search" value={query} placeholder={page.seoTitle || topic?.keywords?.[0] || page.name} onChange={e=>setQuery(e.target.value)}/></label>
      <a href={'https://www.google.com/search?q='+encodeURIComponent(phrase)} target="_blank" rel="noreferrer">Search Google for “{phrase}” ↗</a>
      {page.id.startsWith('starter:') ? <p>Create this page to edit its search title.</p> : <>
        <label>SEO title for {page.name}
          <input maxLength={90} value={page.seoTitle || ''} placeholder={page.name} onChange={e=>onTitle(page.id,e.target.value)}/>
        </label>
        <small>The location and company name are added automatically. Edit public marketing text below to change the description. Save to apply.</small>
        <div style={{padding:16,background:'#fff',border:'1px solid #cbd5e1',borderRadius:10,color:'#334155'}}>
          <strong style={{color:'#1e40af'}}>{page.seoTitle || page.name}{area ? ' in '+area.split(',')[0] : ''}</strong>
          <p>{page.description}</p>
        </div>
      </>}
    </div>
  </section>;
}
