const { sendJson } = require('../utils/http');
const { resolveOperationalTenantId } = require('../services/tenantResolver');
const { createCustomerRepository } = require('../repositories/customerRepository');
const { createJobRepository } = require('../repositories/jobRepository');

async function library(req,res) {
  const {tenantId,repositories} = req.context;
  res.setHeader('Cache-Control','private, no-store');
  const photos = repositories.store.type === 'postgres'
    ? (await repositories.store.query('SELECT id,label,content FROM construction_photos WHERE tenant_id=$1 ORDER BY label',[tenantId])).rows
    : [];
  return sendJson(res,200,{data:photos.map(p=>({id:p.id,label:p.label,src:'data:image/webp;base64,'+p.content.toString('base64')}))});
}

async function galleryRows(store,tenant,ids,image) {
  if (tenant !== 'lgc_tenant' || !ids.length || store.type!=='postgres') return [];
  const params=[tenant,ids];
  const fields=image ? (image[3]==='thumb' ? 'thumbnail AS content':'content') : 'id,service_id AS "serviceId"';
  if (image) params.push(image[2]);
  const result=await store.query('SELECT '+fields+' FROM construction_gallery WHERE tenant_id=$1 AND service_id=ANY($2::uuid[]) AND published=true '+
    (image?'AND id::text=$3':'ORDER BY position'),params);
  return result.rows;
}

