const jobs = require('../data/marketplaceJobs.json');
const { defaultMarketplaceItems } = require('../data/serviceMarketplaceCatalog');
const catalog = new Map(defaultMarketplaceItems().map(pack=>[pack.code,pack]));

// No customer or tenant data is needed when building a pack's search suggestions.
function research(pack) {
  if (pack?.itemType !== 'service_pack') return [];
  const industry = String(pack.name || '').replace(/ (Operations )?Pack$/, '');
  return (pack.features || []).map((name,index)=>{
    const code = String(pack.code || 'service').replace(/^pack-/, '').toUpperCase() + '-' + (index+1);
    const match = catalog.get(pack.code)?.features.indexOf(name) ?? -1;
    const term = jobs[pack.code]?.[match];
    const keywords = Array.isArray(term) ? term : [term || name, (term || name)+' estimate'];
    return {code,name,industry,keywords};
  });
}
function setup(pack) {
  const services = research(pack);
  return services.length ? { seo: { services } } : {};
}
module.exports = { research, setup };
