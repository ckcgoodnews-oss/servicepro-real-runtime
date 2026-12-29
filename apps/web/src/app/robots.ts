import type { MetadataRoute } from 'next';
export const dynamic = 'force-static';
export default function robots():MetadataRoute.Robots {
  return {rules:{userAgent:'*',allow:['/','/apps/','/find-services/'],disallow:['/dashboard/','/platform-admin/','/marketplace/','/settings/','/storefront-builder/','/login/','/register/','/forgot-password/','/reset-password/','/verify-email/']},sitemap:'https://www.aardvark-enterprises.net/sitemap.xml'};
}
