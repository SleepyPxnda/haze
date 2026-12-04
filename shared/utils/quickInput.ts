import { normalizeName } from './names'

export type Unit = 'g' | 'kg' | 'ml' | 'l' | 'pack'

export interface QuickInputResult {
  quantity: number
  unit: Unit | null
  name: string
}

export interface ListEntryState {
  quantity: number
  unit: Unit | null
  checked: boolean
}

const unitByToken: Record<string, Unit> = {
  g: 'g',
  kg: 'kg',
  ml: 'ml',
  l: 'l',
  pck: 'pack',
}

const unitLabel: Record<Unit, string> = {
  g: 'g',
  kg: 'kg',
  ml: 'ml',
  l: 'l',
  pack: 'Pck',
}

interface QuickInputAnalysis {
  quantity: number
  unit: Unit | null
  name: string
  prefix: string
}

function analyzeQuickInput(text: string): QuickInputAnalysis {
  const trimmedStart = text.trimStart()
  let prefix = text.slice(0, text.length - trimmedStart.length)
  let remaining = trimmedStart
  let quantity = 1
  let unit: Unit | null = null

  const quantityMatch = remaining.match(/^(\d+(?:[.,]\d+)?)(x)?(?=\s|$)/i)
  if (quantityMatch) {
    quantity = Number(quantityMatch[1]!.replace(',', '.'))
    prefix += quantityMatch[0]
    remaining = remaining.slice(quantityMatch[0].length)

    const spacingAfterQuantity = remaining.match(/^\s+/)
    if (spacingAfterQuantity) {
      prefix += spacingAfterQuantity[0]
      remaining = remaining.slice(spacingAfterQuantity[0].length)
    }

    const unitMatch = remaining.match(/^(g|kg|ml|l|pck)(?=\s|$)/i)
    if (unitMatch) {
      unit = unitByToken[unitMatch[1]!.toLowerCase()]!
      prefix += unitMatch[0]
      remaining = remaining.slice(unitMatch[0].length)

      const spacingAfterUnit = remaining.match(/^\s+/)
      if (spacingAfterUnit) {
        prefix += spacingAfterUnit[0]
        remaining = remaining.slice(spacingAfterUnit[0].length)
      }
    }
  }

  return { quantity, unit, name: normalizeName(remaining), prefix }
}

export function parseQuickInput(text: string): QuickInputResult | null {
  const { name, quantity, unit } = analyzeQuickInput(text)
  if (name === '') return null
  return { quantity, unit, name }
}

export function quickInputPrefix(text: string): string {
  return analyzeQuickInput(text).prefix
}

export function mergeQuantity(existing: ListEntryState, incoming: { quantity: number, unit: Unit | null }): ListEntryState {
  if (existing.checked) {
    return { quantity: incoming.quantity, unit: incoming.unit, checked: false }
  }
  if (existing.unit === incoming.unit) {
    return { quantity: existing.quantity + incoming.quantity, unit: existing.unit, checked: false }
  }
  return { quantity: incoming.quantity, unit: incoming.unit, checked: false }
}

function formatNumber(value: number): string {
  const rounded = Math.round(value * 1000) / 1000
  return rounded.toString().replace('.', ',')
}

export function formatQuantity(quantity: number, unit: Unit | null): string {
  if (unit === null) {
    if (quantity === 1) return ''
    return `${formatNumber(quantity)} ×`
  }
  return `${formatNumber(quantity)} ${unitLabel[unit]}`
}
