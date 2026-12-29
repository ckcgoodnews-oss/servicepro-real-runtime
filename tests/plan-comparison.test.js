const test=require('node:test');
const assert=require('node:assert/strict');
const groups=require('../apps/web/src/data/planComparison.json');
const {quote,standardRates}=require('../apps/api/src/services/serviceProPricing');
const {moduleAccessGuard}=require('../apps/api/src/middleware/moduleAccessGuard');
const {moduleForPath}=require('../apps/api/src/services/moduleAccessService');
const rows=groups.flatMap(g=>g.rows);
const row=name=>rows.find(r=>r.name===name).values;
test('every comparison row has help and three offers, with a possible Enterprise match',()=>{
 assert.equal(rows.length,54);
 assert.equal(new Set(rows.map(r=>r.name)).size,54);
 for(const r of rows){
   assert.equal(r.values.length,3);
   assert.ok(r.help && r.values.every(Boolean));
   assert.notEqual(r.values[2],'–');
 }
 assert.deepEqual(row('Service pages'),['5','25','999']);
 assert.deepEqual(row('Included users'),['3','12','Unlimited']);
 assert.deepEqual(row('Priority support'),['–','Setup','Included']);
 assert.deepEqual(row('Generative AI assistant'),['–','Ask','Ask']);
});
test('base and seven-user web examples agree with the server quotes',()=>{
 for(const [i,plan] of ['starter','professional','enterprise'].entries()){
   const additionalUsers=Math.max(0,7-(Number(row('Included users')[i])||Infinity));
   for(const billingInterval of ['monthly','annual']){
     const actual=quote(standardRates(false),{plan,billingInterval,additionalUsers});
     assert.equal(actual.totalCents,(billingInterval==='annual'?[111180,151980,304980]:[10900,14900,29900])[i]);
   }
 }
});
test('features marked Setup depend on workspace modules and marketplace requires platform administration',async()=>{
 const paths={'Customer database':'customers','Appointment scheduling':'appointments','Invoicing':'invoices','Payment tracking':'payments','Dispatch management':'dispatch','Estimates and proposals':'estimates','Company knowledge base':'knowledge','Business performance reports':'reports','Workflow automation':'workflows','Inventory management':'inventory','Basic dashboard':'dashboard/summary'};
 const res={setHeader(){},writeHead(n){this.statusCode=n},end(){}};
 for(const [name,path] of Object.entries(paths)){
   const url='/api/v1/'+path;
   const module=moduleForPath(url);
   assert.ok(module);
   for(const [i,value] of row(name).entries()){
     const enabled=value==='Setup';
     const req={url,method:'GET',context:{tenantId:'example'+i,platformAdmin:false,roles:['owner'],repositories:{moduleAccess:{tenantModules:async()=>enabled?[module]:[]}}}};
     assert.equal(await moduleAccessGuard(req,res),enabled);
     req.context.repositories.moduleAccess.tenantModules=async()=>[];
     assert.equal(await moduleAccessGuard(req,res),false);
   }
 }
 assert.equal(await moduleAccessGuard({url:'/api/v1/marketplace',context:{platformAdmin:false,roles:['owner']}},res),false);
});
