import {readPublic} from './seo'
import {mergeAbhiyanContent, type AbhiyanContent} from './abhiyan-content'

/** Abhiyan page content from Admin → Content → Solar Abhiyan (cached for 60 s), or the defaults. */
export async function loadAbhiyanContent(): Promise<AbhiyanContent> {
  try {
    const rows = await readPublic<{value: unknown}>('cms_settings', {select: 'value', key: 'eq.abhiyan', limit: '1'}, 60)
    return mergeAbhiyanContent(rows[0]?.value)
  } catch {
    return mergeAbhiyanContent(null)
  }
}
