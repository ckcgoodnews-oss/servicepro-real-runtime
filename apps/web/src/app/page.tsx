import type { Metadata } from 'next';
import Link from 'next/link';
import { PublicHeader } from '@/components/PublicHeader';
import './marketing.css';

const description = 'Field service management software for contractors and service companies. Schedule jobs, dispatch technicians, create estimates, invoice customers and manage your business in ServicePro.';
export const metadata: Metadata = {
  title: { absolute: 'Field Service Management Software for Service Businesses | ServicePro' },
  description,
  alternates: { canonical: 'https://www.aardvark-enterprises.net/' },
  openGraph: {
    title: 'Run your service business with ServicePro',
    description,
    url: 'https://www.aardvark-enterprises.net/',
    type: 'website'
  }
};

const features = [
  ['Scheduling and dispatch', 'Organize appointments, assign work to technicians and see what needs attention.'],
  ['Work orders and assets', 'Keep job details, service history and preventive maintenance in one place.'],
  ['Estimates and invoicing', 'Create estimates, track approvals and organize invoices as work is completed.'],
  ['Customer management', 'Maintain customer records and provide access to the customer portal.'],
  ['Team management', 'Manage your team, work assignments and business information from a shared workspace.'],
  ['Storefront builder', 'Create a customer-facing business storefront within your ServicePro setup.']
] as const;

const industries = [
  ['HVAC', 'hvac', 'Organize maintenance visits, repairs and technician schedules.'],
  ['Plumbing', 'plumbing', 'Manage appointments, service records and estimates for residential and commercial jobs.'],
  ['Electrical', 'electrical', 'Coordinate installations, repairs and work orders.'],
  ['Landscaping', 'landscaping', 'Keep recurring property work, schedules and customer details organized.'],
  ['Cleaning', 'cleaning', 'Manage client appointments, recurring work and invoices.'],
  ['Handyman', 'handyman', 'Track requests, estimates and varied service jobs in one place.']
] as const;

const trial = '/start-free?source=website';

