import type { Metadata } from 'next';
import Link from 'next/link';
import { PublicHeader } from '@/components/PublicHeader';
import { PublicServiceFinder } from '@/components/PublicServiceFinder';
import '../public-marketplace.css';

export const metadata: Metadata = {
  title:'Find Local Service Professionals',
  description:'Find participating local service businesses, explore their services and request a quote through their ServicePro storefront.',
  alternates:{canonical:'https://www.aardvark-enterprises.net/find-services/'}
};
export default function Page(){
  return <><PublicHeader/><main className="mp-page page-width" id="main-content">
    <nav className="mp-nav" aria-label="Public marketplace"><Link href="/">ServicePro</Link><Link href="/find-services" aria-current="page">Find local services</Link><Link href="/apps">Apps and industry packs</Link></nav>
    <section className="mp-hero"><p className="mp-kicker">ServicePro service marketplace</p><h1>Find a service business for your next job.</h1><p>Search by service and location. Explore a participating company's storefront and contact that business for an estimate or appointment.</p></section>
    <PublicServiceFinder/>
    <section className="mp-bottom"><h2>Own a service business?</h2><p>Publish your ServicePro storefront and ask to be included in the public service finder. Listings require approval and can be removed.</p><div className="mp-actions"><Link className="button" href="/start-free?source=marketplace&campaign=provider-enrollment">Start your free trial</Link><a className="button-secondary" href="mailto:support@aardvark-enterprises.net?subject=ServicePro%20marketplace%20listing%20request">Request marketplace inclusion</a><Link className="button-secondary" href="/storefront-builder">Manage your storefront</Link></div></section>
  </main></>;
}
