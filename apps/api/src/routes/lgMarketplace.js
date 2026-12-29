const { sendJson } = require('../utils/http');
const { resolveOperationalTenantId } = require('../services/tenantResolver');
const { createCustomerRepository } = require('../repositories/customerRepository');
const { createJobRepository } = require('../repositories/jobRepository');

async function marketplace(req, res, slug) {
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
  const id = await resolveOperationalTenantId(repos.store, tenant);
  const { publicServiceIds, publicServicePresentation = {} } = settings.branding;
  if (!Array.isArray(publicServiceIds)) return unavailable();
  const services = (await repos.services.list(tenant))
    .filter(s => s.active !== false && publicServiceIds.includes(s.id))
    .map(s => {
      const display = publicServicePresentation[s.id] || {};
      const fields = {};
      for (const key of ['startingPrice','pageHeadline','pageBody','benefits']) {
        if (typeof display[key] === 'string') fields[key] = display[key].trim();
      }
      if (typeof display.imageUrl === 'string' && /^\/storefront\/[a-z0-9_./-]+$/i.test(display.imageUrl) && !display.imageUrl.includes('..')) {
        fields.imageUrl = display.imageUrl;
      }
      return { ...fields, id: s.id, trade: /^CONSTRUCTION-[1-8]$/.test(s.code) ? Number(s.code.split('-')[1]) : null, name: display.title || s.name, description: display.description || '' };
    });
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'GET') return sendJson(res, 200, { data: { companyName: settings.companyName, area: settings.branding.publicServiceArea, services } });
  const { name, phone, email = '', message, serviceId, zip } = req.body || {};
  const service = services.find(s => s.id === serviceId);
  const valid = (v, max) => typeof v === 'string' && v.trim() && v.length <= max;
  if (!service || !valid(name, 90) || !valid(message, 110) || typeof email !== 'string' ||
      (email && (!valid(email, 200) || !/^[^@\s]+@[^@\s]+\.\S+$/.test(email))) ||
      !valid(phone, 25) || !/^[+() .0-9-]+$/.test(phone) || !/^1?\d{10}$/.test(phone.replace(/\D/g,'')) ||
      typeof zip !== 'string' || !/^\d{5}$/.test(zip)) {
    return reject(400, 'Check the service and contact details.');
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

module.exports = { marketplace };
