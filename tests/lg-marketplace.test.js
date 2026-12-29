const test = require('node:test');
const assert = require('node:assert/strict');
const { marketplace } = require('../apps/api/src/routes/lgMarketplace');
const body = {name:'Sample Customer',phone:'3175550100',zip:'46142',message:'Repair deck',serviceId:'deck'};
async function request(input, tenantId='sample', published=true,slug='sample',display={}) {
  const writes=[];
  const repositories={
    store:{type:'json'},
    tenantSettings:{findPublicBySlug:()=>({tenantId,branding:{publicPublished:published,publicServicePresentation:{deck:display},publicServiceIds:['deck','old']}})},
    serviceMarketplace:{
      listCatalog:()=>[{code:'pack-construction',status:'published',id:'pack'}],
      listInstallations:id=>id==='sample'?[{itemId:'pack',status:'active'}]:[]
    },
    trials:{findByTenantId:()=>null},
    services:{list:id=>{
      assert.equal(id,'sample');
      return [{id:'deck',name:'Carpentry',cost:900},{id:'hidden'},{id:'old',active:false}];
    }},
    customers:{create:(id,data)=>{writes.push([id,data]);return {id:'c'};}},
    jobs:{create:(id,data)=>{writes.push([id,data]);return {id:'j'};}}
  };
  const res={setHeader(){},end(raw){this.result=JSON.parse(raw);}};
  await marketplace({method:input?'POST':'GET',body:input,context:{repositories}},res,slug);
  return {status:res.statusCode,result:res.result,writes};
}
test('unconfigured preview blocks writes',async()=>{
  assert.equal((await request(body,'sample',true,'')).status,404);
});
test('published tenant only',async()=>{
  // An installation on another company cannot activate this site.
  assert.equal((await request(body,'other')).status,404);
  assert.equal((await request(body,'sample',false)).status,404);
  assert.deepEqual((await request()).result.data.services,[{id:'deck',name:'Carpentry',trade:null,description:''}]);
});
test('published service edits expose only public fields and local imagery',async()=>{
  const display={title:'Decks',description:'Custom decks',pageHeadline:'Plan your deck',pageBody:'Choose materials',benefits:'Repair',startingPrice:'By quote',imageUrl:'/storefront/deck.jpg'};
  const result=await request(undefined,'sample',true,'sample',{...display,internal:'excluded'});
  const {title,...fields}=display;
  assert.deepEqual(result.result.data.services,[{id:'deck',name:title,trade:null,...fields}]);
  const remote=await request(undefined,'sample',true,'sample',{imageUrl:'https://example.org/example.jpg'});
  assert.equal(remote.result.data.services[0].imageUrl,undefined);
});
test('company photo library is bound to the signed-in workspace',async()=>{
  const {library}=require('../apps/api/src/routes/lgMarketplace');
  const store={type:'postgres',query:async(sql,params)=>{
    assert.match(sql,/WHERE tenant_id=\$1/);
    assert.deepEqual(params,['second']);
    return {rows:[]};
  }};
  const res={setHeader(){},end(raw){this.body=JSON.parse(raw);}};
  await library({body:{tenantId:'first'},context:{tenantId:'second',repositories:{store}}},res);
  assert.deepEqual(res.body.data,[]);
});
test('unassigned photos are unavailable even for a published company',async()=>{
  const result=await request(undefined,'sample',true,'sample',{photoId:'unknown'});
  assert.equal(result.result.data.services[0].imageUrl,undefined);
});
test('invalid and unpublished requests cannot create jobs',async()=>{
  for(const change of [{serviceId:'hidden'},{serviceId:'old'},{zip:'xx'},{phone:'x'},{message:' '}]){
    const response=await request({...body,...change});
    assert.equal(response.status,400);
    assert.deepEqual(response.writes,[]);
  }
});
test('a supplied tenant cannot override the configured company',async()=>{
  const {status,result,writes}=await request({...body,tenantId:'other'});
  assert.equal(status,201);
  assert.equal(result.data.requestId,'j');
  assert.deepEqual(writes.map(w=>w[0]),['sample','sample']);
  assert.equal(writes[1][1].customerId,'c');
});
