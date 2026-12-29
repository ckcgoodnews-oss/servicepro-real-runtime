'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { apiUrl, saveSession, type AuthSession } from '@/auth/session';
import items from '@/data/blueprints.json';
import { PasswordInput } from '@/components/PasswordInput';

const INDUSTRIES = [
  'Plumbing', 'HVAC', 'Electrical', 'Landscaping', 'Cleaning',
  'Roofing', 'Pest Control', 'Appliance Repair', 'Restoration',
  'Property Maintenance', 'Moving', 'Junk Removal', 'Painting',
  'Flooring', 'Fencing', 'Pool Service', 'Garage Door', 'Locksmith',
  'Handyman', 'Concrete & Masonry', 'Insulation', 'Glass & Mirror',
  'Elevator & Escalator', 'Fire Protection', 'Generator Service',
  'Well & Water Treatment', 'Paving & Sealcoating', 'Demolition',
  'Other'
].sort();

export function TrialRegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState<'info' | 'company'>('info');

  const preselectedIndustry = searchParams.get('industry') || '';
  const source = searchParams.get('source') || '';
  const campaign = searchParams.get('campaign') || '';
  const plan = searchParams.get('plan') || '';
  const requested=Number(searchParams.get('extra'));
  const additionalUsers=Number.isInteger(requested)&&requested>0&&requested<=10000?requested:0;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if(step==='info'){setStep('company');return;}
    setBusy(true);
    setError('');
    const data = new FormData(event.currentTarget);

    const payload = {
      name: data.get('name'),
      email: data.get('email'),
      password: data.get('password'),
      companyName: data.get('companyName'),
      phone: data.get('phone') || '',
      industry: data.get('industry') || '',
      teamSize: data.get('teamSize') || '',
      source,
      campaign,
      additionalUsers,
      billingInterval:searchParams.get('billing')==='annual'?'annual':'monthly',
      plan
    };

    try {
      const response = await fetch(apiUrl('/api/v1/trial/register'), {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error?.message || 'Registration failed');

      // If auto-verified (dev mode), go straight to dashboard
      if (body.data?.accessToken) {
        saveSession({
          accessToken: body.data.accessToken,
          refreshToken: '',
          tokenType: 'Bearer',
          expiresIn: 900,
          user: body.data.user
        } as AuthSession, false);
        router.replace('/dashboard?welcome=trial');
      } else {
        // Redirect to verification pending page
        router.replace(body.data?.verified?'/login/':'/verify-email/');
      }
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'Registration failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="trial-form">
      {['starter','professional'].includes(plan) && <p>Selected for after your trial: <strong>{plan==='starter'?'Starter':'Professional'} ({searchParams.get('billing')==='annual'?'annual':'monthly'})</strong>{additionalUsers>0?' with '+additionalUsers+' extra user'+(additionalUsers===1?'':'s'):''}. No automatic charge.</p>}
      {preselectedIndustry && <p>Starting with <strong>{items.find(i=>i.code==='pack-'+preselectedIndustry)?.name || 'a custom workspace'}</strong></p>}
      <div className="trial-step" style={{display:step==='info'?'grid':'none'}}>
          <label>
            Full name
            <input name="name" autoComplete="name" required autoFocus />
          </label>
          <label>
            Work email
            <input name="email" type="email" autoComplete="email" required />
          </label>
          <label>
            Password
            <PasswordInput name="password" autoComplete="new-password" minLength={12} required />
          </label>
          <p className="password-hint">12+ characters with uppercase, lowercase, number, and symbol.</p>
          <button type="submit" disabled={step!=='info'} className="button button-wide">
            Continue
          </button>
        </div>
      {step === 'company' && (
        <div className="trial-step">
          <label>
            Company name
            <input name="companyName" autoComplete="organization" required autoFocus />
          </label>
          <label>
            Phone (optional)
            <input name="phone" type="tel" autoComplete="tel" />
          </label>
          <label>
            Industry
            <select name="industry" defaultValue={preselectedIndustry}>
              <option value="">Select your industry</option>
              {items.filter(i=>i.itemType==='service_pack').map(i=><option key={i.code} value={i.code.slice(5)}>{i.name.replace(/ Pack$/, '')}</option>)}
              {INDUSTRIES.filter(i=>!items.some(x=>x.code==='pack-'+i.toLowerCase().replace(/\s+/g,'-'))).map(i=><option key={i} value={i.toLowerCase().replace(/\s+/g,'-')}>{i}</option>)}
            </select>
          </label>
          <label>
            Team size
            <select name="teamSize">
              <option value="">How many team members?</option>
              <option value="1">Just me</option>
              <option value="2-5">2–5</option>
              <option value="6-15">6–15</option>
              <option value="16-50">16–50</option>
              <option value="50+">50+</option>
            </select>
          </label>

          {error && <p className="form-error" role="alert">{error} <a href="/verify-email/">Request a new link</a></p>}

          <button className="button button-wide" disabled={busy} type="submit">
            {busy ? 'Creating your trial...' : 'Start free trial'}
          </button>
          <button type="button" className="text-link" onClick={() => setStep('info')}>
            ← Back
          </button>
        </div>
      )}

    </form>
  );
}
