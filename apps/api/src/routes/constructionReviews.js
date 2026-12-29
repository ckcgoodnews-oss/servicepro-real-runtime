const {sendJson}=require('../utils/http');
const tenant='lgc_tenant';
const kind='siteReview';
async function reviews(req,res,admin=false){
 res.setHeader('Cache-Control','no-store');
 const fail=(status,message)=>sendJson(res,status,{error:{message}});
 let repo=req.context.repositories;
 if(admin){
   if(req.context.tenantId!==tenant || req.context.apiTokenId)return fail(403,'Workspace unavailable.');
 }else{
   const site=await repo.tenantSettings.findPublicBySlug('lgc');
   if(site?.tenantId!==tenant||!site.branding?.publicPublished||!site.branding.constructionHomepage)return fail(404,'Unavailable.');
   repo=require('../repositories/repositoryFactory').getRepositoriesForTenant(tenant);
 }
 const db=repo.store;
 if(req.method==='GET'){
   const result=await db.query(`SELECT payload->>'name' AS name,payload->>'text' AS text,payload->'stars' AS stars,created_at
     ${admin?",id,payload->>'state' AS state":""}
     FROM workspace_tools WHERE tenant_id=$1 AND kind=$2
     ${admin?"":"AND payload->>'state'='published'"} ORDER BY (payload->>'state'='pending') DESC,created_at DESC LIMIT 100`,[tenant,kind]);
   return sendJson(res,200,{data:result.rows});
 }
 const b=req.body||{};
 if(admin){
   if(!['published','hidden'].includes(b.state)||typeof b.id!=='string')return fail(400,'Invalid action.');
   const result=await db.query("UPDATE workspace_tools SET payload=payload||jsonb_build_object('state',$3::text),updated_at=now() WHERE tenant_id=$1 AND kind=$2 AND id::text=$4 RETURNING id",[tenant,kind,b.state,b.id]);
   if(!result.rows.length)return fail(404,'Review unavailable.');
   return sendJson(res,200,{data:{saved:true}});
 }
 const name=typeof b.name==='string'?b.name.trim():'',text=typeof b.text==='string'?b.text.trim():'';
 if(!name||name.length>60||text.length<10||text.length>1200||!Number.isInteger(b.stars)||b.stars<1||b.stars>5||b.consent!==true||b.website)return fail(400,'Check your display name, rating, review and permission to publish.');
 const payload=JSON.stringify({name,text,stars:b.stars,state:'pending'});
 const saved=await db.transaction(async tx=>{
   await tx.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[tenant+kind]);
   return tx.query(`INSERT INTO workspace_tools (tenant_id,kind,payload,actor)
     SELECT $1,$2,$3::jsonb,'visitor' WHERE NOT EXISTS (SELECT 1 FROM workspace_tools WHERE tenant_id=$1 AND kind=$2 AND payload->>'text'=$4)
     AND (SELECT count(*) FROM workspace_tools WHERE tenant_id=$1 AND kind=$2 AND created_at>now()-interval '1 hour')<30 RETURNING id`,[tenant,kind,payload,text]);
 });
 if(!saved.rows.length)return fail(429,'This review was already received or submissions are temporarily full. Please try later.');
 return sendJson(res,201,{data:{state:'pending'}});
}
module.exports={reviews};
