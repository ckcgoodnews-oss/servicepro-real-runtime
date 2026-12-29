import { MarketplaceWorkspace } from '@/components/MarketplaceWorkspace';
import items from '@/data/blueprints.json';
import '../aardvark.css';
const title='CRM Template Marketplace | Aardvark Enterprises';
const description='Search industry CRM templates, preview ServicePro workflows and select a workspace for your business.';
const url='https://www.aardvark-enterprises.net/marketplace/';
export const metadata={title:{absolute:title},description,openGraph:{title,description,url,type:'website',images:['https://www.aardvark-enterprises.net/blueprints/plumbing.webp']}};
export default function MarketplacePage(){
 const schema={'@context':'https://schema.org','@type':'ItemList',itemListElement:items.map((i,n)=>({'@type':'ListItem',position:n+1,name:i.name,url:url+'?preview='+i.code}))};
 return <><script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(schema).replace(/</g,'\\u003c')}}/><MarketplaceWorkspace/></>;
}