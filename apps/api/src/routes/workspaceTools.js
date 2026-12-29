const {sendJson}=require('../utils/http');
const {access}=require('../middleware/planGuard');
const {getRepositoriesForTenant}=require('../repositories/repositoryFactory');
const specs={
 publicAnswer:[1,'knowledge'],unanswered:[1,'knowledge'],staffAnswer:[2,'knowledge'],
 vehicle:[3,'operations'],expense:[2,'billing'],route:[2,'operations'],repeat:[2,'operations'],
 photo:[2,'administration'],support:[2,'administration'],manager:[3,'administration'],onboarding:[3,'administration'],
 domain:[2,'administration'],brand:[3,'administration'],integration:[3,'administration'],location:[3,'crm'],
 followup:[2,'communications'],extension:[2,'administration']
};
const tickets=['support','manager','onboarding','domain','integration','extension'];
const txt=(s,n=240)=>typeof s==='string'?s.trim().slice(0,n):'';
const clean=s=>txt(s).toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const fail=(res,message,status=400)=>sendJson(res,status,{error:{message}});
const ok=(res,data)=>sendJson(res,200,{data});
function order(stops){
 const points=stops.split('\n').filter(Boolean).map(line=>{
   const [name,lat,lon]=line.split(',').map(x=>x.trim());
   if(!name||!lat||!lon||!Number.isFinite(+lat)||!Number.isFinite(+lon)||Math.abs(+lat)>90||Math.abs(+lon)>180)throw Error();
   return {name,lat:+lat,lon:+lon};
 });
 if(points.length<2||points.length>60)throw Error();
 const path=[points.shift()];
 const distance=(a,b)=>Math.sin((a.lat-b.lat)*Math.PI/360)**2+Math.cos(a.lat*Math.PI/180)*Math.cos(b.lat*Math.PI/180)*Math.sin((a.lon-b.lon)*Math.PI/360)**2;
 while(points.length){
   const last=path.at(-1);
   points.sort((a,b)=>distance(a,last)-distance(b,last));
   path.push(points.shift());
 }
 return path.map(p=>p.name).join(' → ');
}
async function save(store,t,k,value,actor){
 return (await store.query('INSERT INTO workspace_tools(tenant_id,kind,payload,actor) VALUES($1,$2,$3::jsonb,$4) RETURNING id',[t,k,JSON.stringify(value),actor])).rows[0];
}
async function answer(store,t,question,internal){
 const keys=internal?['staffAnswer','publicAnswer']:['publicAnswer'];
 const {rows}=await store.query("SELECT payload FROM workspace_tools WHERE tenant_id=$1 AND kind=ANY($2::text[]) AND payload->>'key'=$3 ORDER BY (kind='staffAnswer') DESC,created_at DESC LIMIT 1",[t,keys,clean(question)]);
 return rows[0]?.payload.detail;
}
async function publicTools(req,res,slug){
 res.setHeader('Cache-Control','no-store');
 const s=await req.context.repositories.tenantSettings.findPublicBySlug(slug);
 if(!s?.branding?.publicPublished)return fail(res,'Unavailable',404);
 const t=s.tenantId,r=getRepositoriesForTenant(t),a=await access(r,t);
 if(!a.tier||a.legacy||a.trial)return fail(res,'Unavailable',404);
 const modules=await r.moduleAccess.tenantModules(t);
 if(req.method==='GET'){
   const pageIds=(s.branding.publicServiceIds||[]).slice(0,a.limit);
   const photos=a.tier>=2&&modules.includes('administration')?(await r.store.query(`SELECT label,encode(content,'base64') AS image FROM
   (SELECT payload->>'title' AS label,decode(payload->>'image','base64') AS content FROM workspace_tools WHERE tenant_id=$1 AND kind='photo' AND payload->>'service'=ANY($2::text[]) ORDER BY created_at DESC LIMIT 12) gallery`,[t,pageIds])).rows:[];
   return ok(res,{photos,chat:modules.includes('knowledge')});
 }
 const question=txt(req.body.question);
 if(!modules.includes('knowledge')||!clean(question))return fail(res,'Enter a question.');
 const reply=await answer(r.store,t,question,false);
 if(!reply)await r.store.query(`INSERT INTO workspace_tools(tenant_id,kind,payload,actor)
 SELECT $1,'unanswered',$2::jsonb,'visitor' WHERE (SELECT count(*) FROM workspace_tools WHERE tenant_id=$1 AND kind='unanswered' AND created_at>now()-interval '1 day')<100 AND NOT EXISTS(SELECT 1 FROM workspace_tools WHERE tenant_id=$1 AND kind='unanswered' AND payload->>'key'=$3)`,[t,JSON.stringify({title:question,key:clean(question)}),clean(question)]);
 return ok(res,{reply:reply||'Please contact the office for help with this question.'});
}
async function queue(req,res){
 if(!req.context.platformAdmin)return fail(res,'Administrator required',403);
 const store=require('../repositories/repositoryFactory').getBaseStore();
 if(req.method==='POST'){
   const b=req.body;
   if(!txt(b.detail))return fail(res,'Enter the assignment or follow-up note.');
   const result=await store.query(`UPDATE workspace_tools SET payload=payload||$3::jsonb,updated_at=now() WHERE tenant_id=$1 AND id::text=$2 AND kind=ANY($4::text[]) RETURNING id`,[b.tenant,b.id,JSON.stringify({response:txt(b.detail,600)}),tickets]);
   return result.rowCount?ok(res,{saved:true}):fail(res,'Request unavailable',404);
 }
 return ok(res,(await store.query(`SELECT tenant_id,id,kind,payload FROM workspace_tools WHERE kind=ANY($1::text[]) ORDER BY (payload ? 'response'),created_at DESC LIMIT 100`,[tickets])).rows);
}
async function workspace(req,res){
 const c=req.context,t=c.tenantId,r=c.repositories,a=c.planAccess,op=c.operationalTenantId;
 const owner=c.platformAdmin||c.roles.includes('owner');
 res.setHeader('Cache-Control','private, no-store');
 if(c.apiTokenId)return fail(res,'Sign in to use workspace tools.',403);
 if(req.method==='POST'&&req.body?.workspace!==t)return fail(res,'Workspace changed. Refresh the page.',409);
 if(a.legacy||a.trial||!a.tier||!op||r.store.type!=='postgres')return fail(res,'These tools are for activated new plans. Existing workspace tools stay unchanged.',403);
 const enabled=await r.moduleAccess.tenantModules(t);
 const user=owner?enabled:(await r.moduleAccess.userAccess(t,c.userId))?.modules||[];
 const has=m=>enabled.includes(m)&&user.includes(m);
 const allowed=Object.keys(specs).filter(k=>(!['expense','followup'].includes(k)||has('operations'))&&a.tier>=specs[k][0]&&has(specs[k][1])&&owner);
 const q=async(sql,args=[])=> (await r.store.query(sql,args)).rows;
 const b=req.body||{};
 if(req.method==='GET'){
   const jobs=owner&&has('operations')?await q(`SELECT j.id,j.title,j.status,j.customer_id,j.created_at,concat_ws(' ',cu.first_name,cu.last_name) AS customer FROM jobs j LEFT JOIN customers cu ON cu.id=j.customer_id AND cu.tenant_id=j.tenant_id WHERE j.tenant_id=$1 ORDER BY j.created_at DESC LIMIT 500`,[op]):[];
   const visits=has('operations')?await q(`SELECT a.id,a.start_time,a.status,a.job_id,j.title,h.name FROM appointments a JOIN jobs j ON j.id=a.job_id AND j.tenant_id=$1::text::uuid
    JOIN technicians h ON h.id=a.technician_id AND h.tenant_id IN ($1::text,$2) AND h.active
    WHERE a.tenant_id=$1::text AND ($3::boolean OR lower(h.email)=lower($4) AND $4<>'') ORDER BY a.start_time DESC LIMIT 500`,[op,t,owner,c.email||'']):[];
   const ledger=a.tier>1&&owner&&has('billing')?await q('SELECT id,job_id,total,paid_amount,status,created_at FROM invoices WHERE tenant_id=$1 ORDER BY created_at DESC LIMIT 500',[t]):[];
   const records=allowed.length?await q(`SELECT id,kind,payload-'image' AS payload,created_at FROM workspace_tools WHERE tenant_id=$1 AND kind=ANY($2::text[]) ORDER BY created_at DESC LIMIT 500`,[t,allowed]):[];
   const services=allowed.includes('photo')?await q('SELECT id,name FROM service_catalog WHERE tenant_id IN ($1,$2) AND active',[t,op]):[];
   const performance=a.tier>=2&&owner&&has('analytics')?await q(`SELECT h.name,count(*) AS visits,count(*) FILTER(WHERE a.status IN ('completed','done')) AS completed FROM appointments a JOIN technicians h ON h.id=a.technician_id AND h.tenant_id IN ($1,$2) WHERE a.tenant_id=$1 GROUP BY h.id,h.name`,[op,t]):[];
   return ok(res,{workspace:t,plan:a.plan,allowed,records,visits,jobs,ledger,performance,services,staff:a.tier>=2&&has('knowledge'),owner});
 }
 const k=b.kind,title=txt(b.title),detail=txt(b.detail,1800);
 if(k==='ask'&&a.tier>=2&&has('knowledge')&&clean(title))return ok(res,{reply:await answer(r.store,t,title,true)||'No approved answer found.'});
 if(k==='visit'&&has('operations')&&['in_progress','completed'].includes(b.status)){
   const result=await q(`UPDATE appointments a SET status=$5,updated_at=now() FROM technicians h WHERE a.tenant_id=$1 AND a.id::text=$2 AND h.id=a.technician_id AND h.tenant_id IN ($1,$6) AND h.active AND ((a.status='scheduled' AND $5='in_progress') OR (a.status='in_progress' AND $5='completed')) AND ($3::boolean OR lower(h.email)=lower($4) AND $4<>'') RETURNING a.id`,[op,b.id,owner,c.email||'',b.status,t]);
   return result.length?ok(res,{saved:true}):fail(res,'Visit unavailable',404);
 }
 if(!allowed.includes(k))return fail(res,'Plan or role does not allow this tool.',403);
 if(b.remove){
   if(k==='followup'){await q("UPDATE workspace_tools SET payload=payload||'{\"done\":true}'::jsonb WHERE tenant_id=$1 AND kind='followup' AND id::text=$2",[t,b.remove]);return ok(res,{saved:true});}
   if(tickets.includes(k))return fail(res,'Contact support to change this request.');
   await q('DELETE FROM workspace_tools WHERE tenant_id=$1 AND kind=$2 AND id::text=$3',[t,k,b.remove]);
   return ok(res,{saved:true});
 }
 if(!title||k==='unanswered'||k==='followup')return fail(res,'Complete the required fields.');
 let value={title,detail};
 if(['publicAnswer','staffAnswer'].includes(k)){
   if(!detail||!clean(title))return fail(res,'Enter a question and answer.');
   value.key=clean(title);
 }
 if(k==='expense'){
   if(!/^\d{1,8}(\.\d{1,2})?$/.test(detail)||!(await q('SELECT id FROM jobs WHERE tenant_id=$1 AND id::text=$2',[op,b.job])).length)return fail(res,'Select a job and enter a cost.');
   value.job=b.job;
 }
 if(k==='route'){try{value.result=order(detail);}catch{return fail(res,'Enter 2–60 stops, one per line with name, latitude, longitude.');}}
 if(k==='repeat'){
   if(![7,14,28].includes(b.days)||!Number.isInteger(b.count)||b.count<1||b.count>12)return fail(res,'Choose 1–12 repeats.');
   try{await r.store.transaction(async tx=>{
     const repo=require('../repositories/appointmentRepository').createAppointmentRepository(tx);
     const orig=await repo.findById(op,b.visit);
     if(!orig)throw Error();
     await tx.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[op+orig.technicianId]);
     for(let i=1;i<=b.count;i++){
       const shift=d=>new Date(Date.parse(d)+86400000*i*b.days).toISOString();
       await repo.create(op,{...orig,startTime:shift(orig.startTime),endTime:shift(orig.endTime),status:'scheduled'});
     }
   });}catch{return fail(res,'Check the selected visit and schedule conflicts. No repeats saved.');}
   return ok(res,{saved:true});
 }
 if(k==='photo'){
   if(!(await q('SELECT id FROM service_catalog WHERE tenant_id IN ($1,$2) AND active AND id::text=$3',[t,op,b.service])).length)return fail(res,'Select a published service.');
   if(typeof b.image!=='string'||b.image.length>160000||!require('./constructionEstimates').validImage(b.image))return fail(res,'Use a smaller JPEG image.');
   value.service=b.service;value.image=b.image.slice(23);
 }
 if(k==='location'){
   await r.organizationUnits.create(op,{name:title,type:'location',address:detail});
   return ok(res,{saved:true});
 }
 if(k==='brand'){
   const current=await r.tenantSettings.get(t);
   await r.tenantSettings.upsert(t,{...current,branding:{...current.branding,hideServicePro:b.hide===true}});
   return ok(res,{saved:true});
 }
 if(k==='domain'&&!/^(?:[a-z0-9-]+\.)+[a-z]{2,}$/i.test(title))return fail(res,'Enter a domain without a path.');
 await save(r.store,t,k,value,c.userId);
 if(k==='publicAnswer')await q("DELETE FROM workspace_tools WHERE tenant_id=$1 AND kind='unanswered' AND payload->>'key'=$2",[t,value.key]);
 return ok(res,{saved:true});
}
async function approve(req,res,id){
 const c=req.context;
 if(!c.portalCustomerId||req.body.confirm!==true||!Number.isFinite(Date.parse(req.body.version))||!Number.isFinite(Number(req.body.total)))return fail(res,'Confirm the estimate.');
 const result=await c.repositories.store.query(`UPDATE estimates SET status='approved',updated_at=now() WHERE id::text=$1 AND tenant_id=$2 AND customer_id::text=$3 AND status='sent' AND date_trunc('milliseconds',updated_at)=$4::timestamptz AND total=$5 RETURNING id`,[id,c.tenantId,c.portalCustomerId,req.body.version,req.body.total]);
 return result.rowCount?ok(res,{approved:true}):fail(res,'Estimate changed or unavailable.',409);
}
module.exports={approve,workspace,publicTools,queue,order,clean,answer,specs};
