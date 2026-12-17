// Only same-origin absolute paths are allowed so redirect targets cannot point to another site.
export const getSafeRedirectPath = (value?: string): string | null => {
  if (!value || typeof value !== 'string') return null
  if (!value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) return null
  return value
}
