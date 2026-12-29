const { sendJson } = require('../utils/http');
const { resolveOperationalTenantId } = require('../services/tenantResolver');

const industryHeroMap = {
  market_plumbing: '/storefront/industries/plumbing.svg',
  market_hvac: '/storefront/industries/hvac.svg',
  market_carpet: '/storefront/industries/carpet-cleaning.svg',
  market_landscape: '/storefront/industries/landscaping.svg',
  market_electrical: '/storefront/industries/electrical.svg',
  market_residential_cleaning: '/storefront/industries/residential-cleaning.svg',
  market_commercial_cleaning: '/storefront/industries/commercial-cleaning.svg',
  market_pest_control: '/storefront/industries/pest-control.svg',
  market_roofing: '/storefront/industries/roofing.svg',
  market_garage_door: '/storefront/industries/garage-door.svg',
  market_appliance_repair: '/storefront/industries/appliance-repair.svg',
  market_handyman: '/storefront/industries/handyman.svg',
  market_painting: '/storefront/industries/painting.svg',
  market_pressure_washing: '/storefront/industries/pressure-washing.svg',
  market_pool_spa: '/storefront/industries/pool-spa.svg',
  market_locksmith_security: '/storefront/industries/locksmith-security.svg',
  market_tree_care: '/storefront/industries/tree-care.svg',
  market_snow_removal: '/storefront/industries/snow-removal.svg',
  market_irrigation: '/storefront/industries/irrigation.svg',
  market_septic: '/storefront/industries/septic.svg',
  market_chimney_fireplace: '/storefront/industries/chimney-fireplace.svg',
  market_solar: '/storefront/industries/solar.svg',
  market_home_inspection: '/storefront/industries/home-inspection.svg',
  market_restoration: '/storefront/industries/restoration.svg',
  market_moving: '/storefront/industries/moving.svg',
  market_junk_removal: '/storefront/industries/junk-removal.svg',
  market_window_gutter: '/storefront/industries/window-gutter.svg',
  market_flooring: '/storefront/industries/flooring.svg',
  market_property_maintenance: '/storefront/industries/property-maintenance.svg',
  market_fencing: '/storefront/industries/fencing.svg'
};

function defaultHeroForPack(packId) {
  return industryHeroMap[packId] || '/storefront/field-service-hero.png';
}

const themes = [
  { slug: 'evergreen', name: 'Modern Field Service', config: { primary: '#176b5b', secondary: '#b9e55b' } },
  { slug: 'clean-trades', name: 'Clean Trades', config: { primary: '#155e9a', secondary: '#eef6fb' } },
  { slug: 'corporate-fleet', name: 'Corporate Fleet', config: { primary: '#24364b', secondary: '#e9a23b' } }
];

async function context(req, slug) {
  const settings = await req.context.repositories.tenantSettings.findPublicBySlug(String(slug || '').trim());
  if (!settings) return null;
  const a=await require('../middleware/planGuard').access(req.context.repositories,settings.tenantId);
  if(!a.tier)return null;
  if(!a.legacy){
    settings.branding={...settings.branding,publicServiceIds:(settings.branding.publicServiceIds||[]).slice(0,a.limit)};
  }
  let operationalTenant;
  try {
    operationalTenant = await resolveOperationalTenantId(req.context.repositories.store, settings.tenantId);
  } catch {
    operationalTenant = settings.tenantId;
  }
  return { settings, operationalTenant, access:a };
}

