import type { MetadataRoute } from 'next'
import { SITE_URL } from '@/lib/site'

// Signed-in pages carry a noindex tag instead of a rule here: a crawler has to open them to see it.
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: '*', allow: '/' }, sitemap: `${SITE_URL}/sitemap.xml` }
}
