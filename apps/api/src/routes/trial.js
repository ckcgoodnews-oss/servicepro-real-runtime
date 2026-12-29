const {rates,quote}=require('../services/serviceProPricing');
const crypto = require('crypto');
const { sendJson } = require('../utils/http');
const trialService = require('../services/trialService');

/**
 * POST /api/v1/trial/register
 * Self-service trial registration. No auth required.
 * Rate limited: max 5 registrations per IP per hour.
 */
const registrationAttempts = new Map(); // IP -> { count, resetAt }
const REG_LIMIT = 5;
const REG_WINDOW_MS = 60 * 60 * 1000; // 1 hour

function checkRegistrationRateLimit(req) {
  const ip = req.socket?.remoteAddress || req.headers['x-forwarded-for'] || 'unknown';
  const now = Date.now();
  const entry = registrationAttempts.get(ip);
  if (!entry || now > entry.resetAt) {
    registrationAttempts.set(ip, { count: 1, resetAt: now + REG_WINDOW_MS });
    return true;
  }
  entry.count++;
  if (entry.count > REG_LIMIT) return false;
  return true;
}

async function scope(req,callback){
  const repo=req.context.repositories;
  if(repo.store.type!=='postgres')return callback(repo);
  const factory=require('../repositories/repositoryFactory');
  return factory.getBaseStore().transaction(tx=>callback(factory.createRepositories(tx)));
}

async function deliver(email,token){
  if(process.env.NODE_ENV!=='production' && process.env.EXPOSE_AUTH_TOKENS==='true')return;
  if(!process.env.RESEND_API_KEY || !process.env.EMAIL_FROM)throw Error('Email unavailable');
  const url='https://www.aardvark-enterprises.net/verify-email/#'+token;
  const response=await fetch('https://api.resend.com/emails',{
    method:'POST',signal:AbortSignal.timeout(10000),
    headers:{authorization:'Bearer '+process.env.RESEND_API_KEY,'content-type':'application/json'},
    body:JSON.stringify({from:process.env.EMAIL_FROM,to:[email],subject:'Activate your ServicePro workspace',
      text:'Confirm your email within 24 hours to open your ServicePro trial.\n\n'+url+'\n\nIf you did not request a workspace, ignore this email.'})
  });
  if(!response.ok)throw Error('Email unavailable');
}
function invalid(res,message,status=400){
  return sendJson(res,status,{error:{code:'trial_error',message}});
}
const {platformAdminEmails}=require('../services/platformAdminService');
async function register(req,res){
  if(!checkRegistrationRateLimit(req))return invalid(res,'Too many requests. Please try again later.',429);
  const {email,name,password,companyName,phone,industry,teamSize,source,campaign}=req.body || {};
  const normalized=trialService.normalizeEmail(email);
  const errors=trialService.validateRegistration({email:normalized,name,password,companyName});
  if(errors.length)return invalid(res,errors[0]);
  if([name,companyName,email,password].some(v=>typeof v!=='string'||!v.trim()||v.length>254))return invalid(res,'Check your registration details.');
  const token=trialService.generateVerificationToken();
  const now=new Date().toISOString();
  const created=await scope(req,async r=>{
    if(r.store.type==='postgres')await r.store.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',['trial:'+normalized]);
    const prior=await r.trials.findByEmail(normalized);
    if(platformAdminEmails().includes(normalized) || (prior&&!['expired','cancelled'].includes(prior.status)) ||
       await r.users.findByEmailAnyTenant?.(normalized))return null;
    const workspace=await r.workspaces.create({tenantId:trialService.generateTenantId(companyName),name:companyName.trim()});
    const tenantId=workspace.tenantId;
    const trial=await r.trials.create({id:crypto.randomUUID(),tenantId,email:normalized,name,companyName,
      phone,industry,teamSize,source,campaign,plan:trialService.TRIAL_PLAN,status:'pending_verification',
      verificationTokenHash:trialService.hashToken(token),startedAt:now,expiresAt:trialService.trialExpiresAt(now),
      metadata:{verificationSent:now,
        additionalUsers:Number.isInteger(req.body.additionalUsers)&&req.body.additionalUsers>0&&req.body.additionalUsers<=10000?req.body.additionalUsers:0,
        preferredPlan:['starter','professional'].includes(req.body.plan)?req.body.plan:'',
        billingInterval:req.body.billingInterval==='annual'?'annual':'monthly'}});
    if(!trial)throw Error('Trial creation failed');
    const user=await r.users.create({tenantId,email:normalized,name,password,roles:['owner','admin']});
    if(!user)throw Error('Account creation failed');
    await r.tenantSettings.upsert(tenantId,{companyName,branding:{publicPublished:false}});
    return trial;
  });
  if(!created)return invalid(res,'This email already has an account. Sign in or request another verification link.',409);
  if(process.env.NODE_ENV!=='production'&&process.env.AUTO_VERIFY_TRIAL==='true'){
    req.body={token};
    return verifyEmail(req,res);
  }
  try{await deliver(normalized,token)}catch{return invalid(res,'Your trial is pending. Request a new link on the verification page.',503)}
  const data={status:'pending_verification'};
  if(process.env.NODE_ENV!=='production'&&process.env.EXPOSE_AUTH_TOKENS==='true')data.developmentVerificationToken=token;
  return sendJson(res,201,{data});
}

