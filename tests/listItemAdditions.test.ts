import { describe, expect, it } from 'vitest'
import { planAdditions, type ListEntry, type RequestedAddition } from '../shared/utils/listItemAdditions'

const products = [{ id: 1, name: 'Tomate' }, { id: 2, name: 'Mehl' }]

function request(name: string, overrides: Partial<RequestedAddition> = {}): RequestedAddition {
  return { name, quantity: 1, unit: null, createProduct: false, ...overrides }
}

function flourOnList(overrides: Partial<ListEntry> = {}): ListEntry {
  return { productId: 2, quantity: 1, unit: 'kg', checked: false, ...overrides }
}

describe('planAdditions', () => {
  it('finds an existing product case-insensitively, even with createProduct', () => {
    expect(planAdditions([request('  tomate ', { quantity: 4, createProduct: true })], products, [])).toEqual({
      additions: [{ productId: 1, name: 'Tomate', quantity: 4, unit: null }],
      problems: [],
    })
  })

  it('reports an unknown name unless createProduct is set', () => {
    expect(planAdditions([request('Tomaten')], products, [])).toEqual({
      additions: [],
      problems: [{ kind: 'unknownProduct', name: 'Tomaten' }],
    })
    expect(planAdditions([request('Kidneybohnen', { createProduct: true })], products, []).additions).toEqual([
      { productId: null, name: 'Kidneybohnen', quantity: 1, unit: null },
    ])
  })

  it('accepts the unit of the open entry and reports a different one', () => {
    expect(planAdditions([request('Mehl', { quantity: 2, unit: 'kg' })], products, [flourOnList()]).problems).toEqual([])
    expect(planAdditions([request('Mehl', { quantity: 500, unit: 'g' })], products, [flourOnList()])).toEqual({
      additions: [],
      problems: [{ kind: 'unitConflictOnList', name: 'Mehl', listQuantity: 1, listUnit: 'kg', requestedUnit: 'g' }],
    })
  })

  it('reports a conflict between pieces and a unit in both directions', () => {
    expect(planAdditions([request('Mehl')], products, [flourOnList()]).problems).toMatchObject([{ listUnit: 'kg', requestedUnit: null }])
    expect(planAdditions([request('Mehl', { unit: 'kg' })], products, [flourOnList({ unit: null })]).problems).toMatchObject([{ listUnit: null, requestedUnit: 'kg' }])
  })

  it('ignores the unit of a checked entry', () => {
    expect(planAdditions([request('Mehl', { quantity: 500, unit: 'g' })], products, [flourOnList({ checked: true })]).problems).toEqual([])
  })

  it('returns every problem at once and no additions', () => {
    const plan = planAdditions([
      request('Tomate'),
      request('Mehl', { unit: 'g' }),
      request('Kreuzkümmel'),
      request('Chili'),
    ], products, [flourOnList()])

    expect(plan.additions).toEqual([])
    expect(plan.problems.map(problem => [problem.kind, problem.name])).toEqual([
      ['unitConflictOnList', 'Mehl'],
      ['unknownProduct', 'Kreuzkümmel'],
      ['unknownProduct', 'Chili'],
    ])
  })

  it('adds up a product named twice in one request', () => {
    const plan = planAdditions([
      request('Kidneybohnen', { quantity: 1, createProduct: true }),
      request('kidneybohnen', { quantity: 2 }),
    ], products, [])
    expect(plan.additions).toEqual([{ productId: null, name: 'Kidneybohnen', quantity: 3, unit: null }])
  })

  it('reports a product named twice with different units', () => {
    const plan = planAdditions([request('Mehl', { unit: 'g' }), request('Mehl', { unit: 'kg' })], products, [])
    expect(plan.problems).toEqual([{ kind: 'unitConflictInRequest', name: 'Mehl', requestedUnits: ['g', 'kg'] }])
  })
})
