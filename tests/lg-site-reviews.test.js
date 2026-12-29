const test=require('node:test');
const assert=require('node:assert/strict');
const {reviews}=require('../apps/api/src/routes/constructionReviews');
const factory=require('../apps/api/src/repositories/repositoryFactory');
test('L&G moderation and public review boundaries',async t=>{
 const tenantId='lgc_tenant', calls=[];
 const store={query:async (s,p)=>{calls.push([s,p]);return {rows:[{id:'1'}]}},transaction:fn=>fn(store)};
 const repositories={store,tenantSettings:{findPublicBySlug:async()=>({tenantId,branding:{publicPublished:true,constructionHomepage:true}})}};
 t.mock.method(factory,'getRepositoriesForTenant',key=>{assert.equal(key,tenantId);return repositories});
 async function run(body,admin=false,id=tenantId){
  const res={setHeader(){},end(){}};
  await reviews({body,method:body?'POST':'GET',context:{repositories,tenantId:id}},res,admin);
  return res.statusCode;
 }
 const body={name:'Demo',stars:1,text:'Synthetic feedback',consent:true,state:'published'};
 assert.equal(await run({...body,stars:6}),400);
 assert.equal(await run({...body,consent:false}),400);
 assert.equal(await run(body,true,'tenant_demo'),403);
 assert.equal(await run(body),201);
 assert.equal(JSON.parse(calls.at(-1)[1][2]).state,'pending');
 assert.equal(await run(null),200);
 assert.match(calls.at(-1)[0],/state'='published'/);
 assert.equal(await run({id:'1',state:'published'},true),200);
 assert.deepEqual(calls.at(-1)[1],[tenantId,'siteReview','published','1']);
 repositories.tenantSettings.findPublicBySlug=async()=>null;
 assert.equal(await run(null),404);
});
test('distinct L&G page destinations and titles',async()=>{
 const {metadata}=await import('../apps/web/marketplace-seo.mjs');
 const pages=['services','service-area','reviews','write-review','process','gallery'];
 const titles=pages.map(p=>{
  const url=new URL('https://www.aardvark-enterprises.net/marketplace/construction/'+p+'/?business=lgc');
  const data={design:'greenwood',companyName:'L & G Construction',services:[]};
  const info=metadata(url,data);
  assert.equal(info.canonical,url.href);
  if(p.includes('review')){url.searchParams.set('business','other');assert.equal(metadata(url,data),null)}
  return info.title;
 });
 assert.equal(new Set(titles).size,pages.length);
});