async function verifyEmail(req,res){
  const {token}=req.body||{};
  if(typeof token!=='string'||!/^[a-f0-9]{64}$/.test(token))return invalid(res,'Invalid verification link.');
  const hash=trialService.hashToken(token);
  const result=await scope(req,async r=>{
    const trial=await r.trials.findByVerificationHash(hash);
    if(!trial||trial.status!=='pending_verification'||platformAdminEmails().includes(trial.email))return null;
    const tenantId=trial.tenant_id||trial.tenantId;
    const sent=Date.parse(trial.metadata?.verificationSent||trial.created_at||trial.createdAt);
    if(!Number.isFinite(sent)||Date.now()-sent>86400000||Date.parse(trial.expires_at||trial.expiresAt)<=Date.now())return null;
    if(r.store.type==='postgres'){
      const locked=await r.store.query("SELECT id FROM trials WHERE id=$1 AND verification_token_hash=$2 AND status='pending_verification' FOR UPDATE",[trial.id,hash]);
      if(!locked.rows.length)return null;
    }
    const user=await r.users.findByEmail(tenantId,trial.email);
    if(!user||user.tenantId!==tenantId)return null;
    const now=new Date().toISOString();
    const pack=(await r.serviceMarketplace.listCatalog()).find(p=>p.itemType==='service_pack'&&p.status==='published'&&p.code==='pack-'+trial.industry);
    if(pack)await r.serviceMarketplace.install(tenantId,{itemId:pack.id,installedBy:user.id});
    await r.moduleAccess.setTenantModules(tenantId,['operations','crm','assets','inventory','billing','analytics','knowledge','communications'],user.id);
    await r.trials.update(trial.id,{verificationTokenHash:'',emailVerifiedAt:now,status:'active',provisionedAt:now,startedAt:now,expiresAt:trialService.trialExpiresAt(now)});
    return {verified:true,installed:pack?.name || ''};
  });
  if(!result)return invalid(res,'This link has expired or already been used. Sign in or request a new link.');
  return sendJson(res,200,{data:result});
}

async function resendVerification(req,res){
  if(!checkRegistrationRateLimit(req))return invalid(res,'Too many requests. Please try again later.',429);
  const email=trialService.normalizeEmail(req.body?.email);
  if(!email)return invalid(res,'Email is required.');
  const token=trialService.generateVerificationToken();
  const accepted=await scope(req,async r=>{
    const t=await r.trials.findByEmail(email);
    if(!t||t.status!=='pending_verification'||Date.parse(t.expires_at||t.expiresAt)<=Date.now())return false;
    if(Date.now()-Date.parse(t.metadata?.verificationSent)<60000)return false;
    await r.trials.update(t.id,{verificationTokenHash:trialService.hashToken(token),metadata:{...t.metadata,verificationSent:new Date().toISOString()}});
    return true;
  });
  if(accepted)try{await deliver(email,token)}catch{return invalid(res,'Email delivery is temporarily unavailable.',503)}
  return sendJson(res,202,{data:{accepted:true}});
}

