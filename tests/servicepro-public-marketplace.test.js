const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { defaultMarketplaceItems } = require('../apps/api/src/data/serviceMarketplaceCatalog');
const catalog = require('../apps/web/src/data/publicMarketplaceCatalog.json');
const { parseApprovedListings, projectProvider, listApprovedProviders, MAX_LISTINGS } = require('../apps/api/src/services/publicMarketplaceDirectory');
const read = file => fs.readFileSync(path.join(__dirname,'..',file),'utf8');

async function run() {
  const expected = defaultMarketplaceItems('test').filter(item=>item.status==='published').map(({code,name,itemType,category,description,provider,industries,features,accentColor})=>({code,name,itemType,category,description,provider,industries,features,accentColor}));
  assert.deepEqual(catalog,expected,'Public catalog must match published canonical catalog');
  assert.equal(catalog.length,53);
  assert.equal(catalog.filter(item=>item.itemType==='service_pack').length,49);
  assert.equal(new Set(catalog.map(x=>x.code)).size,catalog.length);
  assert.ok(catalog.every(item=>/^[a-z0-9-]+$/.test(item.code)));
  assert.deepEqual(parseApprovedListings(undefined),[]);
  assert.deepEqual(parseApprovedListings('[]'),[]);
  assert.throws(()=>parseApprovedListings('{'));
  assert.throws(()=>parseApprovedListings('{"slug":"example"}'));
  assert.throws(()=>parseApprovedListings('[{"slug":"../../private","tenantId":"tenant-a"}]'));
  assert.throws(()=>parseApprovedListings('[{"slug":"example","tenantId":"tenant-a","postalCodes":["invalid"]}]'));
  const raw={slug:'Example-A',tenantId:'tenant-a',postalCodes:['46201','46201']};
  const [entry]=parseApprovedListings(JSON.stringify([raw]));
  assert.deepEqual(entry,{slug:'example-a',tenantId:'tenant-a',postalCodes:['46201']});
  assert.throws(()=>parseApprovedListings(JSON.stringify([raw,raw])));
  assert.throws(()=>parseApprovedListings(JSON.stringify(Array.from({length:MAX_LISTINGS+1},(_,i)=>({slug:'example-'+i,tenantId:'tenant-a'})))));
  const settings={tenantId:'tenant-a',companyName:'Example Business',privateField:'private',
    branding:{publicPublished:true,publicSlug:'example-a',publicDescription:'Public description',publicServiceArea:'Indianapolis',
    publicServiceIds:['public-1','inactive-2'],publicServicePresentation:{'public-1':{title:'Published Title'}},secret:'private'}};
  const services=[{id:'public-1',name:'Original Title',active:true,privateNote:'internal'},{id:'inactive-2',name:'Inactive',active:false},{id:'private-3',name:'Private',active:true}];
  let current=settings,trial=null,currentServices=services,scoped=[];
  const deps={
    getRepositoriesForTenant(id){scoped.push(id);return {store:{},tenantSettings:{findPublicBySlug:async()=>current},trials:{findByTenantId:async()=>trial},services:{list:async()=>currentServices}}},
    resolveOperationalTenantId:async(_store,id)=>id,
    isSiteServable:trial=>({servable:trial.status==='active'})
  };
  assert.deepEqual(await listApprovedProviders([],deps),[]);
  assert.deepEqual(scoped,[]);
  const projected=await projectProvider(entry,deps);
  assert.deepEqual(projected,{slug:'example-a',companyName:'Example Business',description:'Public description',serviceArea:'Indianapolis',postalCodes:['46201'],services:['Published Title']});
  assert.deepEqual(scoped,['tenant-a']);
  current={...settings,tenantId:'wrong-tenant'};assert.equal(await projectProvider(entry,deps),null);
  current={...settings,branding:{...settings.branding,publicPublished:false}};assert.equal(await projectProvider(entry,deps),null);
  current={...settings,branding:{...settings.branding,publicSlug:'different'}};assert.equal(await projectProvider(entry,deps),null);
  current={...settings,branding:{...settings.branding,publicServiceIds:[]}};assert.equal(await projectProvider(entry,deps),null);
  current=settings; trial={status:'expired'}; assert.equal(await projectProvider(entry,deps),null);
  trial={status:'active'};currentServices=[{id:'public-1',name:'Inactive',active:false}];assert.equal(await projectProvider(entry,deps),null);
  currentServices=services;
  assert.deepEqual(await listApprovedProviders([entry],deps),[projected]);
  const router=read('apps/api/src/router.js');
  assert.ok(router.indexOf("req.url==='/api/public/marketplace/providers'")>router.indexOf('publicStorefrontMatch'));
  assert.ok(router.indexOf("req.url==='/api/public/marketplace/providers'")<router.indexOf('const authorized = await authGuard(req, res)'));
  const home=read('apps/web/src/app/page.tsx');
  assert.match(home,/href="\/find-services"/);assert.match(home,/href="\/apps"/);
  const details=read('apps/web/src/app/apps/[code]/page.tsx');
  assert.match(details,/generateStaticParams/);assert.match(details,/source=marketplace&campaign=/);
  assert.match(read('apps/web/src/app/sitemap.ts'),/catalog\.map/);
  assert.match(read('apps/web/src/components/TrialRegisterForm.tsx'),/INDUSTRY_OPTIONS\.set/);
  const finder=read('apps/web/src/components/PublicServiceFinder.tsx');
  assert.match(finder,/\/api\/public\/marketplace\/providers/);
  assert.match(finder,/\/p\/\?business=/);
  console.log('Public marketplace catalog, directory eligibility, tenant scope, data minimization, and public routing tests passed.');
}
run().catch(error=>{console.error(error);process.exitCode=1;});
