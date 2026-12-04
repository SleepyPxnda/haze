import { normalizeName } from './names'

export interface ProductForSuggestion {
  name: string
  categoryId: number | null
}

export function suggestCategory(name: string, products: ProductForSuggestion[]): number | null {
  const normalizedName = normalizeName(name).toLowerCase()
  if (normalizedName === '') return null

  let bestCategoryId: number | null = null
  let bestLength = 0

  for (const candidate of products) {
    if (candidate.categoryId === null) continue
    const candidateName = normalizeName(candidate.name).toLowerCase()
    if (candidateName.length === 0 || candidateName.length >= normalizedName.length) continue

    const isSuffixMatch = normalizedName.endsWith(candidateName)
    const isWholeWordMatch = normalizedName.split(/\s+/).includes(candidateName)
    if (!isSuffixMatch && !isWholeWordMatch) continue

    if (candidateName.length > bestLength) {
      bestLength = candidateName.length
      bestCategoryId = candidate.categoryId
    }
  }

  return bestCategoryId
}