/**
 * GET /api/v1/trial/status
 * Current trial status. Requires auth.
 */
async function status(req, res) {
  const pricing={...await rates(req.context.repositories.store,req.context.tenantId),workspace:req.context.tenantId};
  const tenantId = req.context.tenantId;
  const trial = await req.context.repositories.trials.findByTenantId(tenantId);
  if(req.context.planAccess?.tier===0)return sendJson(res,200,{data:{pricing,isTrial:false,status:'activation_required',plan:'locked'}});

  if (!trial || (req.context.planAccess?.plan && !req.context.planAccess.trial && req.context.planAccess.tier)) {
    // Not a trial tenant — return active/paid status
    return sendJson(res, 200, { data: { pricing, isTrial: false, status: 'active', plan:req.context.planAccess?.plan||'paid' } });
  }

  const currentStatus = require('../services/trialMarketplaceService').trialStatusFromRecord(trial);
  const remaining = trialService.daysRemaining(trial.expires_at || trial.expiresAt);
  const entitlements = trialService.trialEntitlements();

  return sendJson(res, 200, { data: {
    pricing, additionalUsers:trial.metadata?.additionalUsers, preferredPlan:trial.metadata?.preferredPlan, billingInterval:trial.metadata?.billingInterval,
    isTrial: true,
    status: currentStatus,
    plan: trial.plan || entitlements.plan,
    startedAt: trial.started_at || trial.startedAt,
    expiresAt: trial.expires_at || trial.expiresAt,
    daysRemaining: remaining,
    industry: trial.industry || '',
    companyName: trial.company_name || trial.companyName,
    entitlements
  }});
}

/**
 * GET /api/v1/trial/usage
 * Current usage vs limits. Requires auth.
 */
async function usage(req, res) {
  const tenantId = req.context.tenantId;
  const entitlements = trialService.trialEntitlements();

  // Count resources (graceful — may not have these repos available)
  let customers = 0, jobs = 0, invoices = 0, users = 0;
  try {
    if (req.context.repositories.customers?.count) customers = await req.context.repositories.customers.count(tenantId);
    if (req.context.repositories.jobs?.count) jobs = await req.context.repositories.jobs.count(tenantId);
    if (req.context.repositories.invoices?.count) invoices = await req.context.repositories.invoices.count(tenantId);
    if (req.context.repositories.users?.countByTenant) users = await req.context.repositories.users.countByTenant(tenantId);
  } catch { /* graceful */ }

  return sendJson(res, 200, { data: {
    customers: { used: customers, limit: entitlements.maxCustomers },
    jobs: { used: jobs, limit: entitlements.maxJobs },
    invoices: { used: invoices, limit: entitlements.maxInvoices },
    users: { used: users, limit: entitlements.maxUsers }
  }});
}

/**
 * POST /api/v1/trial/select-industry
 * Set industry for onboarding. Requires auth.
 */
