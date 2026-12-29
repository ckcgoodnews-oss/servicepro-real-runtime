const {validationError}=require('../errors/domainError');

function standardRates(legacy) {
  return {
    version: legacy?'legacy':'v2',
    plans: {
      starter:[4900,legacy?49000:49980],
      professional:legacy?[9900,99000]:[14900,151980],
      enterprise:legacy?[null,null]:[29900,304980]
    },
    extra:legacy?[null,null]:[1500,15300],
    ...(legacy?{premium:[19900,199000]}:{})
  };
}

async function rates(store,tenantId){
  if(store?.type!=='postgres'){
    const row=store?.read?.().tenants?.find(t=>t.tenantKey===tenantId || t.id===tenantId);
    return standardRates(row?.rateCard!=='v2');
  }
  const {rows}=await store.query(
    'SELECT servicepro_rate_card AS version FROM public.tenants WHERE tenant_key=$1 OR id::text=$1 ORDER BY (tenant_key=$1) DESC LIMIT 1',[tenantId]);
  if(!rows.length) throw validationError('Workspace pricing unavailable');
  return standardRates(rows[0].version!=='v2');
}

function quote(card,{plan='professional',billingInterval='monthly',additionalUsers=0}={}){
  if(typeof plan!=='string'||!Object.hasOwn(card.plans,plan)||!['monthly','annual'].includes(billingInterval))
    throw validationError('Choose a valid plan and billing interval.');
  if(!Number.isSafeInteger(additionalUsers)||additionalUsers<0||additionalUsers>10000||
    (additionalUsers && (plan==='enterprise'||card.version==='legacy')))
    throw validationError('Check the number of additional users.');
  const i=Number(billingInterval==='annual');
  const baseCents=card.plans[plan][i];
  return {version:card.version,plan,billingInterval,additionalUsers,currency:'USD',baseCents,
    totalCents:baseCents===null?null:baseCents+additionalUsers*(card.extra[i]||0),
    startingAt:plan==='enterprise',requiresApproval:true};
}
module.exports={rates,standardRates,quote};
