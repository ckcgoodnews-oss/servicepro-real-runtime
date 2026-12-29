const test=require('node:test');
const assert=require('node:assert/strict');
const {rates,quote,standardRates}=require('../apps/api/src/services/serviceProPricing');
const {createRepositories}=require('../apps/api/src/repositories/repositoryFactory');
const trial=require('../apps/api/src/routes/trial');
const card=standardRates(false);
test('15 percent annual discount on base and additional users in cents',()=>{
  for(const [plan,monthly] of Object.entries({starter:4900,professional:14900,enterprise:29900})){
    assert.equal(quote(card,{plan}).totalCents,monthly);
    assert.equal(quote(card,{plan,billingInterval:'annual'}).totalCents,monthly*12*85/100);
  }
  assert.equal(quote(card,{plan:'starter',additionalUsers:2}).totalCents,7900);
  assert.equal(quote(card,{plan:'professional',billingInterval:'annual',additionalUsers:2}).totalCents,182580);
  assert.equal(quote(card,{plan:'enterprise'}).startingAt,true);
});
test('invalid requests rejected and custom pricing retained',()=>{
  const old=standardRates(true);
  assert.equal(quote(old,{plan:'enterprise'}).totalCents,null);
  assert.equal(quote(old,{plan:'starter',billingInterval:'annual'}).totalCents,49000);
  assert.equal(quote(old,{billingInterval:'annual'}).totalCents,99000);
  assert.deepEqual(old.premium,[19900,199000]);
  for(const input of [{plan:'toString'},{billingInterval:'weekly'},{additionalUsers:-1},{additionalUsers:0.5},{additionalUsers:1,plan:'enterprise'}])
    assert.throws(()=>quote(card,input));
  assert.throws(()=>quote(old,{additionalUsers:1}));
});
test('Postgres pricing is selected by workspace and missing rows never get a new rate',async()=>{
  const store={type:'postgres',query:async(sql,[id])=>({rows:id?[{version:id==='old'?'legacy':'v2'}]:[]})};
  assert.equal((await rates(store,'old')).version,'legacy');
  assert.equal((await rates(store,'new')).version,'v2');
  await assert.rejects(rates(store,''));
});
test('workspace switch, persisted quote, tamper resistant amounts and save failure',async()=>{
  let data={tenants:[{tenantKey:'old'}]};
  const store={type:'json',read:()=>structuredClone(data),write:d=>{data=d}};
  const repositories=createRepositories(store);
  const fresh=await repositories.workspaces.create({name:'new'});
  async function call(fn,tenantId,body={}){
    const res={setHeader(){},writeHead(n){this.statusCode=n},end(v){this.body=JSON.parse(v)}};
    await fn({context:{tenantId,userId:'example',repositories},body},res);
    return res;
  }
  assert.equal((await call(trial.status,'old')).body.data.pricing.version,'legacy');
  assert.equal((await call(trial.status,fresh.tenantId)).body.data.pricing.version,'v2');
  assert.equal((await call(trial.upgradeRequest,'old',{version:'v2'})).statusCode,409);
  assert.equal((await call(trial.upgradeRequest,'old',{version:'legacy',workspace:'other'})).statusCode,409);
  const result=await call(trial.upgradeRequest,fresh.tenantId,{version:'v2',billingInterval:'annual',additionalUsers:1,totalCents:5});
  assert.equal(result.body.data.request.estimate.totalCents,167280);
  assert.equal((await repositories.audit.list(fresh.tenantId))[0].metadata.estimate.totalCents,167280);
  assert.equal((await repositories.audit.list('old')).length,0);
  repositories.audit.create=async()=>{throw Error()};
  assert.equal((await call(trial.upgradeRequest,'old')).statusCode,503);
});