async function selectIndustry(req, res) {
  const { industry } = req.body || {};
  if (!industry) return sendJson(res, 400, { error: { code: 'validation_failed', message: 'industry is required' } });

  const tenantId = req.context.tenantId;
  const trial = await req.context.repositories.trials.findByTenantId(tenantId);
  if (trial) {
    await req.context.repositories.trials.update(trial.id, { industry });
  }

  // Update tenant settings with industry
  if (req.context.repositories.tenantSettings?.updateSettings) {
    await req.context.repositories.tenantSettings.updateSettings(tenantId, { industry });
  }

  // Auto-install matching industry pack if available
  let packInstalled = null;
  try {
    if (req.context.repositories.serviceMarketplace) {
      const catalog = await req.context.repositories.serviceMarketplace.listCatalog();
      const packCode = `pack-${industry.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
      const pack = catalog.find(item =>
        item.itemType === 'service_pack' &&
        (item.code === packCode || (item.industries || []).includes(industry.toLowerCase()))
      );
      if (pack) {
        const existing = await req.context.repositories.serviceMarketplace.listInstallations(tenantId);
        const alreadyInstalled = existing.find(i => i.itemId === pack.id);
        if (!alreadyInstalled) {
          await req.context.repositories.serviceMarketplace.install(tenantId, { itemId: pack.id });
          packInstalled = { id: pack.id, name: pack.name, code: pack.code };
        } else {
          packInstalled = { id: pack.id, name: pack.name, code: pack.code, alreadyInstalled: true };
        }
      }
    }
  } catch { /* graceful — pack installation is optional */ }

  return sendJson(res, 200, { data: { industry, updated: true, packInstalled } });
}

/**
 * POST /api/v1/trial/sample-data
 * Provision sample data. Requires auth.
 */
async function installSampleData(req, res) {
  const tenantId = req.context.tenantId;
  const trial = await req.context.repositories.trials.findByTenantId(tenantId);
  const industry = trial?.industry || req.body?.industry || 'plumbing';

  const manifest = trialService.sampleDataManifest(industry);

  // Create sample customers
  const sampleCustomers = [
    { name: '[Sample] Johnson Family', email: 'sample.johnson@example.com', phone: '555-0101', address: '123 Oak Street' },
    { name: '[Sample] Garcia Residence', email: 'sample.garcia@example.com', phone: '555-0102', address: '456 Elm Avenue' },
    { name: '[Sample] Park Office Complex', email: 'sample.park@example.com', phone: '555-0103', address: '789 Commerce Blvd' },
    { name: '[Sample] Williams Apartment', email: 'sample.williams@example.com', phone: '555-0104', address: '321 River Road #4B' },
    { name: '[Sample] Chen Property Group', email: 'sample.chen@example.com', phone: '555-0105', address: '55 Industrial Park Drive' }
  ];

  let created = { customers: 0, jobs: 0 };
  try {
    if (req.context.repositories.customers?.create) {
      for (const c of sampleCustomers) {
        await req.context.repositories.customers.create({ ...c, tenantId, isSample: true });
        created.customers++;
      }
    }
  } catch { /* graceful */ }

  return sendJson(res, 201, { data: { installed: true, manifest, created } });
}

/**
 * DELETE /api/v1/trial/sample-data
 * Remove all sample data. Requires auth.
 */
async function removeSampleData(req, res) {
  const tenantId = req.context.tenantId;
  // Remove records tagged as sample
  let removed = { customers: 0 };
  try {
    if (req.context.repositories.customers?.removeSample) {
      removed.customers = await req.context.repositories.customers.removeSample(tenantId);
    }
  } catch { /* graceful */ }

  return sendJson(res, 200, { data: { removed: true, counts: removed } });
}

/**
 * GET /api/v1/trial/onboarding
 * Get onboarding checklist progress. Requires auth.
 */
async function getOnboarding(req, res) {
  const tenantId = req.context.tenantId;
  const steps = await req.context.repositories.trials.getOnboardingSteps(tenantId);

  const checklist = trialService.ONBOARDING_STEPS.map(step => {
    const record = steps.find(s => (s.step_key || s.stepKey) === step.key);
    return {
      key: step.key,
      label: step.label,
      sequence: step.sequence,
      status: record ? (record.status || 'pending') : 'pending',
      completedAt: record?.completed_at || record?.completedAt || null
    };
  });

  const completed = checklist.filter(s => s.status === 'completed').length;

  return sendJson(res, 200, { data: {
    steps: checklist,
    completed,
    total: checklist.length,
    allDone: completed === checklist.length
  }});
}

/**
 * PATCH /api/v1/trial/onboarding/:stepKey
 * Mark onboarding step as completed. Requires auth.
 */
async function completeOnboardingStep(req, res, stepKey) {
  const tenantId = req.context.tenantId;
  const userId = req.context.userId;

  const validStep = trialService.ONBOARDING_STEPS.find(s => s.key === stepKey);
  if (!validStep) return sendJson(res, 400, { error: { code: 'invalid_step', message: `Unknown onboarding step: ${stepKey}` } });

  const status = req.body?.status || 'completed';
  const record = await req.context.repositories.trials.upsertOnboardingStep(tenantId, userId, stepKey, status);

  return sendJson(res, 200, { data: { step: stepKey, status, completedAt: record?.completed_at || record?.completedAt } });
}

/**
 * POST /api/v1/trial/upgrade-request
 * Request upgrade or contact sales. Requires auth.
 */
async function upgradeRequest(req, res) {
  const tenantId = req.context.tenantId;
  const {message}=req.body||{};
  const pricing=await rates(req.context.repositories.store,tenantId);
  let estimate;
  try { estimate=quote(pricing,req.body||{}); }
  catch(err){return invalid(res,err.message);}
  if((req.body?.version && req.body.version!==pricing.version) || (req.body?.workspace && req.body.workspace!==tenantId))
    return invalid(res,'Workspace changed. Reload pricing before requesting an upgrade.',409);

  const trial = await req.context.repositories.trials.findByTenantId(tenantId);

  // Record the upgrade intent
  const request = {
    tenantId,
    userId: req.context.userId,
    email: req.context.email,
    requestedPlan: estimate.plan, estimate,
    message: message || '',
    trialId: trial?.id || null,
    requestedAt: new Date().toISOString()
  };

  try {
    await req.context.repositories.audit.create(tenantId,{
      actorId:req.context.userId,actorType:'user',action:'trial.upgrade_requested',metadata:request
    });
  } catch {
    return invalid(res,'Could not save the upgrade request. Please retry.',503);
  }

  return sendJson(res, 200, { data: {
    accepted: true,
    message: 'Your upgrade request has been received. Our team will contact you within 1 business day.',
    request
  }});
}

/**
 * POST /api/v1/trial/convert
 * Convert trial to paid (admin action or payment confirmation). Requires auth.
 */
async function convert(req, res) {
  const tenantId = req.context.tenantId;
  const trial = await req.context.repositories.trials.findByTenantId(tenantId);
  if (!trial) return sendJson(res, 404, { error: { code: 'not_found', message: 'No trial found for this tenant' } });

  const now = new Date().toISOString();
  await req.context.repositories.trials.update(trial.id, {
    convertedAt: now,
    status: 'converted'
  });

  return sendJson(res, 200, { data: {
    converted: true,
    tenantId,
    convertedAt: now,
    message: 'Your trial has been converted to a paid subscription. All your data has been preserved.'
  }});
}

/**
 * GET /api/v1/trial/help
 * Trial-specific help content and tutorials. Requires auth.
 */
async function help(req, res) {
  const tutorials = [
    { id: 'quick-start', title: 'Five-minute quick start', description: 'Get ServicePro running in 5 minutes.', url: '/documentation#quick-start', duration: '5 min' },
    { id: 'first-customer', title: 'Create your first customer', description: 'Add a customer with contact details and service history.', url: '/customers', duration: '2 min', guided: true },
    { id: 'schedule-job', title: 'Schedule your first job', description: 'Create an appointment and assign a technician.', url: '/scheduling', duration: '3 min', guided: true },
    { id: 'dispatch', title: 'Dispatch a technician', description: 'Assign work and track status in real time.', url: '/dispatch', duration: '2 min', guided: true },
    { id: 'work-order', title: 'Complete a work order', description: 'Walk through the full job lifecycle.', url: '/jobs', duration: '5 min', guided: true },
    { id: 'invoice', title: 'Create and send an invoice', description: 'Generate an invoice and record payment.', url: '/invoices', duration: '3 min', guided: true },
    { id: 'portal', title: 'Preview the customer portal', description: 'See what your customers see.', url: '/portal', duration: '2 min' },
    { id: 'storefront', title: 'Build your storefront', description: 'Create a professional website for your business.', url: '/storefront-builder', duration: '10 min' },
    { id: 'team', title: 'Invite your team', description: 'Add technicians and office staff.', url: '/team', duration: '3 min' },
    { id: 'trial-info', title: 'Understand your trial', description: 'What\'s included, limits, and how to upgrade.', url: '/documentation#trial', duration: '3 min' },
    { id: 'upgrade', title: 'Upgrade your account', description: 'Choose a plan and continue with ServicePro.', url: '/settings/upgrade', duration: '2 min' }
  ];

  return sendJson(res, 200, { data: { tutorials, total: tutorials.length } });
}

module.exports = {
  register,
  verifyEmail,
  resendVerification,
  status,
  usage,
  selectIndustry,
  installSampleData,
  removeSampleData,
  getOnboarding,
  completeOnboardingStep,
  upgradeRequest,
  convert,
  help
};
