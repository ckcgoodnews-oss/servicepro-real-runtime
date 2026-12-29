const {sendJson}=require('../utils/http');
const {access}=require('../middleware/planGuard');
const kind='siteReview', legacy='lgc_tenant';
const lgLinks={
 google:'https://www.google.com/search?q=L+%26+G+Construction+Greenwood+IN+reviews#lrd=0x6b8cfc65b3410077:0x162ddcfe3feff9f3,1,,,,',
 facebook:'https://www.facebook.com/lgconstructionIN/reviews/',
 instagram:'https://www.instagram.com/lgconstructionin/',
 yelp:'https://www.yelp.com/biz/l-and-g-construction-greenwood'
};
const str=v=>typeof v==='string'?v.trim():'';
const stamp=()=>new Date().toISOString().slice(0,10);
const googleConfig=tenant=>{
 try{
  const config=JSON.parse(process.env.SERVICEPRO_REVIEW_GOOGLE||'{}')[tenant];
  if(config?.refreshToken&&config.clientId&&config.clientSecret&&/^accounts\/\d+\/locations\/\d+$/.test(config.location))return config;
 }catch{}
};
const inflight=new Map(),googleBudget=new Map();
async function google(tenant,config,token){
 const key=tenant+'|'+token;
 if(inflight.has(key))return inflight.get(key);
 const minute=Math.floor(Date.now()/60000);
 const previous=googleBudget.get(tenant);
 const count=previous?.minute===minute?previous.count+1:1;
 if(count>20)throw Error();
 googleBudget.set(tenant,{minute,count});
 const request=(async()=>{
   const options={redirect:'error',signal:AbortSignal.timeout(8000)};
   const auth=await fetch('https://oauth2.googleapis.com/token',{...options,method:'POST',body:new URLSearchParams({
     grant_type:'refresh_token',refresh_token:config.refreshToken,client_id:config.clientId,client_secret:config.clientSecret
   })});
   if(!auth.ok)throw Error();
   const bearer=(await auth.json()).access_token;
   if(!bearer)throw Error();
   const url=new URL('https://mybusiness.googleapis.com/v4/'+config.location+'/reviews');
   url.searchParams.set('pageSize','10');
   if(token)url.searchParams.set('pageToken',token);
   const response=await fetch(url,{...options,headers:{Authorization:'Bearer '+bearer}});
   if(!response.ok)throw Error();
   const body=await response.json();
   return {total:body.totalReviewCount,rating:body.averageRating,next:body.nextPageToken,
    rows:(body.reviews||[]).map(r=>({name:r.reviewer?.isAnonymous?'Anonymous':r.reviewer?.displayName||'Google user',
     text:r.comment||'',date:r.createTime?.slice(0,10),stars:['','ONE','TWO','THREE','FOUR','FIVE'].indexOf(r.starRating)}))};
 })();
 inflight.set(key,request);
 try{return await request}finally{inflight.delete(key)}
}
function record(b,imported){
 const name=str(b?.name),text=str(b?.text),stars=b?.stars,date=imported?str(b.date):stamp();
 if(!name||name.length>60||text.length<(imported?1:10)||text.length>1200||!Number.isInteger(stars)||stars<1||stars>5)return;
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date||date>stamp())return;
 const source=imported?str(b.source)||'Previous website':'Website';
 if(source.length>60||/google/i.test(source))return;
 return {name,text,stars,date,source,state:'pending',featured:false};
}
function links(input){
 const hosts={google:['google.com','maps.app.goo.gl','g.page','search.google.com'],facebook:['facebook.com'],instagram:['instagram.com'],yelp:['yelp.com'],angi:['angi.com','match.angi.com'],houzz:['houzz.com'],trustpilot:['trustpilot.com'],bbb:['bbb.org'],nextdoor:['nextdoor.com']};
 for(const name of ['google','angi','houzz','trustpilot'])hosts[name+'Write']=hosts[name];
 const values={};
 for(const [key,domains] of Object.entries(hosts)){
  const value=str(input?.[key]);if(!value)continue;
  const u=new URL(value);
  if(/^\/(?:url|redirect|l\.php|away)(?:\/|$)/i.test(u.pathname)||value.length>1000||u.protocol!=='https:'||u.username||u.password||u.port||!domains.some(d=>u.hostname===d||u.hostname==='www.'+d||u.hostname==='maps.'+d))throw Error();
  values[key]=u.href;
 }
 return values;
}
async function reviews(req,res,admin=false,slug='',page=1,filter='all'){
 res.setHeader('Cache-Control','no-store');
 const fail=(status,message)=>sendJson(res,status,{error:{message}});
 const ok=(data,extra={})=>sendJson(res,200,{data,...extra});
 let repo=req.context.repositories,tenant=req.context.tenantId,site;
 const compat=!slug&&!req.url?.includes('/review-center');
 const b=req.body||{};
 if(admin){
   if(!tenant||req.context.apiTokenId||(compat&&tenant!==legacy))return fail(403,'Workspace unavailable.');
   if(!compat&&req.method==='POST'&&b.workspace!==tenant)return fail(409,'Reload after switching companies.');
   if(!compat)site=await repo.tenantSettings.get(tenant);
 }else{
   site=await repo.tenantSettings.findPublicBySlug(slug||'lgc');
   tenant=site?.tenantId;
   if(!tenant||!site.branding?.publicPublished||(compat&&(tenant!==legacy||!site.branding.constructionHomepage)))return fail(404,'Unavailable.');
   repo=require('../repositories/repositoryFactory').getRepositoriesForTenant(tenant);
   if(!compat&&!(await access(repo,tenant)).tier)return fail(404,'Unavailable.');
 }
 const db=repo.store,config=googleConfig(tenant);
 if(!db?.transaction||!db.query)return fail(503,'Database required.');
 if(req.method==='GET'){
   const size=compat?100:10;
   const state=admin&&['pending','approved','published','hidden'].includes(filter)?filter:'';
   const result=await db.query(`SELECT payload->>'name' AS name,payload->>'text' AS text,payload->'stars' AS stars,created_at,
      payload->>'date' AS date,payload->>'source' AS source,payload->'featured' AS featured,count(*) OVER()::int AS total
     ${admin?",id,payload->>'state' AS state":""}
     FROM workspace_tools WHERE tenant_id=$1 AND kind=$2
     ${admin?"AND ($3::text='' OR payload->>'state'=$3)":"AND payload->>'state'='published' AND $3::text=''"}
     ORDER BY (payload->>'state'='pending') DESC,coalesce(payload->>'featured','false') DESC,coalesce(payload->>'date',created_at::date::text) DESC,created_at DESC,id DESC LIMIT $4 OFFSET $5`,[tenant,kind,state,size,(page-1)*size]);
   if(compat)return ok(result.rows);
   const settings=await db.query("SELECT payload FROM workspace_tools WHERE tenant_id=$1 AND kind='reviewLinks' ORDER BY created_at DESC LIMIT 1",[tenant]);
   return ok(result.rows,{total:result.rows[0]?.total||0,links:settings.rows[0]?.payload||(tenant===legacy?lgLinks:{}),google:!!config,lg:tenant===legacy,
     company:site?.companyName,slug:site?.branding?.publicPublished?site.branding.publicSlug:null,...(admin?{workspace:tenant}:{})});
 }
 if(!compat&&b.action==='google'){
   if(!config||str(b.token).length>2048)return fail(404,'No Google feed.');
   try{return ok(await google(tenant,config,str(b.token)))}catch{return fail(503,'Google reviews are temporarily unavailable.')}
 }
 if(admin&&b.action==='links'&&!compat){
   let list;try{list=links(b.links)}catch{return fail(400,'Enter official HTTPS profile links only.')}
   await db.transaction(async tx=>{
     await tx.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[tenant+'reviewLinks']);
     const v=[tenant,JSON.stringify(list),req.context.userId];
     const r=await tx.query("UPDATE workspace_tools SET payload=$2::jsonb,actor=$3,updated_at=now() WHERE tenant_id=$1 AND kind='reviewLinks' RETURNING id",v);
     if(!r.rows.length)await tx.query("INSERT INTO workspace_tools(tenant_id,kind,payload,actor) VALUES($1,'reviewLinks',$2::jsonb,$3)",v);
   });
   return ok({saved:true});
 }
 const importing=admin&&!compat&&b.action==='import';
 if(admin&&!importing){
   if(typeof b.id!=='string'||!['approved','published','hidden','feature','unfeature'].includes(b.state))return fail(400,'Invalid action.');
   const feature=['feature','unfeature'].includes(b.state);
   const result=await db.query(`UPDATE workspace_tools SET payload=payload||
    ${feature?"jsonb_build_object('featured',$3::text='feature')":"jsonb_build_object('state',$3::text,'featured',false)"},updated_at=now()
    WHERE tenant_id=$1 AND kind=$2 AND id::text=$4 ${feature?"AND payload->>'state'='published'":""} RETURNING id`,[tenant,kind,b.state,b.id]);
   return result.rows.length?ok({saved:true}):fail(404,'Review unavailable.');
 }
 const rows=importing?b.rows:[b];
 if(!Array.isArray(rows)||!rows.length||rows.length>100||b.consent!==true||b.website)return fail(400,'Confirm permission and submit 1–100 reviews.');
 const valid=rows.map(row=>record(row,importing));
 if(valid.some(x=>!x))return fail(400,'Check names, dates, ratings and review text. Use the separate Google connection for Google reviews.');
 const saved=await db.transaction(async tx=>{
   await tx.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[tenant+kind]);
   let added=0;
   for(const item of valid){
    const result=await tx.query(`INSERT INTO workspace_tools (tenant_id,kind,payload,actor)
     SELECT $1,$2,$3::jsonb,$5 WHERE NOT EXISTS (SELECT 1 FROM workspace_tools WHERE tenant_id=$1 AND kind=$2
      AND lower(regexp_replace(trim(payload->>'text'),'[[:space:]]+',' ','g'))=lower(regexp_replace($4,'[[:space:]]+',' ','g')))
     AND ($6::boolean OR (SELECT count(*) FROM workspace_tools WHERE tenant_id=$1 AND kind=$2 AND actor='visitor' AND created_at>now()-interval '1 hour')<30) RETURNING id`,
     [tenant,kind,JSON.stringify(item),item.text,importing?req.context.userId:'visitor',importing]);
    added+=result.rows.length;
   }
   return added;
 });
 if(importing)return ok({added:saved,duplicates:valid.length-saved});
 if(!saved)return fail(429,'Already received or temporarily full. Please try later.');
 return sendJson(res,201,{data:{state:'pending'}});
}
module.exports={reviews,links,record,google};
