export function shouldAskForLocation(productId: number, isUnknown: boolean, askedProductIds: ReadonlySet<number>): boolean {
  return isUnknown && !askedProductIds.has(productId)
}

export function markAsked(productId: number, askedProductIds: ReadonlySet<number>): Set<number> {
  const next = new Set(askedProductIds)
  next.add(productId)
  return next
}
