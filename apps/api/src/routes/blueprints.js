const {sendJson}=require('../utils/http');
async function blueprints(req,res){
  const {store,serviceMarketplace}=req.context.repositories;
  const items=(await serviceMarketplace.listCatalog()).filter(i=>i.status==='published');
  const ranks=new Map();
  if(store.type==='postgres'){
    const {rows}=await store.query("SELECT item_id::text AS id FROM service_marketplace_installations WHERE status='active' GROUP BY item_id ORDER BY count(*) DESC,item_id");
    rows.forEach((row,i)=>ranks.set(row.id,i+1));
  }else{
    const counts=new Map();
    for(const row of store.read().serviceMarketplaceInstallations || [])if(row.status==='active')counts.set(row.itemId,(counts.get(row.itemId)||0)+1);
    [...counts].sort((a,b)=>b[1]-a[1]).forEach(([id],i)=>ranks.set(id,i+1));
  }
  res.setHeader('Cache-Control','public, max-age=60');
  return sendJson(res,200,{data:items.map(({id,code,name,itemType,industries,features,description,createdAt})=>
    ({code,name,itemType,industries,features,description,createdAt,rank:ranks.get(id)}))});
}
module.exports={blueprints};
