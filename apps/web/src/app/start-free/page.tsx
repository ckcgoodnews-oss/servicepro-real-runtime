import Link from 'next/link';
import { Suspense } from 'react';
import { BrandMark } from '@/components/BrandMark';
import { TrialRegisterForm } from '@/components/TrialRegisterForm';

export const metadata = { title: 'Start your free trial — ServicePro' };

export default function StartFreePage() {
  return (
    <main className="simple-auth trial-register-page">
      <section className="auth-card trial-card">
        <BrandMark />
        <h1>Start your free 14-day trial</h1>
        <p className="muted">Explore Professional workflows for 14 days. No credit card required.</p>
        <Suspense fallback={null}>
          <TrialRegisterForm />
        </Suspense>
        <p className="auth-help">Already have an account? <Link href="/login">Sign in</Link></p>
        <ul className="trial-benefits">
          <li>✓ Customer and job management</li>
          <li>✓ Dispatch &amp; scheduling</li>
          <li>✓ Customer portal</li>
          <li>✓ Invoicing &amp; estimates</li>
          <li>✓ Storefront builder</li>
          <li>✓ Industry template setup</li>
        </ul>
      </section>
    </main>
  );
}
