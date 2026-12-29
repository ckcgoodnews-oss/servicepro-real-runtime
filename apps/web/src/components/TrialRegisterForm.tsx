'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { apiUrl, saveSession, type AuthSession } from '@/auth/session';
import { PasswordInput } from '@/components/PasswordInput';
import catalog from '@/data/publicMarketplaceCatalog.json';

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
const INDUSTRY_OPTIONS = new Map<string,string>(INDUSTRIES.map(i => [i.toLowerCase().replace(/\s+/g, '-'), i] as const));
for (const item of catalog) {
  if (item.itemType !== 'service_pack') continue;
  const key = item.industries[0].replace(/_/g, '-');
  if (!INDUSTRY_OPTIONS.has(key)) INDUSTRY_OPTIONS.set(key, item.industries[0].replace(/_/g, ' ').replace(/\b\w/g, letter => letter.toUpperCase()));
}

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

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    // Native form validation runs before submit. Keep the first step mounted so
    // its validated fields are also included in the final FormData.
    if (step === 'info') {
      setStep('company');
      return;
    }
    const data = new FormData(event.currentTarget);
    if (!data.get('name') || !data.get('email') || !data.get('password')) {
      setStep('info');
      setError('Please complete your account information before continuing.');
      return;
    }
    setBusy(true);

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
        router.replace('/verify-email?email=' + encodeURIComponent(String(payload.email)));
      }
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'Registration failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="trial-form">
      <div className="trial-step" hidden={step !== 'info'}>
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
          {step === 'info' && error && <p className="form-error" role="alert">{error}</p>}
          <button type="submit" className="button button-wide" disabled={step !== 'info'}>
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
              {Array.from(INDUSTRY_OPTIONS).sort((a,b)=>a[1].localeCompare(b[1])).map(([value,label]) => <option key={value} value={value}>{label}</option>)}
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

          {error && <p className="form-error" role="alert">{error}</p>}

          <button className="button button-wide" disabled={busy} type="submit">
            {busy ? 'Creating your trial...' : 'Start free trial'}
          </button>
          <button type="button" className="text-link" onClick={() => { setError(''); setStep('info'); }}>
            ← Back
          </button>
        </div>
      )}

    </form>
  );
}
