const {sendJson}=require('../utils/http');
const {getRepositoriesForTenant}=require('../repositories/repositoryFactory');
const {resolveOperationalTenantId}=require('../services/tenantResolver');
const {isSiteServable}=require('../services/trialMarketplaceService');
const {parseApprovedListings,listApprovedProviders}=require('../services/publicMarketplaceDirectory');

async function directory(_req,res) {
  res.setHeader('cache-control','no-store');
  try {
    const approved=parseApprovedListings(process.env.PUBLIC_MARKETPLACE_LISTINGS);
    const data=await listApprovedProviders(approved,{getRepositoriesForTenant,resolveOperationalTenantId,isSiteServable});
    return sendJson(res,200,{data});
  } catch {
    // Do not expose tenant identifiers, configuration or database detail.
    return sendJson(res,503,{error:{code:'directory_unavailable',message:'The service finder is temporarily unavailable.'}});
  }
}
module.exports={directory};
