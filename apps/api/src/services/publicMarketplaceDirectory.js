/**
 * Public directory projection. A platform operator must approve each listing
 * after the business consents. Only the server-owned config supplies tenant IDs.
 * No caller-controlled tenant ID, raw settings, contact data, or private record
 * is returned. A listing is rechecked on every request, including publication
 * state, slug ownership, trial state and active published service selection.
 */
const MAX_LISTINGS = 25;
const text = (value, limit) => typeof value === 'string' ? value.trim().slice(0,limit) : '';

function parseApprovedListings(raw) {
  if (!raw || !raw.trim()) return [];
  const rows=JSON.parse(raw);
  if (!Array.isArray(rows) || rows.length>MAX_LISTINGS) throw new Error('Invalid marketplace configuration');
  const slugs=new Set();
  return rows.map(row=>{
    if (!row || typeof row.slug!=='string' || typeof row.tenantId!=='string') throw new Error('Invalid marketplace configuration');
    const slug=row.slug.trim().toLowerCase(),tenantId=row.tenantId.trim();
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length>100 || !tenantId || tenantId.length>128 || slugs.has(slug)) throw new Error('Invalid marketplace configuration');
    slugs.add(slug);
    const codes=row.postalCodes ?? [];
    if (!Array.isArray(codes) || codes.length>30 || codes.some(code=>typeof code!=='string'||!/^\d{5}$/.test(code))) throw new Error('Invalid marketplace configuration');
    return {slug,tenantId,postalCodes:[...new Set(codes)]};
  });
}

async function projectProvider(entry, dependencies) {
  const { getRepositoriesForTenant, resolveOperationalTenantId, isSiteServable }=dependencies;
  const repo=getRepositoriesForTenant(entry.tenantId);
  const settings=await repo.tenantSettings.findPublicBySlug(entry.slug);
  const branding=settings?.branding;
  if (!settings || String(settings.tenantId)!==entry.tenantId || branding?.publicPublished!==true || String(branding.publicSlug||'').toLowerCase()!==entry.slug) return null;
  const trial=await repo.trials.findByTenantId(entry.tenantId);
  if (trial && !isSiteServable(trial).servable) return null;
  const selected=new Set(Array.isArray(branding.publicServiceIds)?branding.publicServiceIds.map(String):[]);
  if (!selected.size) return null;
  const operationalTenant=await resolveOperationalTenantId(repo.store,entry.tenantId);
  let services=await repo.services.list(operationalTenant);
  if (!services.length && operationalTenant!==entry.tenantId) services=await repo.services.list(entry.tenantId);
  // Services are projected only from the currently published selection.
  const names=[...new Set(services.filter(row=>row.active!==false && selected.has(String(row.id)))
    .map(row=>text(branding.publicServicePresentation?.[row.id]?.title || row.name,120)).filter(Boolean))].slice(0,12);
  const companyName=text(settings.companyName,120);
  if (!companyName || !names.length) return null;
  return {
    slug:entry.slug,companyName,
    description:text(branding.publicDescription,400),
    serviceArea:text(branding.publicServiceArea,200),
    postalCodes:entry.postalCodes,
    services:names
  };
}

async function listApprovedProviders(entries,dependencies) {
  const results=[];
  // Constrain database concurrency and reject malformed/oversized configuration.
  for (let start=0;start<entries.length;start+=5) {
    results.push(...await Promise.all(entries.slice(start,start+5).map(entry=>projectProvider(entry,dependencies))));
  }
  return results.filter(Boolean).sort((a,b)=>a.companyName.localeCompare(b.companyName));
}

module.exports={parseApprovedListings,projectProvider,listApprovedProviders,MAX_LISTINGS};
