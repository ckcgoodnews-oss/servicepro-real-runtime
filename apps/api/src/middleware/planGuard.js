const {sendJson}=require('../utils/http');
const {trialStatusFromRecord}=require('../services/trialMarketplaceService');
const tiers=['locked','starter','professional','enterprise'];
const limits=[0,5,25,999];
function resolve(row,trial){
 if(row?.version==='legacy')return {legacy:true,tier:3,limit:Infinity};
 if(row?.version!=='v2')return {tier:0,limit:0};
 if(row.plan){
  const tier=row.status==='active' && row.activated && Date.parse(row.expires)>Date.now() ? Math.max(0,tiers.indexOf(row.plan)):0;
  return {tier,plan:tiers[tier],limit:limits[tier],extra:row.extra||0,ai:tier>=2&&row.ai===true};
 }
 if(trial&&['active','expiring'].includes(trialStatusFromRecord(trial))&&Date.parse(trial.expires_at||trial.expiresAt)>Date.now())
  return {tier:2,plan:'trial',trial:true,limit:25,ai:false};
 return {tier:0,plan:'locked',limit:0};
}
async function access(repos,id){
 const store=repos.store;
 if(!store || store.type==='json'){
   const data=store?.read?.()||{};
   const t=data.tenants?.find(x=>x.tenantKey===id||x.id===id);
   if(t?.rateCard!=='v2')return resolve({version:'legacy'});
   const e=data.ownerAccessEntitlements?.filter(x=>x.tenantId===t.tenantKey&&x.plan).at(-1);
   return resolve({version:'v2',...e,activated:e?.activatedAt,expires:e?.expiresAt},data.trials?.find(x=>x.tenantId===t.tenantKey));
 }
 const {rows}=await store.query(`SELECT t.servicepro_rate_card AS version,t.tenant_key AS key,e.plan_code AS plan,e.status,e.activated_at AS activated,
 e.expires_at AS expires,e.extra_seats AS extra,e.ai_enabled AS ai FROM tenants t LEFT JOIN LATERAL (
 SELECT a.* FROM runtime_owner_access_entitlements a JOIN runtime_users u ON u.tenant_id=a.tenant_id AND u.id=a.user_id
 WHERE a.tenant_id=t.tenant_key AND a.plan_code IS NOT NULL AND u.status='active' AND u.roles ? 'owner'
 ORDER BY a.created_at DESC,a.id DESC LIMIT 1) e ON true
 WHERE t.tenant_key=$1 OR t.id::text=$1 ORDER BY (t.tenant_key=$1) DESC LIMIT 1`,[id]);
 const row=rows[0];
 return resolve(row,row?.version==='v2'&&!row.plan?await repos.trials.findByTenantId(row.key):null);
}
function minimum(url){
 if(url.startsWith('/portal/'))return 2;
 const path=url.split('?')[0].replace(/^\/api\/v1\//,'');
 if(/^(profile\/tokens|organization|fleet|integrations|developer|api-keys|custom-reports|financial-integrations|enterprise-analytics|report-builder|locations|white-label)(\/|$)/.test(path))return 3;
 if(/^(dispatch|automation-rules|sequences|website\/media|marketplace|workflow-events|reports|report-schedules|dashboards|workflows|estimates|inventory|materials|warehouses|purchase-orders|portal|portal-accounts|routes|route-plans|automation|recurring|tenant\/construction-photos|ai|ai-insights|ai-platform|ai-dispatch|media|job-costing|approvals|gallery)(\/|$)/.test(path))return 2;
 return 1;
}
async function guard(req,res){
 const c=req.context, path=req.url.split('?')[0], r=c.repositories;
 const deny=(msg='This feature requires a different plan.',status=403)=>{sendJson(res,status,{error:{code:status===402?'owner_access_required':'plan_required',message:msg}});return false};
 if(path.startsWith('/api/v1/platform/trials')&&!c.platformAdmin)return deny('Platform administrator access required.');
 const a=c.planAccess=await access(r,c.tenantId);
 if(a.legacy)return true;
 if(path==='/api/v1/ai/chat')return deny('Generative AI is disabled pending provider configuration.');
 if(c.apiTokenId&&a.tier<3)return deny();
 if(c.platformAdmin&&path.startsWith('/api/v1/platform/'))return true;
 if(path==='/api/v1/trial/convert')return deny('Redeem the owner activation token.');
 if(['/api/v1/trial/upgrade-request','/api/v1/trial/status','/api/admin/switch-tenant','/api/v1/admin/workspaces'].includes(path))return true;
 if(!a.tier)return deny('An active workspace token is required.',402);
 if(a.tier<minimum(req.url))return deny();
 if(path.startsWith('/portal/')&&!process.env.PORTAL_TOKEN_SECRET&&!process.env.JWT_SECRET&&process.env.NODE_ENV==='production')return deny('Portal sign-in requires a configured server key.');
 if(path.startsWith('/portal/')&&a.trial)return deny('Customer access starts after workspace activation.');
 if(path.startsWith('/portal/api/')){
   const account=await r.portalAccounts.findById(c.tenantId,c.portalAccountId);
   if(!account?.enabled||account.customerId!==c.portalCustomerId)return deny();
 }
 if(a.tier<2 && ['/api/v1/exports','/api/v1/imports'].includes(path))return deny();
 if(a.trial&&path.startsWith('/api/v1/team'))return deny();
 if(path==='/api/v1/app-marketplace/installations'&&req.method==='POST'&&a.tier<2){
   const item=(await r.serviceMarketplace.listCatalog()).find(x=>x.id===req.body.itemId);
   if(item?.itemType!=='service_pack')return deny();
 }
 if(['/api/v1/tenant/settings','/api/v1/tenant/branding'].includes(path)&&req.method==='PATCH'){
   const b=path.endsWith('branding')?req.body:req.body?.branding;
   if(b?.publicServiceIds!==undefined&&(!Array.isArray(b.publicServiceIds)||b.publicServiceIds.length>a.limit))return deny('This plan allows '+a.limit+' published services.');
   if(a.tier<3&&(b?.whiteLabel||b?.hideServicePro))return deny();
 }
 return true;
}
module.exports={guard,resolve,minimum,access,tiers};
