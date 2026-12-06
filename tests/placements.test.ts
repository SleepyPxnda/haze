import { describe, expect, it } from 'vitest'
import { prunedToast, stalePlacements, unreachablePlacements } from '../shared/utils/placements'

describe('stalePlacements', () => {
  it('flags a placement whose part no longer exists after the side has fewer parts', () => {
    const plan = {
      columns: 10,
      rows: 10,
      entrance: { x: 0, y: 0 },
      checkout: null,
      shelves: [{ id: 1, name: 'Regal 1', x: 3, y: 3, width: 4, height: 2, sides: { top: 1 } }],
      walls: [],
    }
    const placements = [{ id: 1, shelfId: 1, side: 'top' as const, part: 2 }]

    expect(stalePlacements(plan, placements)).toEqual(placements)
  })

  it('keeps a placement whose part still exists', () => {
    const plan = {
      columns: 10,
      rows: 10,
      entrance: { x: 0, y: 0 },
      checkout: null,
      shelves: [{ id: 1, name: 'Regal 1', x: 3, y: 3, width: 4, height: 2, sides: { top: 2 } }],
      walls: [],
    }
    const placements = [{ id: 1, shelfId: 1, side: 'top' as const, part: 2 }]

    expect(stalePlacements(plan, placements)).toEqual([])
  })

  it('flags a placement on a side that no longer faces an aisle because a wall blocks it', () => {
    const plan = {
      columns: 10,
      rows: 10,
      entrance: { x: 0, y: 0 },
      checkout: null,
      shelves: [{ id: 1, name: 'Regal 1', x: 3, y: 3, width: 2, height: 2, sides: {} }],
      walls: [{ id: 1, x: 3, y: 2, width: 2, height: 1 }],
    }
    const placements = [{ id: 1, shelfId: 1, side: 'top' as const, part: 1 }]

    expect(stalePlacements(plan, placements)).toEqual(placements)
  })

  it('flags a placement whose side is covered by a new shelf in front of it', () => {
    const plan = {
      columns: 10,
      rows: 10,
      entrance: { x: 0, y: 0 },
      checkout: null,
      shelves: [
        { id: 1, name: 'Regal 1', x: 3, y: 3, width: 2, height: 2, sides: {} },
        { id: 2, name: 'Regal 2', x: 3, y: 2, width: 2, height: 1, sides: {} },
      ],
      walls: [],
    }
    const placements = [{ id: 1, shelfId: 1, side: 'top' as const, part: 1 }]

    expect(stalePlacements(plan, placements)).toEqual(placements)
  })

  it('flags a placement whose side falls outside a shrunk grid', () => {
    const plan = {
      columns: 5,
      rows: 10,
      entrance: { x: 0, y: 0 },
      checkout: null,
      shelves: [{ id: 1, name: 'Regal 1', x: 3, y: 3, width: 2, height: 2, sides: {} }],
      walls: [],
    }
    const placements = [{ id: 1, shelfId: 1, side: 'right' as const, part: 1 }]

    expect(stalePlacements(plan, placements)).toEqual(placements)
  })

  it('flags a placement whose shelf has been deleted', () => {
    const plan = {
      columns: 10,
      rows: 10,
      entrance: { x: 0, y: 0 },
      checkout: null,
      shelves: [],
      walls: [],
    }
    const placements = [{ id: 1, shelfId: 1, side: 'top' as const, part: 1 }]

    expect(stalePlacements(plan, placements)).toEqual(placements)
  })

  it('flags a product exception whose part no longer exists after the side has fewer parts', () => {
    const plan = {
      columns: 10,
      rows: 10,
      entrance: { x: 0, y: 0 },
      checkout: null,
      shelves: [{ id: 1, name: 'Regal 1', x: 3, y: 3, width: 4, height: 2, sides: { top: 1 } }],
      walls: [],
    }
    const overrides = [
      { id: 1, productId: 7, shelfId: 1, side: 'top' as const, part: 2 },
      { id: 2, productId: 8, shelfId: 1, side: 'top' as const, part: 1 },
    ]

    expect(stalePlacements(plan, overrides)).toEqual([overrides[0]])
  })

  it('flags a product exception on a side blocked by a wall in front of it', () => {
    const plan = {
      columns: 10,
      rows: 10,
      entrance: { x: 0, y: 0 },
      checkout: null,
      shelves: [{ id: 1, name: 'Regal 1', x: 3, y: 3, width: 2, height: 2, sides: {} }],
      walls: [{ id: 1, x: 3, y: 2, width: 2, height: 1 }],
    }
    const overrides = [
      { id: 1, productId: 7, shelfId: 1, side: 'top' as const, part: 1 },
      { id: 2, productId: 8, shelfId: 1, side: 'left' as const, part: 1 },
    ]

    expect(stalePlacements(plan, overrides)).toEqual([overrides[0]])
  })
})

describe('unreachablePlacements', () => {
  it('flags a placement on a section that is not reachable from the entrance', () => {
    const plan = {
      columns: 10,
      rows: 10,
      entrance: { x: 0, y: 0 },
      checkout: null,
      shelves: [
        { id: 1, name: 'Regal 1', x: 3, y: 3, width: 2, height: 2, sides: {} },
        { id: 2, name: 'Regal 2', x: 5, y: 0, width: 2, height: 2, sides: {} },
      ],
      walls: [{ id: 1, x: 4, y: 0, width: 1, height: 10 }],
    }
    const placements = [{ id: 1, shelfId: 2, side: 'bottom' as const, part: 1 }]

    expect(unreachablePlacements(plan, placements)).toEqual(placements)
  })

  it('keeps a placement on a reachable section', () => {
    const plan = {
      columns: 10,
      rows: 10,
      entrance: { x: 0, y: 0 },
      checkout: null,
      shelves: [{ id: 1, name: 'Regal 1', x: 3, y: 3, width: 2, height: 2, sides: {} }],
      walls: [],
    }
    const placements = [{ id: 1, shelfId: 1, side: 'top' as const, part: 1 }]

    expect(unreachablePlacements(plan, placements)).toEqual([])
  })
})

describe('prunedToast', () => {
  it('returns null when nothing was removed', () => {
    expect(prunedToast(0, 0)).toBeNull()
  })

  it('formats a single removed placement', () => {
    expect(prunedToast(1, 0)).toBe('1 Platzierung entfernt.')
  })

  it('formats several removed placements', () => {
    expect(prunedToast(2, 0)).toBe('2 Platzierungen entfernt.')
  })

  it('formats a single removed exception', () => {
    expect(prunedToast(0, 1)).toBe('1 Ausnahme entfernt.')
  })

  it('formats several removed exceptions', () => {
    expect(prunedToast(0, 2)).toBe('2 Ausnahmen entfernt.')
  })

  it('combines placements and exceptions', () => {
    expect(prunedToast(1, 2)).toBe('1 Platzierung und 2 Ausnahmen entfernt.')
  })
})
