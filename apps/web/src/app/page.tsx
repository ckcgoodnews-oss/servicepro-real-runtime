import {Landing} from '@/components/AardvarkLanding';
import {faq} from '@/components/AardvarkFAQ';
import './aardvark.css';
import './comparison.css';
const title='Industry CRM Builder | Aardvark Enterprises';
const description='Build a ServicePro workspace for your trade with a customer pipeline, dispatch, invoicing and a branded website.';
const url='https://www.aardvark-enterprises.net/';
export const metadata={title:{absolute:title},description,alternates:{canonical:url},openGraph:{title,description,url,type:'website',images:[url+'blueprints/hvac.webp']}};
export default function Home(){
 const schema=[{'@context':'https://schema.org','@type':'SoftwareApplication',name:'ServicePro',url,applicationCategory:'BusinessApplication',operatingSystem:'Web',description,offers:{'@type':'Offer',price:'49',priceCurrency:'USD',description:'Starter monthly'}},
 {'@context':'https://schema.org','@type':'FAQPage',mainEntity:faq.map(([name,text])=>({'@type':'Question',name,acceptedAnswer:{'@type':'Answer',text}}))}];
 return <><script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(schema).replace(/</g,'\\u003c')}}/><Landing/></>;
}