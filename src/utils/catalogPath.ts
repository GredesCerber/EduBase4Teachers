export type CatalogFilter = { q?: string; subject?: string; grade?: string; type?: string }

/** Address of the catalogue with a filter: a link, a bookmark and "Back" all keep it. */
export function catalogPath(filter: CatalogFilter = {}) {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(filter)) if (value) params.set(key, value)
  const search = params.toString()
  return search ? `/materials?${search}` : '/materials'
}
