const test=require('node:test');
const assert=require('node:assert/strict');
const {galleryRows}=require('../apps/api/src/routes/lgMarketplace');
const {validate,record,view}=require('../apps/api/src/routes/constructionEstimates');

test('gallery scoped to L & G and visible services, requiring published images',async()=>{
 const store={type:'postgres',query:async(sql,args)=>{
   assert.match(sql,/tenant_id=\$1 AND service_id=ANY.*published=true/);
   assert.deepEqual(args,['lgc_tenant',['one'],'image']);
   return {rows:[{content:'sample'}]};
 }};
 const img=['','','image','thumb'];
 assert.deepEqual(await galleryRows(store,'other',['one'],img),[]);
 assert.deepEqual(await galleryRows(store,'lgc_tenant',[],img),[]);
 assert.equal((await galleryRows(store,'lgc_tenant',['one'],img)).length,1);
});
test('upload validation rejects non-images, large arrays and invalid choices',()=>{
 assert.ok(validate({}));
 for(const bad of [{images:['text']},{images:['a','b','c','d']},{images:['data:image/jpeg;base64,AAAA']},{propertyType:'Unknown'},{timeline:5}])assert.equal(validate(bad),null);
});
test('private attachments unavailable from different company',async()=>{
 const res={setHeader(){},end(){}};
 await view({context:{operationalTenantId:'fake',tenantId:'other'}},res,'jobs','job');
 assert.equal(res.statusCode,404);
});
test('estimate creates a new lead, customer and linked job once for retries',async()=>{
 const calls=[];
 let saved=false;
 const tx={type:'postgres',async query(sql,args){
   if(sql.includes('pg_advisory'))return {rows:[]};
   assert.equal(args[0],'tenant');
   if(sql.includes('SELECT job_id'))return {rows:saved?[{id:'job'}]:[]};
   const table=sql.match(/INSERT INTO (\w+)/)[1];calls.push(table);
   if(table==='crm_leads')assert.deepEqual(args.slice(5,9),['storefront','new',0,'Carpentry']);
   if(table==='construction_estimates'){saved=true;assert.deepEqual(args.slice(1,3),['job','lead']);}
   return {rows:[{id:({customers:'client',jobs:'job',crm_leads:'lead'})[table]}]};
 }};
 const details={...validate({}),message:'Deck',zip:''};
 for(let i=0;i<2;i++)assert.equal((await record(tx,'tenant',{name:'Sample Client',email:'',phone:'3175550100'},'Carpentry',details)).id,'job');
 assert.deepEqual(calls,['customers','jobs','crm_leads','construction_estimates']);
});
