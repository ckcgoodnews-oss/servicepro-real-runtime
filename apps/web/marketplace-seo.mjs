const routes = ['carpentry','painting','remodeling','flooring','roofing','insulation','gutters','construction'];
const origin = 'https://www.aardvark-enterprises.net';
const api = 'https://api.aardvark-enterprises.net';
const clean = v => typeof v === 'string' ? v.replace(/\s+/g,' ').trim() : '';
const escape = v => v.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');

export function metadata(url, data) {
  const business = url.searchParams.get('business');
  if (!data?.companyName || !Array.isArray(data.services) || !business || data.construction) return null;
  const market = url.pathname.startsWith('/marketplace/construction/');
  const section = market ? url.pathname.split('/')[3] : '';
  if (section && !routes.includes(section) && !['gallery','process'].includes(section)) return null;
  const key = market ? 'item' : 'service';
  const id = url.searchParams.get(key);
  const route = s => routes[s.trade-1] || 'construction';
  const service = id !== null ? data.services.find(s=>s.id===id)
    : routes.includes(section) ? data.services.find(s=>route(s)===section) : null;
  if ((id !== null || routes.includes(section)) && (!service || (section && route(service)!==section))) return null;
  const home = origin + (market ? '/marketplace/construction/' : '/p/');
  const path = service && market ? route(service) : section;
  const canonical = new URL(home + (path ? path+'/' : ''));
  canonical.searchParams.set('business',business);
  if (service) canonical.searchParams.set(key,service.id);
  const area = clean(data.area || data.serviceArea);
  const company = clean(data.companyName);
  const place = data.design==='greenwood' && area.startsWith('Greenwood,') ? 'Greenwood, IN' : area.split(/,| & /)[0];
  const label = clean(service?.seoTitle) || clean(service?.searchLabel) || clean(service?.name) || (section==='gallery' ? 'Project Gallery' : section==='process' ? 'Construction Process' :
    market ? 'Construction & Remodeling' : clean(data.tagline) || data.services.slice(0,2).map(s=>s.name).join(' & '));
  const local = place && !label.toLowerCase().includes(place.toLowerCase()) ? ' in '+place : '';
  const title = label ? label+local+' | '+company : company+local;
  const desc = service ? clean(service.description) || clean(service.pageBody) :
    section==='gallery' ? 'Browse project photos from '+company+' by service.' :
    section==='process' ? 'See how '+company+' plans construction projects from the first consultation to the final walkthrough.' :
    clean(data.description) || data.services.slice(0,4).map(s=>s.name).join(', ');
  const text = desc || title;
  const description = text.length>165 ? text.slice(0,162).replace(/\s+\S*$/,'')+'…' : text;
  const provider = {'@type':'Organization',name:company,url:home+'?business='+encodeURIComponent(business)};
  const schema = {'@context':'https://schema.org',url:canonical.href,description,
    ...(service ? {'@type':'Service',name:service.name,serviceType:service.name,provider} :
      section ? {'@type':section==='gallery'?'CollectionPage':'WebPage',name:title,about:provider} :
      {...provider,makesOffer:data.services.map(s=>({'@type':'Offer',itemOffered:{'@type':'Service',name:s.name}}))}),
    ...(area && (!section || service) ? {areaServed:area} : {})};
  const photo = service?.imageUrl || (!service && data.services.find(s=>s.imageUrl)?.imageUrl);
  if (typeof photo==='string' && /^\/api\/public\/construction\/[\w-]+\/photos\/[\da-f-]+$/i.test(photo)) schema.image=api+photo;
  return {title,description,canonical:canonical.href,schema};
}

export default {
  async fetch(request,env) {
    const url = new URL(request.url);
    const asset = new Request(request);
    asset.headers.delete('If-None-Match');
    asset.headers.delete('If-Modified-Since');
    const page = await env.ASSETS.fetch(asset);
    if (!['GET','HEAD'].includes(request.method) || page.status!==200 || !page.headers.get('content-type')?.includes('text/html') ||
        !(url.pathname==='/p/' || /^\/marketplace\/construction\/(?:[a-z-]+\/)?$/.test(url.pathname))) return page;
    const slug = url.searchParams.get('business');
    let seo, unavailable=false;
    if (/^[a-z0-9_-]{1,100}$/.test(slug || '') && !url.pathname.endsWith('/quote/')) {
      const controller = new AbortController();
      const timer = setTimeout(()=>controller.abort(),6000);
      try {
        const resource = url.pathname==='/p/'?'storefront/':'construction/';
        const response = await globalThis.fetch('https://servicepro-om6i.onrender.com/api/public/'+resource+slug,
          {signal:controller.signal,redirect:'error',headers:{Accept:'application/json'}});
        if (response.ok) seo=metadata(url,(await response.json()).data);
        else unavailable=response.status!==404 && response.status!==410;
      } catch { unavailable=true; }
      finally {clearTimeout(timer);}
    }
    const result = new Response(page.body,page);
    result.headers.set('Cache-Control','private, no-store');
    result.headers.delete('etag');
    result.headers.delete('last-modified');
    if (!seo) {
      if (!unavailable) result.headers.set('X-Robots-Tag','noindex, follow');
      return result;
    }
    const {title,description,canonical,schema}=seo;
    const tags = '<link rel="canonical" href="'+escape(canonical)+'">'+
      '<meta property="og:title" content="'+escape(title)+'"><meta property="og:description" content="'+escape(description)+'">'+
      '<meta property="og:url" content="'+escape(canonical)+'">'+
      '<script type="application/ld+json">'+JSON.stringify(schema).replaceAll('<','\\u003c')+'</script>';
    if (request.method==='HEAD') return result;
    return new HTMLRewriter()
      .on('title',{element(e){e.setInnerContent(title)}})
      .on('meta[name="description"]',{element(e){e.setAttribute('content',description)}})
      .on('meta[name="robots"]',{element(e){e.remove()}})
      .on('head',{element(e){e.append(tags,{html:true})}})
      .transform(result);
  }
};
