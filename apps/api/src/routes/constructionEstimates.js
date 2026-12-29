const {sendJson}=require('../utils/http');
const {createCrmLeadsRepository}=require('../repositories/crmLeadsRepository');
const {createCustomerRepository}=require('../repositories/customerRepository');
const {createJobRepository}=require('../repositories/jobRepository');
const {randomUUID}=require('node:crypto');

function validImage(value) {
  if(typeof value!=='string'||value.length>300000||!value.startsWith('data:image/jpeg;base64,'))return false;
  const encoded=value.slice(23);
  const data=Buffer.from(encoded,'base64');
  if(data.toString('base64')!==encoded || data.length<64 || data.readUInt16BE(0)!==0xffd8 || data.readUInt16BE(data.length-2)!==0xffd9)return false;
  let frame=false;
  for(let i=2;i+4<data.length;){
    if(data[i]!==255)return false;
    const kind=data[i+1], size=data.readUInt16BE(i+2);
    if(size<2||i+2+size>data.length)return false;
    if(kind===192 || kind===194){
      if(size<8)return false;
      const h=data.readUInt16BE(i+5),w=data.readUInt16BE(i+7);
      frame=h>0&&w>0&&w<=1600&&h<=1600;
    }
    if(kind===218)return frame;
    i+=size+2;
  }
  return false;
}

function validate(fields) {
  const {propertyType='Residential',timeline='',images=[],submissionId=randomUUID()}=fields;
  if(!['Residential','Commercial'].includes(propertyType) ||
     !['','As soon as possible','Within 1 month','1–3 months','3–6 months','Planning ahead'].includes(timeline) ||
     !Array.isArray(images)||images.length>3||!images.every(validImage)||
     typeof submissionId!=='string'||!(/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(submissionId)))return null;
  return {propertyType,timeline,images,submissionId};
}

async function record(tx,tenant,contact,service,details) {
  const {propertyType,timeline,images,submissionId,message,zip}=details;
  await tx.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[tenant+submissionId]);
  const prior=await tx.query('SELECT job_id AS id FROM construction_estimates WHERE tenant_id=$1 AND submission_id=$2',[tenant,submissionId]);
  if(prior.rows.length)return prior.rows[0];
  const [firstName,...rest]=contact.name.split(/\s+/);
  const customer=await createCustomerRepository(tx).create(tenant,{firstName,lastName:rest.join(' ')||'Customer',phone:contact.phone,email:contact.email});
  const job=await createJobRepository(tx).create(tenant,{customerId:customer.id,title:['Quote',service,propertyType,timeline,zip,message].filter(Boolean).join(' · ').slice(0,180),status:'open',priority:'normal'});
  const lead=await createCrmLeadsRepository(tx).create(tenant,{
    ...contact,stage:'new',source:'storefront',service,
    notes:[propertyType,timeline,zip,message].filter(Boolean).join('\n'),
    tags:['construction-estimate']
  });
  await tx.query(`INSERT INTO construction_estimates
    (tenant_id,job_id,lead_id,submission_id,property_type,timeline,description,photos)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb)`,
    [tenant,job.id,lead.id,submissionId,propertyType,timeline,message,JSON.stringify(images)]);
  return job;
}

async function view(req,res,key,id){
  const tenant=req.context.operationalTenantId;
  res.setHeader('Cache-Control','private, no-store');
  if(!tenant||req.context.tenantId!=='lgc_tenant')return sendJson(res,404,{error:{message:'Estimate unavailable'}});
  const sql=`SELECT e.job_id AS "jobId", e.property_type AS "propertyType", e.timeline, e.description, e.photos,
     j.customer_id AS "customerId", j.title, l.stage
     FROM construction_estimates e JOIN jobs j ON j.id=e.job_id AND j.tenant_id=e.tenant_id
     LEFT JOIN crm_leads l ON l.id::text=e.lead_id AND l.tenant_id=e.tenant_id::text
     WHERE e.tenant_id=$1 AND `+(key==='jobs'?'e.job_id::text=$2':'l.id::text=$2');
  const store=require('../repositories/repositoryFactory').getBaseStore();
  const result=await store.query(sql,[tenant,id],{tenantId:tenant});
  return sendJson(res,200,{data:result.rows[0]||null});
}
module.exports={validImage,validate,record,view};
