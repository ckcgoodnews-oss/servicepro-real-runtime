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
  const extra = business==='lgc' && data.design==='greenwood' ? {
    services:['Construction Services','Explore the construction and remodeling services available from L & G Construction.'],
    'service-area':['Service Area','Check coverage in Johnson County and Greater Indianapolis for your project.'],
    reviews:['Customer Reviews','Read selected Google reviews and customer feedback about L & G Construction.'],
    'write-review':['Write a Review','Share feedback on your project with L & G Construction.']
  } : {};
  const pageInfo=Object.hasOwn(extra,section) ? extra[section] : null;
  if (section && !pageInfo && !routes.includes(section) && !['gallery','process'].includes(section)) return null;
  const key = market ? 'item' : 'service';
  const id = url.searchParams.get(key);
  const route = s => routes[s.trade-1] || 'construction';
  const service = id !== null ? data.services.find(s=>s.id===id)
    : routes.includes(section) ? data.services.find(s=>route(s)===section) : null;
  if ((id !== null || routes.includes(section)) && (!service || (section && route(service)!==section))) return null;
  const home = origin + (market ? '/marketplace/construction/' : '/p/');
  const path = service && market ? route(service) : section;
  const canonical = new URL(!path && !service ? origin+'/' : home + (path ? path+'/' : ''));
  canonical.searchParams.set('business',business);
  if (service) canonical.searchParams.set(key,service.id);
  const area = clean(data.area || data.serviceArea);
  const company = clean(data.companyName);
  const place = data.design==='greenwood' && area.startsWith('Greenwood,') ? 'Greenwood, IN' : area.split(/,| & /)[0];
  const label = pageInfo?.[0] || clean(service?.seoTitle) || clean(service?.searchLabel) || clean(service?.name) || (section==='gallery' ? 'Project Gallery' : section==='process' ? 'Construction Process' :
    market ? 'Construction & Remodeling' : clean(data.tagline) || data.services.slice(0,2).map(s=>s.name).join(' & '));
  const local = place && !label.toLowerCase().includes(place.toLowerCase()) ? ' in '+place : '';
  const title = label ? label+local+' | '+company : company+local;
  const desc = pageInfo?.[1] || (service ? clean(service.description) || clean(service.pageBody) :
    section==='gallery' ? 'Browse project photos from '+company+' by service.' :
    section==='process' ? 'See how '+company+' plans construction projects from the first consultation to the final walkthrough.' :
    clean(data.description) || data.services.slice(0,4).map(s=>s.name).join(', '));
  const text = desc || title;
  const description = text.length>165 ? text.slice(0,162).replace(/\s+\S*$/,'')+'…' : text;
  const provider = {'@type':'Organization',name:company,url:origin+'/?business='+encodeURIComponent(business)};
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
    let mapped;
    if(env.SERVICEPRO_DOMAIN_MAP && url.origin!==origin){
      try{mapped=JSON.parse(env.SERVICEPRO_DOMAIN_MAP)[url.hostname];}catch{mapped=null;}
    }
    if(typeof mapped==='string'&&/^[a-z0-9_-]{1,100}$/.test(mapped)&&url.pathname==='/'&&['GET','HEAD'].includes(request.method)){
      const result=await fetch(api+'/api/public/storefront/'+mapped,{signal:AbortSignal.timeout(6500)});
      if(!result.ok||!(await result.json()).data?.customDomainEnabled)return new Response('Site unavailable',{status:404});
      const target=new URL('/',origin);
      target.searchParams.set('business',mapped);
      return Response.redirect(target.toString(),302);
    }
    const slug = url.searchParams.get('business');
    if(['/reviews/','/write-review/'].includes(url.pathname))return env.ASSETS.fetch(request);
    const root = url.pathname==='/';
    if (!['GET','HEAD'].includes(request.method) || (root && !slug)) return env.ASSETS.fetch(request);
    const valid = /^[a-z0-9_-]{1,100}$/.test(slug || '');
    const landing = !url.searchParams.has('item') && !url.searchParams.has('service');
    if (valid && landing && url.searchParams.get('view')!=='construction' && (url.pathname==='/marketplace/construction/' || url.pathname==='/p/')) {
      url.pathname='/';
      return new Response(null,{status:302,headers:{Location:url.pathname+url.search,'Cache-Control':'no-store'}});
    }
    if (root) url.pathname='/p/';
    let seo, unavailable=false, status='skipped';
    if (valid && !url.pathname.endsWith('/quote/')) {
      const controller = new AbortController();
      const timer = setTimeout(()=>controller.abort(),6500);
      async function profile(resource) {
        for(const endpoint of [api,'https://servicepro-om6i.onrender.com']) {
          try {
            const response = await fetch(endpoint+'/api/public/'+resource+'/'+slug,
              {signal:controller.signal,redirect:'manual',headers:{Accept:'application/json','User-Agent':'ServicePro-Storefront/1.0'}});
            status=String(response.status);
            if (response.ok) {
              const body=await response.json();
              unavailable=false;
              return body.data;
            }
            if(response.status===404 || response.status===410) {unavailable=false;return null;}
          } catch (error) { status=error.name; }
        }
        unavailable=true;
        return null;
      }
      try {
        let data=await profile(url.pathname==='/p/'?'storefront':'construction');
        if (root && data?.construction) {
          url.pathname='/marketplace/construction/';
          if (url.searchParams.has('service')) {
            url.searchParams.set('item',url.searchParams.get('service'));
            url.searchParams.delete('service');
            return new Response(null,{status:302,headers:{Location:url.pathname+url.search,'Cache-Control':'no-store'}});
          }
          data=await profile('construction');
        }
        seo=metadata(url,data);
      } catch { unavailable=true; }
      finally {clearTimeout(timer);}
    }
    const asset = new Request(url,request);
    asset.headers.delete('If-None-Match');
    asset.headers.delete('If-Modified-Since');
    const page = await env.ASSETS.fetch(asset);
    if (page.status!==200 || !page.headers.get('content-type')?.includes('text/html')) return page;
    const result = new Response(page.body,page);
    result.headers.set('Cache-Control','private, no-store');
    result.headers.delete('etag');
    result.headers.delete('last-modified');
    result.headers.set('X-Storefront-Status',seo?'published':status);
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
