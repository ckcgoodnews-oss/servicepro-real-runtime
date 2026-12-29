const test = require('node:test');
const assert = require('node:assert/strict');
const profile = require('../apps/api/src/routes/profile');
const factory = require('../apps/api/src/repositories/repositoryFactory');

function response() {
  return {setHeader(){}, end(raw){ this.payload = JSON.parse(raw); }};
}

test('switched admin reads and saves only their home profile and retains the active workspace', async t => {
  const user = {tenantId:'home', id:'account', name:'Administrator'};
  const users = {
    findById(tenant,id) {
      assert.equal(tenant,'home');
      assert.equal(id,user.id);
      return user;
    },
    updateProfile(tenant,id,fields) {
      return {...this.findById(tenant,id), ...fields};
    },
    listApiTokens(tenant,id) {
      this.findById(tenant,id);
      return [];
    }
  };
  const home = {store:{type:'postgres'}, users};
  t.mock.method(factory,'getRepositoriesForTenant',tenant=>{
    assert.equal(tenant,'home');
    return home;
  });
  const workspace = {store:{type:'postgres'}};
  const context = {tenantId:'company',authTenantId:'home',userId:user.id,platformAdmin:true,repositories:workspace};
  const req = {context,body:{tenantId:'company',userId:'different',name:'Updated'}};
  const res = response();
  await profile.get(req,res);
  assert.equal(res.payload.data.name,'Administrator');
  await profile.update(req,res);
  assert.equal(res.payload.data.name,'Updated');
  assert.equal(res.payload.data.tenantId,'home');
  await profile.listTokens(req,res);
  assert.deepEqual(res.payload.data,[]);
  assert.equal(context.tenantId,'company');
  assert.equal(context.repositories,workspace);
});

test('ordinary account cannot cross workspaces',async()=>{
  const res = response();
  await profile.get({context:{tenantId:'other',authTenantId:'home',platformAdmin:false}},res);
  assert.equal(res.statusCode,403);
});
