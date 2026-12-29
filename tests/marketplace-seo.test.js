const test = require('node:test');
const assert = require('node:assert/strict');
const {defaultMarketplaceItems}=require('../apps/api/src/data/serviceMarketplaceCatalog');
const {setup,research}=require('../apps/api/src/services/marketplaceSeo');
const {createServiceMarketplaceRepository}=require('../apps/api/src/repositories/serviceMarketplaceRepository');
const items=defaultMarketplaceItems();
test('every catalog service gets specific searches, including on reinstall',()=>{
  let state={serviceMarketplaceItems:items};
  const repo=createServiceMarketplaceRepository({type:'json',read:()=>state,write:s=>{state=s}});
  for(const pack of items){
    const installed=repo.install('tenant-a',{itemId:pack.id});
    if(pack.itemType!=='service_pack'){assert.deepEqual(setup(pack),{});continue;}
    const topics=installed.configuration.seo.services;
    assert.deepEqual(topics.map(t=>t.name),pack.features);
    assert.equal(new Set(topics.map(t=>t.keywords[0])).size,pack.features.length);
    assert.ok(topics.every(t=>t.keywords.length>=2));
    assert.deepEqual(research({...pack,features:[...pack.features].reverse()}).map(t=>t.keywords),topics.map(t=>t.keywords).reverse());
    installed.configuration.other=true;
    assert.ok(repo.install('tenant-a',{itemId:pack.id}).configuration.other);
  }
  assert.equal(repo.listInstallations('tenant-b').length,0);
});
test('service, location, canonical, and structured data use only the requested public business',async()=>{
 const {metadata}=await import('../apps/web/marketplace-seo.mjs');
 const site={companyName:'North',area:'Richmond',services:[{id:'1',trade:5,name:'Roofing',seoTitle:'Roof repairs',description:'Plan a roof repair.'}]};
 const url=new URL('https://www.aardvark-enterprises.net/marketplace/construction/roofing/?business=north&item=1&utm_source=foo');
 const data=metadata(url,site);
 assert.equal(data.title,'Roof repairs in Richmond | North');
 assert.equal(data.schema.serviceType,'Roofing');
 assert.equal(data.canonical,url.href.split('&utm')[0]);
 assert.equal(metadata(new URL(url.href.replace('roofing','painting')),site),null);
 assert.equal(metadata(url,{...site,services:[]}),null);
 assert.equal(metadata(new URL('https://example.com/marketplace/construction/quote/?business=north'),site),null);
 const other=metadata(new URL('https://example.com/p/?business=south&service=2'),{companyName:'South',serviceArea:'Austin',services:[{id:'2',name:'Oil change'}]});
 assert.equal(other.title,'Oil change in Austin | South');
 assert.doesNotMatch(JSON.stringify(other),/North|Roof|Richmond/);
});
test('unpublished or missing business pages stay out of search',async()=>{
 const worker=(await import('../apps/web/marketplace-seo.mjs')).default;
 const response=await worker.fetch(new Request('https://example.com/marketplace/construction/'),{ASSETS:{fetch:()=>new Response('demo',{headers:{'Content-Type':'text/html'}})}});
 assert.match(response.headers.get('X-Robots-Tag'),/noindex/);
});
