import { normalizeName, sameName } from './names'
import type { ListEntryState, Unit } from './quickInput'

export interface RequestedAddition {
  name: string
  quantity: number
  unit: Unit | null
  createProduct: boolean
}

export interface KnownProduct {
  id: number
  name: string
}

export interface ListEntry extends ListEntryState {
  productId: number
}

export interface PlannedAddition {
  productId: number | null
  name: string
  quantity: number
  unit: Unit | null
}

export type AdditionProblem
  = | { kind: 'unknownProduct', name: string }
    | { kind: 'unitConflictOnList', name: string, listQuantity: number, listUnit: Unit | null, requestedUnit: Unit | null }
    | { kind: 'unitConflictInRequest', name: string, requestedUnits: (Unit | null)[] }

export interface AdditionPlan {
  additions: PlannedAddition[]
  problems: AdditionProblem[]
}

interface AdditionGroup {
  product: KnownProduct | undefined
  name: string
  requests: RequestedAddition[]
}

function groupByProduct(requests: RequestedAddition[], products: KnownProduct[]): AdditionGroup[] {
  const groups: AdditionGroup[] = []
  for (const request of requests) {
    const existingGroup = groups.find(group => sameName(group.name, request.name))
    if (existingGroup) {
      existingGroup.requests.push(request)
      continue
    }
    const product = products.find(candidate => sameName(candidate.name, request.name))
    groups.push({ product, name: product?.name ?? normalizeName(request.name), requests: [request] })
  }
  return groups
}

function findProblems(group: AdditionGroup, units: (Unit | null)[], entries: ListEntry[]): AdditionProblem[] {
  const { product, name, requests } = group
  const problems: AdditionProblem[] = []

  if (!product && !requests.some(request => request.createProduct)) {
    problems.push({ kind: 'unknownProduct', name })
  }
  if (units.length > 1) {
    problems.push({ kind: 'unitConflictInRequest', name, requestedUnits: units })
  }

  const openEntry = entries.find(entry => entry.productId === product?.id && !entry.checked)
  const conflictingUnit = openEntry && units.find(unit => unit !== openEntry.unit)
  if (openEntry && conflictingUnit !== undefined) {
    problems.push({
      kind: 'unitConflictOnList',
      name,
      listQuantity: openEntry.quantity,
      listUnit: openEntry.unit,
      requestedUnit: conflictingUnit,
    })
  }
  return problems
}

export function planAdditions(requests: RequestedAddition[], products: KnownProduct[], entries: ListEntry[]): AdditionPlan {
  const plan: AdditionPlan = { additions: [], problems: [] }

  for (const group of groupByProduct(requests, products)) {
    const units = [...new Set(group.requests.map(request => request.unit))]
    plan.problems.push(...findProblems(group, units, entries))
    plan.additions.push({
      productId: group.product?.id ?? null,
      name: group.name,
      quantity: group.requests.reduce((total, request) => total + request.quantity, 0),
      unit: units[0] ?? null,
    })
  }

  return plan.problems.length > 0 ? { additions: [], problems: plan.problems } : plan
}
