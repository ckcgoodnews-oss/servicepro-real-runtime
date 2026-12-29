'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { authFetch } from '@/auth/session';

interface Plan {
  name: string;
  key:'starter'|'professional'|'enterprise';
  features: string[];
  recommended?: boolean;
}

const PLANS: Plan[] = [
  {
    name: 'Starter',
    key: 'starter',
    features: ['3 users', '100 active jobs', 'Customers', 'Scheduling', 'Invoicing']
  },
  {
    name: 'Professional',
    key: 'professional',
    recommended: true,
    features: ['12 users', '500 active jobs', 'Everything in Starter', 'Dispatch', 'Estimates', 'Customer portal', 'Reporting']
  },
  {
    name: 'Enterprise',
    key: 'enterprise',
    features: ['Unlimited users', 'Unlimited jobs', 'Everything in Professional', 'Priority support', 'Discuss integrations and optional AI with sales']
  }
];

type Pricing = {
  version:'legacy'|'v2';
  workspace:string;
  plans:Record<Plan['key'],(number|null)[]>;
  extra:(number|null)[];
  premium?:number[];
};
const money=(cents:number)=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',minimumFractionDigits:cents%100?2:0}).format(cents/100);
export function UpgradeWorkspace() {
  const [signIn,setSignIn]=useState(false);
  const [annual,setAnnual]=useState(false);
  const [extra,setExtra]=useState(0);
  const [error,setError]=useState('');
  const [pricing,setPricing]=useState<Pricing|null>(null);
  const [selectedPlan, setSelectedPlan] = useState('');
  const index=annual?1:0;
  const unit=annual?'/year':'/month';
  const selected=PLANS.find(p=>p.key===selectedPlan);
  const allowExtra=pricing?.version==='v2' && selectedPlan!=='enterprise';
  const base=selected && pricing?.plans[selected.key][index];
  const total=base==null?null:base+(allowExtra?extra*(pricing?.extra[index]||0):0);
  const [trialStatus, setTrialStatus] = useState<{ isTrial: boolean; daysRemaining: number; plan: string } | null>(null);
  const [message, setMessage] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    authFetch('/api/v1/trial/status')
      .then(async r=>{
        if(r.status===401){setSignIn(true);return;}
        if(!r.ok) throw Error();
        const {data}=await r.json();
        if(!data?.pricing) throw Error();
        setTrialStatus(data);
        setPricing(data.pricing);
        if(data.pricing.version==='v2' && data.additionalUsers)setExtra(data.additionalUsers);
        setAnnual(data.billingInterval==='annual');
        if(PLANS.some(p=>p.key===data.preferredPlan))setSelectedPlan(data.preferredPlan);
      })
      .catch(()=>setError('Could not load workspace pricing. Reload the page to retry.'));
  }, []);

  async function submitUpgrade(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await authFetch('/api/v1/trial/upgrade-request', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ plan:selectedPlan, message, version:pricing?.version, workspace:pricing?.workspace,
          billingInterval:annual?'annual':'monthly',additionalUsers:allowExtra?extra:0 })
      });
      const body = await res.json();
      if (res.ok) setSubmitted(true);
      else throw new Error(body.error?.message || 'Request failed');
     } catch(err) {
      setError(err instanceof Error?err.message:'Please retry.');
    } finally {
      setBusy(false);
    }
  }

  if(signIn) return <main className="workspace upgrade-workspace">
    <section className="panel">
      <h1>Sign in to see your workspace pricing</h1>
      <p>Existing customers keep their current rates. Sign in to review your plan and request changes.</p>
      <a className="button" href="/login/">Sign in</a> <a href="/#pricing">See new customer pricing</a>
    </section>
  </main>;

  if (submitted) {
    return (
      <div className="workspace upgrade-workspace">
        <div className="panel">
          <h1>Upgrade request received</h1>
          <p>Our team will contact you within 1 business day to discuss your plan and get you set up.</p>
          <p>Your current service and charges stay unchanged until you agree to the upgrade.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="workspace upgrade-workspace">
      <div className="panel">
        <h1>Choose your plan</h1>
        <p>Already have a one-time owner key? <a href="/activate-access/">Activate your workspace</a></p>
        <a href="/#compare">Compare new customer features and setup requirements</a>
        {trialStatus?.isTrial && (
          <p className="muted">
            You have {trialStatus.daysRemaining} day{trialStatus.daysRemaining === 1 ? '' : 's'} remaining on your {trialStatus.plan} trial.
            All your data will be preserved when you upgrade.
          </p>
        )}
      </div>

      {error && <p role="alert">{error}</p>}
      {pricing && <>
      <div className="panel">
        <label>Billing period
          <select value={index} onChange={e=>setAnnual(e.target.value==='1')}>
            <option value="0">Monthly</option>
            <option value="1">{pricing.version==='legacy'?'Annual':'Annual (save 15%)'}</option>
          </select>
        </label>
        {pricing.version==='legacy'?<p>Grandfathered pricing applies to this workspace. Your current terms stay in place, including any custom arrangements. {pricing.premium && 'Legacy Premium remains '+money(pricing.premium[index])+unit+'.'}</p>:
        <p>Additional users on Starter and Professional cost {money(pricing.extra[index]||0)}{unit} each.</p>}
      </div>
      <div className="plans-grid">
        {PLANS.map(plan => (
          <div
            key={plan.name}
            className={`plan-card ${plan.recommended ? 'plan-recommended' : ''} ${selectedPlan === plan.name.toLowerCase() ? 'plan-selected' : ''}`}
            onClick={() => setSelectedPlan(plan.name.toLowerCase())}
            role="button"
            tabIndex={0}
            onKeyDown={e => { if (e.key === 'Enter') setSelectedPlan(plan.name.toLowerCase()); }}
          >
            {plan.recommended && <span className="plan-badge">Recommended</span>}
            <h2>{plan.name}</h2>
            <p className="plan-price">{pricing.plans[plan.key][index]==null?'Custom':(plan.key==='enterprise'?'From ':'')+money(pricing.plans[plan.key][index]!)+unit}</p>
            <ul>
              {plan.features.map(f => <li key={f}>✓ {f}</li>)}
            </ul>
            <button
              className={`button ${plan.recommended ? '' : 'button-outline'}`}
              onClick={(e) => { e.stopPropagation(); setSelectedPlan(plan.name.toLowerCase()); }}
            >
              {plan.key === 'enterprise' ? 'Contact sales' : 'Select'}
            </button>
          </div>
        ))}
      </div>

      {selectedPlan && (
        <form className="panel upgrade-form" onSubmit={submitUpgrade}>
          <h2>Request upgrade to {selectedPlan}</h2>
          {allowExtra && <label>Additional users above the included limit
            <input type="number" value={extra} min={0} max={10000} step={1} onChange={e=>setExtra(Number(e.target.value))}/>
          </label>}
          {total!==null && <p aria-live="polite">{selectedPlan==='enterprise'?'Starting at ':'Estimated total '}{money(total)}{unit}</p>}
          <label>
            Anything you&apos;d like us to know? (optional)
            <textarea name="message" value={message} onChange={e => setMessage(e.target.value)} rows={3} placeholder="Questions, timeline, specific needs..." />
          </label>
          <button className="button" type="submit" disabled={busy}>
            {busy ? 'Submitting...' : 'Request upgrade'}
          </button>
          <p className="muted">No credit card required to request. Our team will reach out to finalize.</p>
        </form>
      )}
      </>}
    </div>
  );
}
