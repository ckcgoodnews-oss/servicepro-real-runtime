import Market from '../Market';
import { catalog } from '../catalog';
export const dynamicParams = false;
export function generateStaticParams(){
  return ['gallery','process','quote','services','service-area','reviews','write-review', ...catalog.map(s=>s.slug)].map(section=>({section}));
}
type Props = {params:Promise<{section:string}>};
export async function generateMetadata({params}:Props){
  const {section}=await params;
  return {title:(catalog.find(s=>s.slug===section)?.name || section)+' | Construction Marketplace'};
}
export default async function Page({params}:Props){
  return <Market section={(await params).section}/>;
}
