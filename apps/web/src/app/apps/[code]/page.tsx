import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { PublicHeader } from '@/components/PublicHeader';
import catalog from '@/data/publicMarketplaceCatalog.json';
import '../../public-marketplace.css';

type Props = { params: Promise<{code:string}> };
export const dynamicParams = false;
export function generateStaticParams() { return catalog.map(item=>({code:item.code})); }
export async function generateMetadata({params}:Props):Promise<Metadata> {
  const {code}=await params;
  const item=catalog.find(row=>row.code===code);
  if(!item)return {title:'Marketplace item unavailable'};
  return {title:item.name,description:item.description,alternates:{canonical:'https://www.aardvark-enterprises.net/apps/'+item.code+'/'}};
}
export default async function Page({params}:Props) {
  const {code}=await params;
  const item=catalog.find(row=>row.code===code);
  if(!item)notFound();
  const industry=item.itemType==='service_pack' ? item.industries[0].replace(/_/g,'-') : '';
  const trial='/start-free?source=marketplace&campaign='+encodeURIComponent(item.code)+(industry?'&industry='+encodeURIComponent(industry):'');
  const related=catalog.filter(row=>row.code!==item.code && (row.industries.some(value=>item.industries.includes(value)) || row.industries.includes('all'))).slice(0,3);
  return <><PublicHeader/><main className="mp-page page-width" id="main-content">
    <nav className="mp-nav" aria-label="Public marketplace"><Link href="/">ServicePro</Link><Link href="/apps">All apps and packs</Link><Link href="/find-services">Find local services</Link></nav>
    <section className="mp-hero"><p className="mp-kicker">ServicePro catalog</p><h1>{item.name}</h1><p>{item.description}</p><div className="mp-actions"><Link className="button" href={trial}>Explore with a free trial</Link><Link className="button-secondary" href="/login">Sign in to your workspace</Link></div></section>
    <section className="mp-detail"><h2>Included workflows and capabilities</h2><ul>{item.features.map(feature=><li key={feature}>{feature}</li>)}</ul><p>Published catalog information describes this offering. Your plan, account permissions and configuration determine whether it can be installed or used.</p></section>
    <section><h2>Explore related tools</h2><div className="mp-grid">{related.map(row=><article className="mp-card" key={row.code}><h3><Link href={'/apps/'+row.code}>{row.name}</Link></h3><p>{row.description}</p><Link href={'/apps/'+row.code} className="mp-card-link">View offering →</Link></article>)}</div></section>
  </main></>;
}
