const test=require('node:test');
const assert=require('node:assert/strict');
const trial=require('../apps/api/src/routes/trial');
const {blueprints}=require('../apps/api/src/routes/blueprints');
const {createRepositories}=require('../apps/api/src/repositories/repositoryFactory');
const {defaultMarketplaceItems}=require('../apps/api/src/data/serviceMarketplaceCatalog');
function environment(){
 let data={tenants:[],users:[],tenantSettings:[],serviceMarketplaceItems:defaultMarketplaceItems(),serviceMarketplaceInstallations:[]};
 const store={type:'json',read:()=>structuredClone(data),write:next=>{data=next}};
 const repositories=createRepositories(store);
 async function call(fn,body){
   const res={setHeader(){},writeHead(n){this.statusCode=n},end(v){this.body=JSON.parse(v)}};
   await fn({context:{repositories},socket:{remoteAddress:'test'},headers:{},body},res);
   return res;
 }
 return {store,call,repositories};
}
test('public catalog never exposes tenants, installation IDs or workspace configuration',async()=>{
 const {repositories,call}=environment();
 const items=await repositories.serviceMarketplace.listCatalog();
 const item=items.find(i=>i.code==='pack-construction');
 await repositories.serviceMarketplace.install('private-tenant',{itemId:item.id,installedBy:'private-admin'});
 const r=await call(blueprints);
 assert.equal(r.statusCode,200);
 assert.equal(r.body.data.find(i=>i.code===item.code).rank,1);
 assert.doesNotMatch(JSON.stringify(r.body),/private-tenant|private-admin|installedBy|configuration|"id":/);
});
test('trial activation installs the selected pack once, only for the newly verified workspace',async()=>{
 process.env.NODE_ENV='test';process.env.EXPOSE_AUTH_TOKENS='true';process.env.AUTO_VERIFY_TRIAL='false';
 const {store,call,repositories}=environment();
 const input={name:'Test Example',companyName:'Example Trade',email:'example@example.org',password:require('node:crypto').randomUUID()+'aA!1',industry:'hvac'};
 const initial=await call(trial.register,input);
 assert.equal(initial.statusCode,201);
 assert.equal(store.read().serviceMarketplaceInstallations.length,0);
 const token=initial.body.data.developmentVerificationToken;
 assert.equal((await call(trial.verifyEmail,{token})).statusCode,200);
 assert.equal((await call(trial.verifyEmail,{token})).statusCode,400);
 const state=store.read(),key=state.trials[0].tenantId;
 assert.equal(state.trials[0].status,'active');
 assert.equal(state.tenants[0].tenantKey,key);
 assert.equal(state.users[0].tenantId,key);
 assert.equal(state.tenantSettings[0].branding.publicPublished,false);
 assert.equal(state.serviceMarketplaceInstallations.length,1);
 assert.equal(state.serviceMarketplaceInstallations[0].tenantId,key);
 assert.equal(state.serviceMarketplaceInstallations[0].itemId,state.serviceMarketplaceItems.find(i=>i.code==='pack-hvac').id);
 assert.equal((await repositories.serviceMarketplace.listInstallations('tenant_demo')).length,0);
 assert.equal((await call(trial.register,input)).statusCode,409);
});