async function profile(req, res, slug) {
  const value = await context(req, slug);
  if (!value) {
    return sendJson(res, 404, {
      error: {
        code: 'storefront_not_found',
        message: 'This business page is not published. Confirm the storefront URL and publish it in Storefront Builder.'
      }
    });
  }
  const { settings, operationalTenant } = value;

  // Check trial expiration — if expired, return branded CTA page
  try {
    const trial = await req.context.repositories.trials.findByTenantId(settings.tenantId);
    if (trial) {
      const { isSiteServable, expiredSiteResponse } = require('../services/trialMarketplaceService');
      const check = isSiteServable(trial);
      if (!check.servable && check.reason === 'expired') {
        return sendJson(res, 200, { data: expiredSiteResponse(trial) });
      }
    }
  } catch { /* graceful — serve normally if trial check fails */ }

  const branding = settings.branding || {};
  const presentation = branding.publicServicePresentation || {};
  let services = await req.context.repositories.services.list(operationalTenant);
  if (!services.length && String(settings.tenantId) !== String(operationalTenant)) {
    services = await req.context.repositories.services.list(settings.tenantId);
  }
  let construction = false;
  if (settings.branding?.constructionHomepage === true) {
    const market = req.context.repositories.serviceMarketplace;
    const pack = (await market.listCatalog()).find(item=>item.code==='pack-construction' && item.status==='published');
    construction = Boolean(pack && (await market.listInstallations(settings.tenantId)).some(row=>row.itemId===pack.id && row.status==='active'));
  }
  const labels = new Map();
  try {
    const market = req.context.repositories.serviceMarketplace;
    const installed = await market.listInstallations(settings.tenantId);
    const active = new Set(installed.filter(i=>i.status==='active').map(i=>i.itemId));
    for(const pack of await market.listCatalog()){
      if(!active.has(pack.id) || pack.itemType!=='service_pack')continue;
      const industry=pack.name.replace(/ (Operations )?Pack$/, '');
      for(const feature of pack.features || [])labels.set(feature,industry);
    }
  } catch { /* A custom storefront can operate without a marketplace pack. */ }
  let defaultHero = '/storefront/field-service-hero.png';
  try {
    const installations = await req.context.repositories.serviceMarketplace.listInstallations(operationalTenant);
    const activePack = installations.find(i => i.status === 'active');
    if (activePack) defaultHero = defaultHeroForPack(activePack.itemId);
  } catch {}
  return sendJson(res, 200, {
    data: {
      construction,
      ...(!value.access.legacy&&!value.access.trial?{workspaceTools:true,customDomainEnabled:value.access.tier>=2,whiteLabel:value.access.tier===3&&branding.hideServicePro===true}:{}),
      slug: branding.publicSlug || slug,
      companyName: settings.companyName,
      contactEmail: settings.supportEmail,
      contactPhone: settings.supportPhone,
      description: branding.publicDescription || '',
      tagline: branding.publicTagline || '',
      serviceArea: branding.publicServiceArea || '',
      hours: branding.publicHours || '',
      logoUrl: branding.logoUrl || '',
      heroImageUrl: branding.heroImageUrl || defaultHero,
      theme: themes.find(item => item.slug === branding.publicTheme) || themes[0],
      primaryColor: branding.primaryColor || '',
      secondaryColor: branding.secondaryColor || '',
      services: services
        .filter(item => item.active !== false && (branding.publicServiceIds || []).includes(item.id))
        .map(item => ({
          id: item.id,
          seoTitle: presentation[item.id]?.seoTitle || '',
          searchLabel: labels.has(presentation[item.id]?.title || item.name)
            ? (presentation[item.id]?.title || item.name)+' | '+labels.get(presentation[item.id]?.title || item.name) : '',
          name: presentation[item.id]?.title || item.name,
          description: presentation[item.id]?.description || item.description,
          imageUrl: presentation[item.id]?.imageUrl || '',
          pageHeadline: presentation[item.id]?.pageHeadline || `${presentation[item.id]?.title || item.name} you can depend on`,
          pageBody: presentation[item.id]?.pageBody || `Get dependable ${(presentation[item.id]?.title || item.name).toLowerCase()} from experienced local professionals.`,
          benefits: String(presentation[item.id]?.benefits || '')
            .split('\n').map(value => value.trim()).filter(Boolean),
          startingPrice: presentation[item.id]?.startingPrice
            ?? (Number(item.basePrice) > 0 ? `Starting at $${Number(item.basePrice).toFixed(0)}` : '')
        }))
    }
  });
}

async function requestService(req, res, slug) {
  const value = await context(req, slug);
  if (!value) return sendJson(res, 404, { error: { code: 'storefront_not_found', message: 'Storefront not found' } });
  const { name, email, phone, serviceId, message } = req.body || {};
  if(!value.access.legacy&&serviceId&&!value.settings.branding.publicServiceIds.includes(serviceId))
    return sendJson(res,404,{error:{message:'Service unavailable'}});
  if (!name || (!email && !phone) || !message) {
    return sendJson(res, 400, { error: { code: 'validation_failed', message: 'Name, email or phone, and request details are required' } });
  }
  const parts = String(name).trim().split(/\s+/);
  const customer = await req.context.repositories.customers.create(value.operationalTenant, {
    firstName: parts.shift() || 'Prospective',
    lastName: parts.join(' ') || 'Customer',
    email: email || '',
    phone: phone || ''
  });
  const job = await req.context.repositories.jobs.create(value.operationalTenant, {
    customerId: customer.id,
    title: `Website request: ${message}`.slice(0, 180),
    serviceId: serviceId || '',
    status: 'open',
    priority: 'normal'
  });
  return sendJson(res, 201, { data: { requestId: job.id, message: 'Your request has been received.' } });
}

function listThemes(req, res) {
  return sendJson(res, 200, { data: themes });
}

async function starterServices(req, res) {
  const catalog = await req.context.repositories.serviceMarketplace.listCatalog();
  const installations = await req.context.repositories.serviceMarketplace.listInstallations(req.context.tenantId);
  const activeIds = new Set(installations.filter(row => row.status === 'active').map(row => row.itemId));
  const pack = catalog.find(item => item.code === 'pack-construction' && activeIds.has(item.id))
    || catalog.find(item => item.itemType === 'service_pack' && activeIds.has(item.id));
  const names = pack?.features?.length ? pack.features : ['Consultation', 'Repair service', 'Preventive maintenance'];
  const packCode = pack?.code || 'service';
  return sendJson(res, 200, {
    data: {
      seoTopics: catalog.filter(item=>activeIds.has(item.id) && item.itemType==='service_pack').flatMap(item=>{
        const saved=installations.find(row=>row.status==='active' && row.itemId===item.id)?.configuration?.seo?.services;
        return Array.isArray(saved) ? saved : require('../services/marketplaceSeo').research(item);
      }),
      siteType: pack ? { id: pack.id, name: pack.name, description: pack.description } : null,
      services: names.map((name, index) => {
        const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
        return {
          code: `${String(packCode).replace(/^pack-/, '').toUpperCase()}-${index + 1}`,
          name,
          description: `Professional ${name.toLowerCase()} from experienced local service specialists.`,
          imageUrl: packCode==='pack-construction' ? '' : `/storefront/services/${packCode}/${slug}.jpg`
        };
      })
    }
  });
}

module.exports = { profile, requestService, listThemes, starterServices, themes };