export default function HomePage() {
  return <>
    <a className="skip-link" href="#main-content">Skip to main content</a>
    <PublicHeader />
    <main id="main-content" className="marketing-home" tabIndex={-1}>
      <nav className="marketing-mobile-nav page-width" aria-label="Explore ServicePro">
        <a href="#solutions">Solutions</a><a href="#industries">Industries</a><a href="#pricing">Pricing</a><a href="#resources">Resources</a><Link href="/find-services">Find services</Link><Link href="/apps">Apps &amp; packs</Link>
      </nav>
      <section className="hero page-width">
        <div className="hero-copy">
          <p className="eyebrow"><span /> Field operations, finally in sync</p>
          <h1>Run your service business <em>from one platform.</em></h1>
          <p className="hero-lede">Schedule jobs, dispatch technicians, create estimates, invoice customers and keep your team organized — with field service software built for contractors and service businesses.</p>
          <div className="hero-actions">
            <Link className="button" href={trial + '&campaign=homepage-hero'}>Start your free trial <span aria-hidden="true">→</span></Link>
            <a className="button-secondary" href="#resources">See how it works</a>
          </div>
          <p className="hero-note">14-day Professional trial · No credit card required</p>
        </div>
      <div className="hero-product" aria-label="Illustrative ServicePro dispatch overview with sample data">
        <div className="product-topbar"><span className="mini-brand">SP</span><span className="product-title">Example dispatch workspace</span><span className="live-pill"><i /> Sample</span></div>
        <div className="product-body"><div className="product-summary"><div><small>Jobs today</small><strong>24</strong><span>Sample</span></div><div><small>On schedule</small><strong>92%</strong><span>Sample</span></div><div><small>In the field</small><strong>8</strong><span>Sample</span></div></div><div className="dispatch-card"><div className="dispatch-heading"><strong>Active work</strong><span>Example schedule</span></div>{[['8:30', 'Water heater inspection', 'M. Carter', 'On site'], ['10:00', 'Backflow preventer service', 'J. Rivera', 'En route'], ['11:30', 'Boiler maintenance', 'A. Brooks', 'Scheduled']].map(([time, job, tech, status]) => <div className="job-row" key={time}><b>{time}</b><span><strong>{job}</strong><small>{tech}</small></span><em>{status}</em></div>)}</div></div>
      </div>
      </section>
      <section className="marketing-benefits page-width" aria-label="ServicePro capabilities">
        <div><strong>Organize the day</strong><p>Scheduling, work orders and dispatch</p></div>
        <div><strong>Stay on top of revenue</strong><p>Estimates and invoices</p></div>
        <div><strong>Serve customers better</strong><p>Customer records and portal</p></div>
      </section>
      <section className="solutions page-width" id="marketplaces">
        <div className="section-heading"><h2>Find a service. Grow a service business.</h2><p>Explore ServicePro’s public marketplaces.</p></div>
        <div className="marketing-price">
          <div><h3>Find local service businesses</h3><p>Search participating businesses by service or service area, then visit their published storefront to request service.</p><Link className="button" href="/find-services">Find services</Link></div>
          <div><h3>Apps and industry packs</h3><p>Browse tools and industry-specific workflows for your business before opening a ServicePro workspace.</p><Link className="button-secondary" href="/apps">Explore the catalog</Link></div>
        </div>
      </section>
      <section className="solutions page-width" id="solutions">
        <div className="section-heading"><p className="eyebrow"><span /> Solutions</p><h2>From first call to final invoice.</h2><p>Keep important job information together, from the office to the field.</p></div>
        <div className="solution-grid marketing-grid">{features.map(([title, copy]) => <article key={title}><h3>{title}</h3><p>{copy}</p></article>)}</div>
        <p className="marketing-section-action"><Link className="button" href={trial + '&campaign=solutions'}>Try ServicePro Professional</Link></p>
      </section>
      <section className="solutions page-width" id="industries">
        <div className="section-heading"><p className="eyebrow"><span /> Industries</p><h2>Built for hands-on businesses.</h2><p>Whether you work alone or coordinate a field team, start with the service industry that fits your business.</p></div>
        <div className="solution-grid marketing-grid">{industries.map(([name, slug, copy]) => <article key={slug}><h3>{name}</h3><p>{copy}</p><Link href={trial + '&campaign=industry&industry=' + slug}>Start a {name.toLowerCase()} trial →</Link></article>)}</div>
      </section>
      <section className="solutions page-width" id="pricing">
        <div className="section-heading"><p className="eyebrow"><span /> Pricing</p><h2>Explore the software before subscribing.</h2><p>Start a 14-day Professional trial without entering a credit card.</p></div>
        <div className="marketing-price">
          <div><h3>14-day Professional trial</h3><p>Try ServicePro scheduling, dispatch, customer portal, estimates, invoicing, storefront builder and AI assistant.</p><Link className="button" href={trial + '&campaign=pricing'}>Start free</Link></div>
          <div><h3>Subscription pricing</h3><p>Contact our team to confirm the subscription price and plan that fits your company before upgrading.</p><a className="button-secondary" href="mailto:support@aardvark-enterprises.net?subject=ServicePro%20subscription%20pricing">Request pricing</a></div>
        </div>
      </section>
      <section className="solutions page-width" id="resources">
        <div className="section-heading"><p className="eyebrow"><span /> Resources</p><h2>See how ServicePro fits your day.</h2><p>Follow a typical service job from the initial request through to the invoice.</p></div>
        <ol className="marketing-steps">
          <li><h3>Set up a customer and job</h3><p>Add a customer, create a work order and enter the job details.</p></li>
          <li><h3>Schedule and assign the work</h3><p>Coordinate your field team and keep service details together.</p></li>
          <li><h3>Complete the job and invoice</h3><p>Document the work and use your invoicing workflow to bill the customer.</p></li>
        </ol>
        <p className="marketing-section-action"><a className="button" href="mailto:support@aardvark-enterprises.net?subject=ServicePro%20demo%20request">Request a demo</a></p>
        <div className="marketing-faq">
          <h3>Frequently asked questions</h3>
          <details><summary>Do I need a credit card to start?</summary><p>No. The 14-day Professional trial does not require a credit card.</p></details>
          <details><summary>What if I already have a ServicePro account?</summary><p><Link href="/login">Sign in to your existing workspace.</Link></p></details>
          <details><summary>Can I ask questions before signing up?</summary><p><a href="mailto:support@aardvark-enterprises.net?subject=ServicePro%20questions">Contact ServicePro support</a> about your business needs.</p></details>
        </div>
      </section>
      <section className="cta-band">
        <div className="page-width">
          <div><p className="eyebrow light"><span /> Ready when you are</p><h2>Start organizing your next service call.</h2></div>
          <Link className="button button-light" href={trial + '&campaign=homepage-bottom'}>Start your free trial →</Link>
        </div>
      </section>
    </main>
    <footer className="public-footer page-width">
      <div><strong>Service<span>Pro</span></strong><p>Field service, under control.</p></div>
      <nav className="marketing-footer-links" aria-label="Footer navigation"><a href="#solutions">Solutions</a><a href="#industries">Industries</a><a href="#pricing">Pricing</a><a href="#resources">Resources</a><Link href="/find-services">Find services</Link><Link href="/apps">Apps &amp; packs</Link><a href="mailto:support@aardvark-enterprises.net">Contact</a></nav>
      <p>© 2026 Aardvark Enterprises. All rights reserved.</p>
    </footer>
  </>;
}
