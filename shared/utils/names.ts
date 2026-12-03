export function normalizeName(name: string): string {
  return name.trim().replace(/\s+/g, ' ')
}

export function sameName(first: string, second: string): boolean {
  return normalizeName(first).localeCompare(normalizeName(second), 'de', { sensitivity: 'accent' }) === 0
}
