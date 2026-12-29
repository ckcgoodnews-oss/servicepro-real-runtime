import type { Metadata } from 'next';
import Link from 'next/link';
import { PublicHeader } from '@/components/PublicHeader';
import { PublicCatalogExplorer } from '@/components/PublicCatalogExplorer';
import catalog from '@/data/publicMarketplaceCatalog.json';
import '../public-marketplace.css';

export const metadata: Metadata = {
  title: 'Industry Packs, Apps and Integrations',
  description: 'Explore ServicePro industry packs, business tools, integrations, themes and extensions. Find software for your service business.',
  alternates: { canonical: 'https://www.aardvark-enterprises.net/apps/' }
};

export default function Page() {
  const packs = catalog.filter(item=>item.itemType==='service_pack').length;
  return <>
    <PublicHeader />
    <main className="mp-page page-width" id="main-content">
      <nav className="mp-nav" aria-label="Public marketplace"><Link href="/">ServicePro</Link><Link href="/find-services">Find local services</Link><Link href="/apps" aria-current="page">Apps and industry packs</Link></nav>
      <section className="mp-hero">
        <p className="mp-kicker">ServicePro marketplace</p>
        <h1>Build a business workspace that fits your trade.</h1>
        <p>Explore {packs} industry packs, plus connectors, extensions and themes. Discover the tools before you sign up; installation and availability are managed securely in your workspace.</p>
        <div className="mp-actions"><Link className="button" href="/start-free?source=marketplace&campaign=apps-home">Start your free trial</Link><Link className="button-secondary" href="/login">Existing customer sign in</Link></div>
      </section>
      <PublicCatalogExplorer />
      <section className="mp-bottom"><h2>Looking to hire a service company?</h2><p>Discover independent businesses through the ServicePro service finder.</p><Link className="button" href="/find-services">Find local services</Link></section>
    </main>
  </>;
}