async function marketplace(req, res, slug, photoId, galleryImage) {
  const reject = (status, message) => sendJson(res, status, { error: { message } });
  const unavailable = () => reject(404, 'Marketplace unavailable');
  if (!slug || !['GET','POST'].includes(req.method)) return unavailable();
  let repos = req.context.repositories;
  const settings = await repos.tenantSettings.findPublicBySlug(slug);
  const tenant = settings?.tenantId;
  if (!tenant || settings.branding?.publicPublished !== true) return unavailable();
  if (repos.store.type === 'postgres') {
    repos = require('../repositories/repositoryFactory').getRepositoriesForTenant(tenant);
  }
  const pack = (await repos.serviceMarketplace.listCatalog()).find(i=>i.code==='pack-construction' && i.status==='published');
  if (!pack || !(await repos.serviceMarketplace.listInstallations(tenant)).some(i=>i.itemId===pack.id && i.status==='active')) return unavailable();
  const trial = await repos.trials.findByTenantId(tenant);
  if (trial && !require('../services/trialMarketplaceService').isSiteServable(trial).servable) return unavailable();

  const entitlement=await require('../middleware/planGuard').access(repos,tenant);
  if(!entitlement.tier)return unavailable();
  const {publicServicePresentation={}}=settings.branding;
  const publicServiceIds=Array.isArray(settings.branding.publicServiceIds)?settings.branding.publicServiceIds.slice(0,entitlement.limit):null;
  if (!Array.isArray(publicServiceIds)) return unavailable();
  const catalog = await repos.services.list(tenant);
  const visible = catalog.filter(s=>s.active!==false && publicServiceIds.includes(s.id));
  const gallery = req.method==='GET' && !photoId
    ? await galleryRows(repos.store,tenant,visible.map(s=>s.id),galleryImage) : [];
  if (galleryImage) {
    if (!gallery.length) return unavailable();
    res.setHeader('Content-Type','image/webp');
    res.setHeader('Cache-Control','private, max-age=120');
    return res.end(gallery[0].content);
  }
  const selectedPhotos = visible
    .map(s=>publicServicePresentation[s.id]?.photoId).filter(id=>typeof id==='string' && /^[a-f0-9-]{36}$/.test(id));
  if(photoId && !selectedPhotos.includes(photoId)) return unavailable();
  const photos = selectedPhotos.length && repos.store.type==='postgres'
    ? (await repos.store.query(photoId
      ? 'SELECT id,content FROM construction_photos WHERE tenant_id=$1 AND id::text=$2'
      : 'SELECT id FROM construction_photos WHERE tenant_id=$1 AND id::text=ANY($2::text[])',
      [tenant,photoId || selectedPhotos])).rows : [];
  if(photoId) {
    if(!photos.length) return unavailable();
    res.setHeader('Content-Type','image/webp');
    res.setHeader('Cache-Control','private, no-store');
    return res.end(photos[0].content);
  }
  const services = catalog
    .filter(s => s.active !== false && publicServiceIds.includes(s.id))
    .map(s => {
      const display = publicServicePresentation[s.id] || {};
      const fields = {};
      const projects = gallery.filter(p=>p.serviceId===s.id).map(p=>p.id);
      if (projects.length) fields.projects=projects;
      for (const key of ['seoTitle','startingPrice','pageHeadline','pageBody','benefits']) {
        if (typeof display[key] === 'string') fields[key] = display[key].trim();
      }
      if (typeof display.imageUrl === 'string' && /^\/storefront\/[a-z0-9_./-]+$/i.test(display.imageUrl) && !display.imageUrl.includes('..')) {
        fields.imageUrl = display.imageUrl;
      }
      if (photos.some(p=>p.id===display.photoId)) {
        fields.imageUrl = '/api/public/construction/'+encodeURIComponent(slug)+'/photos/'+display.photoId;
      }
      return { ...fields, id: s.id, trade: /^CONSTRUCTION-[1-8]$/.test(s.code) ? Number(s.code.split('-')[1]) : null, name: display.title || s.name, description: display.description || '' };
    });
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'GET') return sendJson(res, 200, { data: { ...(!entitlement.legacy&&!entitlement.trial?{workspaceTools:true,whiteLabel:entitlement.tier===3&&settings.branding.hideServicePro===true}:{}),companyName: settings.companyName, ...(tenant === 'lgc_tenant' ? { design: 'greenwood',
    headline:settings.branding.publicTagline || '',description:settings.branding.publicDescription || '',
    primary:settings.branding.primaryColor,accent:settings.branding.secondaryColor } : {}), area: settings.branding.publicServiceArea, services } });
  const { name, phone, email = '', message='', serviceId, zip='' } = req.body || {};
  const service = services.find(s => s.id === serviceId);
  const valid = (v, max) => typeof v === 'string' && v.trim() && v.length <= max;
  const lgc=tenant==='lgc_tenant';
  if (!service || !valid(name, 90) || (lgc ? typeof message!=='string'||message.length>1200 : !valid(message,110)) || typeof email !== 'string' ||
      (email && (!valid(email, 200) || !/^[^@\s]+@[^@\s]+\.\S+$/.test(email))) ||
      !valid(phone, 25) || !/^[+() .0-9-]+$/.test(phone) || !/^1?\d{10}$/.test(phone.replace(/\D/g,'')) ||
      typeof zip !== 'string' || (!(lgc && !zip) && !/^\d{5}$/.test(zip))) {
    return reject(400, 'Check the service and contact details.');
  }
  const id = await resolveOperationalTenantId(repos.store, tenant);
  if(lgc){
    const estimates=require('./constructionEstimates');
    const details=estimates.validate(req.body);
    if(!details) return reject(400,'Please check your project details and attach up to three images.');
    const store=require('../repositories/repositoryFactory').getBaseStore();
    const job=await store.transaction(tx=>estimates.record(tx,id,
      {name:name.trim(),phone:phone.trim(),email:email.trim()},service.name,
      {...details,message:message.trim(),zip}),{tenantId:id});
    return sendJson(res,201,{data:{requestId:job.id}});
  }
  const [firstName, ...rest] = name.trim().split(/\s+/);
  const title = 'Quote · ' + service.name + ' · ' + zip + ' · ' + message.trim();
  if (title.length > 180) return reject(400, 'Please shorten your project summary.');
  async function save(customers, jobs) {
    const customer = await customers.create(id, { firstName, lastName: rest.join(' ') || 'Customer', email: email.trim(), phone: phone.trim() });
    return jobs.create(id, { customerId: customer.id, title, status: 'open', priority: 'normal' });
  }
  const job = repos.store.type === 'postgres'
    ? await require('../repositories/repositoryFactory').getBaseStore().transaction(tx => save(createCustomerRepository(tx), createJobRepository(tx)), {tenantId:id})
    : await save(repos.customers, repos.jobs);
  return sendJson(res, 201, { data: { requestId: job.id } });
}

module.exports = { marketplace, library, galleryRows };
