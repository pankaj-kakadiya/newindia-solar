import {readPublic} from './seo'

export type SiteBootstrap = {
  theme: unknown | null
  content: {settings: {key: string; value: any}[]; navigation: any[]; footerPages: any[]} | null
}

/**
 * Admin-managed theme and CMS content, read once on the server (cached 60 s) so pages render with the real
 * logo, colours and text on first paint. Any failure falls back to the browser loading them as before.
 */
export async function loadSiteBootstrap(): Promise<SiteBootstrap> {
  const [theme, settings, navigation, footerPages] = await Promise.allSettled([
    readPublic<{settings: unknown}>('theme_settings', {select: 'settings', key: 'eq.storefront', limit: '1'}, 60),
    readPublic<{key: string; value: any}>('cms_settings', {select: 'key,value'}, 60),
    readPublic<any>('cms_navigation_items', {select: 'id,area,label,href,sort_order,is_active,is_external', is_active: 'eq.true', order: 'sort_order'}, 60),
    readPublic<any>('cms_pages', {select: 'id,slug,title,sort_order', status: 'eq.published', show_in_footer: 'eq.true', order: 'sort_order'}, 60),
  ])
  return {
    theme: theme.status === 'fulfilled' ? theme.value[0]?.settings ?? null : null,
    content: settings.status === 'fulfilled'
      ? {
          settings: settings.value,
          navigation: navigation.status === 'fulfilled' ? navigation.value : [],
          footerPages: footerPages.status === 'fulfilled' ? footerPages.value : [],
        }
      : null,
  }
}
