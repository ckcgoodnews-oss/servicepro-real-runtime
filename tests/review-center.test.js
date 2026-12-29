const test=require('node:test');
const assert=require('node:assert/strict');
const {reviews,record,links,google}=require('../apps/api/src/routes/constructionReviews');
const factory=require('../apps/api/src/repositories/repositoryFactory');
const sample={name:'Example',text:'Synthetic test feedback',stars:1,date:'2024-01-01',source:'Previous site'};
function fixture(){
 const writes=[],calls=[];
 const store={type:'json',read:()=>({}),query:async (s,p)=>{
  calls.push([s,p]);
  if(s.startsWith('INSERT')){
   const payload=JSON.parse(p[2]);
   if(writes.some(r=>r.tenant===p[0]&&r.text===payload.text))return {rows:[]};
   writes.push({...payload,tenant:p[0]});return {rows:[{}]};
  }
  return {rows:[]};
 }};
 store.transaction=fn=>fn(store);
 const site={tenantId:'alpha',companyName:'Example',branding:{publicPublished:true,publicSlug:'alpha'}};
 const repositories={store,tenantSettings:{get:async()=>site,findPublicBySlug:async()=>site}};
 async function run(body,admin=true,tenantId='alpha',page=1){
   const res={setHeader(){},end(v){this.json=JSON.parse(v)}};
   await reviews({body,method:body?'POST':'GET',url:admin?'/api/v1/tenant/review-center':'/api/public/reviews/alpha',context:{repositories,tenantId,userId:'tester'}},res,admin,admin?'':'alpha',page);
   return res;
 }
 return {run,calls,writes,repositories,site};
}
test('profile links allow only official destinations',()=>{
 const input={instagram:'https://www.instagram.com/example/',facebook:'https://www.facebook.com/example/reviews/',yelp:'https://www.yelp.com/biz/example'};
 assert.deepEqual(links(input),input);
 for(const google of ['javascript:alert(1)','https://google.com.example.org/','https://www.google.com/url?q=elsewhere','https://example.org@google.com'])assert.throws(()=>links({google}));
});
test('import retains low ratings, author, date and source, never imports published flags',()=>{
 assert.deepEqual(record({...sample,state:'published',featured:true},true),{...sample,state:'pending',featured:false});
 for(const item of [{stars:0},{date:'2024-02-31'},{source:'Google'},{stars:1.5}])assert.equal(record({...sample,...item},true),undefined);
});
test('duplicate imports stay scoped and require confirmation',async()=>{
 const {run,writes}=fixture();
 const input={action:'import',rows:[sample,sample],workspace:'alpha'};
 assert.equal((await run(input)).statusCode,400);
 input.consent=true;
 assert.deepEqual((await run(input)).json.data,{added:1,duplicates:1});
 assert.equal((await run(input,true,'bravo')).statusCode,409);
 assert.equal((await run({...input,workspace:'bravo'},true,'bravo')).json.data.added,1);
 assert.deepEqual(writes.map(x=>x.tenant),['alpha','bravo']);
});
test('scope all moderation actions to current tenant and review kind',async()=>{
 const {run,calls}=fixture();
 for(const state of ['approved','published','feature','unfeature','hidden']){
  const body={workspace:'alpha',id:'missing',state};
  assert.equal((await run(body,true,'other')).statusCode,409);
  assert.equal((await run(body)).statusCode,404);
  assert.deepEqual(calls.at(-1)[1],['alpha','siteReview',state,'missing']);
  assert.match(calls.at(-1)[0],/tenant_id=\$1 AND kind=\$2 AND id::text=\$4/);
 }
});
test('public query excludes unpublished reviews, ignores client tenant and pages by 10',async t=>{
 const {run,calls,site,repositories,writes}=fixture();
 t.mock.method(factory,'getRepositoriesForTenant',tenant=>{assert.equal(tenant,'alpha');return repositories});
 const r=await run(null,false,'other',3);
 assert.equal(r.json.workspace,undefined);
 assert.equal(r.json.lg,false);
 assert.deepEqual(r.json.links,{});
 assert.match(calls[0][0],/state'='published'/);
 assert.deepEqual(calls[0][1],['alpha','siteReview','',10,20]);
 await run({...sample,consent:true,state:'published',action:'import',workspace:'other'},false);
 assert.equal(writes[0].tenant,'alpha');
 assert.equal(writes[0].state,'pending');
 assert.equal(writes[0].source,'Website');
 site.branding.publicPublished=false;
 assert.equal((await run(null,false)).statusCode,404);
});
test('Google adapter pages the configured location and excludes private response fields',async t=>{
 const urls=[];
 t.mock.method(global,'fetch',async url=>{urls.push(String(url));return {ok:true,json:async()=>urls.length===1?{access_token:'fixture'}:{reviews:[{reviewer:{displayName:'Tester'},comment:'Example',starRating:'FOUR',reviewId:'private'}],nextPageToken:'next'}}});
 const data=await google('alpha',{location:'accounts/1/locations/2',refreshToken:'example',clientId:'test',clientSecret:'test'},'page2');
 assert.match(urls[1],/locations\/2\/reviews.*pageToken=page2/);
 assert.equal(data.rows[0].stars,4);
 assert.equal(data.next,'next');
 assert.equal(data.rows[0].reviewId,undefined);
});
