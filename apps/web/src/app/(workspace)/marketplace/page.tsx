import { MarketplaceWorkspace } from '@/components/MarketplaceWorkspace';
export const metadata={title:'Marketplace'};
export default function MarketplacePage(){
  return <div className="dashboard-content marketplace-page">
    <div className="dashboard-intro"><div><p className="eyebrow"><span/> Configure your business</p>
      <h1>Service marketplace</h1>
      <p>Shape ServicePro for your trade with industry packs, connectors, extensions, and workspace themes.</p>
    </div></div>
    <MarketplaceWorkspace/>
  </div>;
}
