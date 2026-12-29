import type { MetadataRoute } from 'next';
export const dynamic = 'force-static';
import catalog from '@/data/publicMarketplaceCatalog.json';

const origin='https://www.aardvark-enterprises.net';
export default function sitemap():MetadataRoute.Sitemap {
  return [
    {url:origin+'/',changeFrequency:'weekly',priority:1},
    {url:origin+'/apps/',changeFrequency:'weekly',priority:0.9},
    {url:origin+'/find-services/',changeFrequency:'weekly',priority:0.9},
    ...catalog.map(item=>({url:origin+'/apps/'+item.code+'/',changeFrequency:'monthly' as const,priority:0.7}))
  ];
}
