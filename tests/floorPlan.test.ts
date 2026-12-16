import { describe, expect, it } from 'vitest'
import {
  fitsInGrid,
  maxPartsForSide,
  moveSelection,
  nextShelfName,
  reachability,
  reachableSides,
  rectanglesOverlap,
  rectFits,
  rotateShelf,
  rotatedSectionLocation,
  sectionSides,
  sections,
  shelfPlacementIsValid,
  shrinkImpact,
  shrinkImpactMessage,
  snapshotFloorPlan,
  overridesOutsidePlan,
  restoredOverrides,
  splitSide,
  storeReadiness,
  straightWallRect,
  wallPlacementIsValid,
  withoutStaleSections,
} from '../shared/utils/floorPlan'

describe('rectanglesOverlap', () => {
  it('detects overlapping rectangles', () => {
    expect(rectanglesOverlap({ x: 0, y: 0, width: 3, height: 3 }, { x: 2, y: 2, width: 3, height: 3 })).toBe(true)
  })

  it('treats touching edges as not overlapping', () => {
    expect(rectanglesOverlap({ x: 0, y: 0, width: 3, height: 3 }, { x: 3, y: 0, width: 3, height: 3 })).toBe(false)
  })
})

describe('fitsInGrid', () => {
  it('accepts a rectangle inside the grid', () => {
    expect(fitsInGrid({ x: 1, y: 1, width: 2, height: 2 }, 10, 10)).toBe(true)
  })

  it('rejects a rectangle that falls outside the grid', () => {
    expect(fitsInGrid({ x: 8, y: 1, width: 3, height: 2 }, 10, 10)).toBe(false)
  })
})

describe('shelfPlacementIsValid', () => {
  const plan = {
    columns: 10,
    rows: 10,
    entrance: { x: 0, y: 0 },
    checkout: { x: 9, y: 9 },
    shelves: [{ id: 1, name: 'Regal 1', x: 3, y: 3, width: 2, height: 2, sides: {} }],
    walls: [{ id: 1, x: 8, y: 7, width: 1, height: 1 }],
  }

  it('rejects overlap with an existing shelf', () => {
    expect(shelfPlacementIsValid(plan, { x: 4, y: 4, width: 2, height: 2 })).toBe(false)
  })

  it('rejects placement on the entrance', () => {
    expect(shelfPlacementIsValid(plan, { x: 0, y: 0, width: 1, height: 1 })).toBe(false)
  })

  it('rejects placement on the checkout', () => {
    expect(shelfPlacementIsValid(plan, { x: 9, y: 9, width: 1, height: 1 })).toBe(false)
  })

  it('rejects overlap with an existing wall', () => {
    expect(shelfPlacementIsValid(plan, { x: 8, y: 7, width: 1, height: 1 })).toBe(false)
  })

  it('accepts a free, in-bounds rectangle', () => {
    expect(shelfPlacementIsValid(plan, { x: 6, y: 6, width: 2, height: 2 })).toBe(true)
  })

  it('allows a shelf to overlap its own previous position when excluded', () => {
    expect(shelfPlacementIsValid(plan, { x: 3, y: 3, width: 3, height: 3 }, 1)).toBe(true)
  })
})

describe('wallPlacementIsValid', () => {
  const plan = {
    columns: 10,
    rows: 10,
    entrance: { x: 0, y: 0 },
    checkout: { x: 9, y: 9 },
    shelves: [{ id: 1, name: 'Regal 1', x: 3, y: 3, width: 2, height: 2, sides: {} }],
    walls: [{ id: 1, x: 6, y: 6, width: 2, height: 2 }],
  }

  it('rejects a wall that falls outside the grid', () => {
    expect(wallPlacementIsValid(plan, { x: 9, y: 1, width: 2, height: 2 })).toBe(false)
  })

  it('rejects overlap with a shelf', () => {
    expect(wallPlacementIsValid(plan, { x: 4, y: 4, width: 1, height: 1 })).toBe(false)
  })

  it('rejects overlap with an existing wall', () => {
    expect(wallPlacementIsValid(plan, { x: 7, y: 7, width: 1, height: 1 })).toBe(false)
  })

  it('rejects placement on the entrance', () => {
    expect(wallPlacementIsValid(plan, { x: 0, y: 0, width: 1, height: 1 })).toBe(false)
  })

  it('rejects placement on the checkout', () => {
    expect(wallPlacementIsValid(plan, { x: 9, y: 9, width: 1, height: 1 })).toBe(false)
  })

  it('accepts a free, in-bounds rectangle', () => {
    expect(wallPlacementIsValid(plan, { x: 0, y: 5, width: 1, height: 3 })).toBe(true)
  })

  it('allows a wall to overlap its own previous position when excluded', () => {
    expect(wallPlacementIsValid(plan, { x: 6, y: 6, width: 3, height: 3 }, 1)).toBe(true)
  })
})

describe('sectionSides', () => {
  const columns = 10
  const rows = 10

  it('reports no sides for a shelf fully boxed in by other shelves', () => {
    const boxed = { id: 1, name: 'Regal 1', x: 3, y: 3, width: 1, height: 1, sides: {} }
    const shelves = [
      boxed,
      { id: 2, name: 'Regal 2', x: 2, y: 3, width: 1, height: 1, sides: {} },
      { id: 3, name: 'Regal 3', x: 4, y: 3, width: 1, height: 1, sides: {} },
      { id: 4, name: 'Regal 4', x: 3, y: 2, width: 1, height: 1, sides: {} },
      { id: 5, name: 'Regal 5', x: 3, y: 4, width: 1, height: 1, sides: {} },
    ]
    expect(sectionSides({ columns, rows, shelves, walls: [] }, boxed)).toEqual([])
  })

  it('reports the sides facing an aisle and not the grid edge', () => {
    const shelf = { id: 1, name: 'Regal 1', x: 0, y: 0, width: 2, height: 2, sides: {} }
    expect(sectionSides({ columns, rows, shelves: [shelf], walls: [] }, shelf).sort()).toEqual(['bottom', 'right'])
  })

  it('reports all four sides for a shelf in open aisle', () => {
    const shelf = { id: 1, name: 'Regal 1', x: 4, y: 4, width: 2, height: 2, sides: {} }
    expect(sectionSides({ columns, rows, shelves: [shelf], walls: [] }, shelf).sort()).toEqual(['bottom', 'left', 'right', 'top'])
  })

  it('reports no side for a shelf fully boxed in by walls', () => {
    const shelf = { id: 1, name: 'Regal 1', x: 4, y: 4, width: 1, height: 1, sides: {} }
    const walls = [
      { id: 1, x: 3, y: 4, width: 1, height: 1 },
      { id: 2, x: 5, y: 4, width: 1, height: 1 },
      { id: 3, x: 4, y: 3, width: 1, height: 1 },
      { id: 4, x: 4, y: 5, width: 1, height: 1 },
    ]
    expect(sectionSides({ columns, rows, shelves: [shelf], walls }, shelf)).toEqual([])
  })
})

describe('splitSide', () => {
  it('splits evenly when the length divides the parts', () => {
    expect(splitSide(4, 2)).toEqual([2, 2])
  })

  it('puts the remainder in the last part', () => {
    expect(splitSide(5, 2)).toEqual([2, 3])
  })

  it('splits three unequal parts with the remainder last', () => {
    expect(splitSide(4, 3)).toEqual([1, 1, 2])
  })

  it('never produces more parts than cells', () => {
    expect(splitSide(2, 4)).toHaveLength(2)
  })
})

describe('maxPartsForSide', () => {
  it('caps parts at 4 for long sides', () => {
    expect(maxPartsForSide(10)).toBe(4)
  })

  it('caps parts at the side length for short sides', () => {
    expect(maxPartsForSide(2)).toBe(2)
  })
})

describe('sections', () => {
  it('labels a single-part side without a fraction', () => {
    const shelf = { id: 1, name: 'Regal 4', x: 4, y: 4, width: 2, height: 1, sides: {} }
    const plan = { columns: 10, rows: 10, entrance: null, checkout: null, shelves: [shelf], walls: [] }
    const topSection = sections(plan).find(section => section.shelfId === 1 && section.side === 'top')
    expect(topSection?.label).toBe('Regal 4 · oben')
  })

  it('labels a multi-part side with the part fraction', () => {
    const shelf = { id: 1, name: 'Regal 4', x: 4, y: 4, width: 1, height: 2, sides: { left: 2 } }
    const plan = { columns: 10, rows: 10, entrance: null, checkout: null, shelves: [shelf], walls: [] }
    const leftSections = sections(plan).filter(section => section.shelfId === 1 && section.side === 'left')
    expect(leftSections.map(section => section.label)).toEqual(['Regal 4 · links, 1. Teil', 'Regal 4 · links, 2. Teil'])
  })
})

describe('reachability', () => {
  it('reports missing entrance and checkout', () => {
    const plan = { columns: 10, rows: 10, entrance: null, checkout: null, shelves: [], walls: [] }
    const problems = reachability(plan).map(problem => problem.type)
    expect(problems).toContain('entrance-missing')
    expect(problems).toContain('checkout-missing')
  })

  it('reports a shelf fully boxed in by other shelves', () => {
    const boxed = { id: 1, name: 'Regal 1', x: 3, y: 3, width: 1, height: 1, sides: {} }
    const shelves = [
      boxed,
      { id: 2, name: 'Regal 2', x: 2, y: 3, width: 1, height: 1, sides: {} },
      { id: 3, name: 'Regal 3', x: 4, y: 3, width: 1, height: 1, sides: {} },
      { id: 4, name: 'Regal 4', x: 3, y: 2, width: 1, height: 1, sides: {} },
      { id: 5, name: 'Regal 5', x: 3, y: 4, width: 1, height: 1, sides: {} },
    ]
    const plan = { columns: 10, rows: 10, entrance: { x: 0, y: 0 }, checkout: { x: 9, y: 9 }, shelves, walls: [] }
    const problems = reachability(plan)
    expect(problems).toEqual([{ type: 'shelf-unreachable', shelfId: 1, shelfName: 'Regal 1' }])
  })

  it('reports a shelf without an aisle side as shelf-without-side without an entrance', () => {
    const boxed = { id: 1, name: 'Regal 1', x: 3, y: 3, width: 1, height: 1, sides: {} }
    const shelves = [
      boxed,
      { id: 2, name: 'Regal 2', x: 2, y: 3, width: 1, height: 1, sides: {} },
      { id: 3, name: 'Regal 3', x: 4, y: 3, width: 1, height: 1, sides: {} },
      { id: 4, name: 'Regal 4', x: 3, y: 2, width: 1, height: 1, sides: {} },
      { id: 5, name: 'Regal 5', x: 3, y: 4, width: 1, height: 1, sides: {} },
    ]
    const plan = { columns: 10, rows: 10, entrance: null, checkout: null, shelves, walls: [] }
    const problems = reachability(plan).map(problem => problem.type)
    expect(problems).toContain('shelf-without-side')
    expect(problems).not.toContain('shelf-unreachable')
  })

  it('reports an unreachable checkout cut off by a wall of shelves', () => {
    const barrier = Array.from({ length: 10 }, (_, index) => ({ id: index + 1, name: `Regal ${index + 1}`, x: index, y: 5, width: 1, height: 1, sides: {} }))
    const plan = { columns: 10, rows: 10, entrance: { x: 0, y: 0 }, checkout: { x: 0, y: 9 }, shelves: barrier, walls: [] }
    const problems = reachability(plan).map(problem => problem.type)
    expect(problems).toContain('checkout-unreachable')
  })

  it('reports an unreachable checkout cut off by a wall', () => {
    const walls = Array.from({ length: 10 }, (_, index) => ({ id: index + 1, x: index, y: 5, width: 1, height: 1 }))
    const plan = { columns: 10, rows: 10, entrance: { x: 0, y: 0 }, checkout: { x: 0, y: 9 }, shelves: [], walls }
    const problems = reachability(plan).map(problem => problem.type)
    expect(problems).toContain('checkout-unreachable')
  })

  it('reports no problem for a shelf reachable from one side only', () => {
    const shelf = { id: 1, name: 'Regal 1', x: 5, y: 5, width: 1, height: 1, sides: {} }
    const walls = [
      { id: 1, x: 4, y: 6, width: 1, height: 1 },
      { id: 2, x: 6, y: 6, width: 1, height: 1 },
      { id: 3, x: 5, y: 7, width: 1, height: 1 },
    ]
    const plan = { columns: 10, rows: 10, entrance: { x: 0, y: 0 }, checkout: { x: 9, y: 9 }, shelves: [shelf], walls }
    expect(reachability(plan)).toEqual([])
  })

  it('reports a fully enclosed shelf as unreachable', () => {
    const shelf = { id: 1, name: 'Regal 1', x: 5, y: 5, width: 1, height: 1, sides: {} }
    const walls = [
      { id: 1, x: 4, y: 5, width: 1, height: 1 },
      { id: 2, x: 6, y: 5, width: 1, height: 1 },
      { id: 3, x: 5, y: 4, width: 1, height: 1 },
      { id: 4, x: 5, y: 6, width: 1, height: 1 },
    ]
    const plan = { columns: 10, rows: 10, entrance: { x: 0, y: 0 }, checkout: { x: 9, y: 9 }, shelves: [shelf], walls }
    expect(reachability(plan)).toEqual([{ type: 'shelf-unreachable', shelfId: 1, shelfName: 'Regal 1' }])
  })

  it('reports a shelf with no aisle side as unreachable with an entrance', () => {
    const boxed = { id: 1, name: 'Regal 1', x: 3, y: 3, width: 1, height: 1, sides: {} }
    const shelves = [
      boxed,
      { id: 2, name: 'Regal 2', x: 2, y: 3, width: 1, height: 1, sides: {} },
      { id: 3, name: 'Regal 3', x: 4, y: 3, width: 1, height: 1, sides: {} },
      { id: 4, name: 'Regal 4', x: 3, y: 2, width: 1, height: 1, sides: {} },
      { id: 5, name: 'Regal 5', x: 3, y: 4, width: 1, height: 1, sides: {} },
    ]
    const plan = { columns: 10, rows: 10, entrance: { x: 0, y: 0 }, checkout: { x: 9, y: 9 }, shelves, walls: [] }
    const problems = reachability(plan).map(problem => problem.type)
    expect(problems).toEqual(['shelf-unreachable'])
  })

  it('reports no problems for a fully reachable plan', () => {
    const shelf = { id: 1, name: 'Regal 1', x: 4, y: 4, width: 2, height: 2, sides: {} }
    const plan = { columns: 10, rows: 10, entrance: { x: 0, y: 0 }, checkout: { x: 9, y: 9 }, shelves: [shelf], walls: [] }
    expect(reachability(plan)).toEqual([])
  })
})

describe('reachableSides', () => {
  it('returns null without an entrance', () => {
    const shelf = { id: 1, name: 'Regal 1', x: 4, y: 4, width: 2, height: 2, sides: {} }
    const plan = { columns: 10, rows: 10, entrance: null, shelves: [shelf], walls: [] }
    expect(reachableSides(plan, shelf)).toBeNull()
  })

  it('excludes a walled-off side while keeping the reachable ones', () => {
    const shelf = { id: 1, name: 'Regal 1', x: 5, y: 5, width: 1, height: 1, sides: {} }
    const walls = [
      { id: 1, x: 4, y: 6, width: 1, height: 1 },
      { id: 2, x: 6, y: 6, width: 1, height: 1 },
      { id: 3, x: 5, y: 7, width: 1, height: 1 },
    ]
    const plan = { columns: 10, rows: 10, entrance: { x: 0, y: 0 }, shelves: [shelf], walls }
    expect(reachableSides(plan, shelf)).toEqual(['top', 'left', 'right'])
  })

  it('returns no sides for a fully enclosed shelf', () => {
    const shelf = { id: 1, name: 'Regal 1', x: 5, y: 5, width: 1, height: 1, sides: {} }
    const walls = [
      { id: 1, x: 4, y: 5, width: 1, height: 1 },
      { id: 2, x: 6, y: 5, width: 1, height: 1 },
      { id: 3, x: 5, y: 4, width: 1, height: 1 },
      { id: 4, x: 5, y: 6, width: 1, height: 1 },
    ]
    const plan = { columns: 10, rows: 10, entrance: { x: 0, y: 0 }, shelves: [shelf], walls }
    expect(reachableSides(plan, shelf)).toEqual([])
  })
})

describe('storeReadiness', () => {
  it('reports a missing entrance', () => {
    const plan = { columns: 10, rows: 10, entrance: null, checkout: null, shelves: [], walls: [] }
    expect(storeReadiness(plan, [])).toEqual({ ready: false, reason: 'Eingang fehlt' })
  })

  it('reports a missing checkout', () => {
    const plan = { columns: 10, rows: 10, entrance: { x: 0, y: 0 }, checkout: null, shelves: [], walls: [] }
    expect(storeReadiness(plan, [])).toEqual({ ready: false, reason: 'Kasse fehlt' })
  })

  it('reports an unreachable checkout', () => {
    const barrier = Array.from({ length: 10 }, (_, index) => ({ id: index + 1, name: `Regal ${index + 1}`, x: index, y: 5, width: 1, height: 1, sides: {} }))
    const plan = { columns: 10, rows: 10, entrance: { x: 0, y: 0 }, checkout: { x: 0, y: 9 }, shelves: barrier, walls: [] }
    expect(storeReadiness(plan, [])).toEqual({ ready: false, reason: 'Kasse nicht erreichbar' })
  })

  it('reports no placed category', () => {
    const plan = { columns: 10, rows: 10, entrance: { x: 0, y: 0 }, checkout: { x: 9, y: 9 }, shelves: [], walls: [] }
    expect(storeReadiness(plan, [])).toEqual({ ready: false, reason: 'Keine Kategorie platziert' })
  })

  it('is ready with an entrance, a checkout and a placed category', () => {
    const plan = { columns: 10, rows: 10, entrance: { x: 0, y: 0 }, checkout: { x: 9, y: 9 }, shelves: [], walls: [] }
    expect(storeReadiness(plan, [{ shelfId: 1, side: 'top', part: 1 }])).toEqual({ ready: true, reason: null })
  })
})

describe('sections reachable flag', () => {
  it('is null for every section without an entrance', () => {
    const shelf = { id: 1, name: 'Regal 1', x: 4, y: 4, width: 2, height: 2, sides: {} }
    const plan = { columns: 10, rows: 10, entrance: null, checkout: null, shelves: [shelf], walls: [] }
    expect(sections(plan).every(section => section.reachable === null)).toBe(true)
  })

  it('marks a walled-off side as unreachable and another side as reachable', () => {
    const shelf = { id: 1, name: 'Regal 1', x: 5, y: 5, width: 1, height: 1, sides: {} }
    const walls = [
      { id: 1, x: 4, y: 6, width: 1, height: 1 },
      { id: 2, x: 6, y: 6, width: 1, height: 1 },
      { id: 3, x: 5, y: 7, width: 1, height: 1 },
    ]
    const plan = { columns: 10, rows: 10, entrance: { x: 0, y: 0 }, checkout: { x: 9, y: 9 }, shelves: [shelf], walls }
    const shelfSections = sections(plan).filter(section => section.shelfId === 1)
    expect(shelfSections.find(section => section.side === 'bottom')?.reachable).toBe(false)
    expect(shelfSections.find(section => section.side === 'top')?.reachable).toBe(true)
  })
})

describe('shrinkImpact', () => {
  const basePlan = {
    columns: 10,
    rows: 10,
    entrance: { x: 0, y: 0 },
    checkout: { x: 9, y: 9 },
    shelves: [{ id: 1, name: 'Regal 1', x: 7, y: 0, width: 2, height: 1, sides: {} }],
    walls: [{ id: 1, x: 0, y: 9, width: 1, height: 1 }],
    placements: [{ shelfId: 1, side: 'top' as const, part: 1 }],
    overrides: [{ shelfId: 1, side: 'right' as const, part: 1 }],
  }

  it('reports nothing when the new size keeps everything', () => {
    expect(shrinkImpact(basePlan, 10, 10)).toEqual({ shelves: 0, walls: 0, placements: 0, exceptions: 0, entrance: false, checkout: false })
  })

  it('counts a shelf, its placement and its exception once it falls outside the grid', () => {
    expect(shrinkImpact(basePlan, 8, 10)).toEqual({ shelves: 1, walls: 0, placements: 1, exceptions: 1, entrance: false, checkout: true })
  })

  it('counts a wall that falls outside the grid', () => {
    expect(shrinkImpact(basePlan, 10, 8)).toEqual({ shelves: 0, walls: 1, placements: 0, exceptions: 0, entrance: false, checkout: true })
  })

  it('flags the entrance moving out of the grid', () => {
    const plan = { ...basePlan, entrance: { x: 9, y: 0 }, checkout: null, shelves: [], walls: [], placements: [], overrides: [] }
    expect(shrinkImpact(plan, 9, 10)).toEqual({ shelves: 0, walls: 0, placements: 0, exceptions: 0, entrance: true, checkout: false })
  })
})

describe('shrinkImpactMessage', () => {
  it('returns null when nothing is removed', () => {
    expect(shrinkImpactMessage({ shelves: 0, walls: 0, placements: 0, exceptions: 0, entrance: false, checkout: false })).toBeNull()
  })

  it('joins several non-zero parts with correct singular and plural forms', () => {
    expect(shrinkImpactMessage({ shelves: 2, walls: 0, placements: 3, exceptions: 1, entrance: false, checkout: false }))
      .toBe('2 Regale, 3 Platzierungen und 1 Ausnahme werden entfernt.')
  })

  it('renders a single removed part in singular', () => {
    expect(shrinkImpactMessage({ shelves: 1, walls: 0, placements: 0, exceptions: 0, entrance: false, checkout: false })).toBe('1 Regal wird entfernt.')
  })

  it('includes the entrance and checkout as words', () => {
    expect(shrinkImpactMessage({ shelves: 0, walls: 0, placements: 0, exceptions: 0, entrance: true, checkout: true }))
      .toBe('der Eingang und die Kasse werden entfernt.')
  })
})

describe('rectFits', () => {
  const plan = {
    columns: 10,
    rows: 10,
    entrance: { x: 0, y: 0 },
    checkout: { x: 9, y: 9 },
    shelves: [{ id: 1, name: 'Regal 1', x: 3, y: 3, width: 2, height: 2, sides: {} }],
    walls: [{ id: 1, x: 8, y: 7, width: 1, height: 1 }],
  }

  it('rejects overlap with a shelf', () => {
    expect(rectFits(plan, { x: 4, y: 4, width: 1, height: 1 })).toBe(false)
  })

  it('rejects a rectangle outside the grid', () => {
    expect(rectFits(plan, { x: 9, y: 9, width: 2, height: 2 })).toBe(false)
  })

  it('lets a dragged shelf pass over its own previous position when ignored', () => {
    expect(rectFits(plan, { x: 3, y: 3, width: 2, height: 2 }, { shelfIds: [1] })).toBe(true)
  })

  it('still rejects a wall overlap when only the shelf is ignored', () => {
    expect(rectFits(plan, { x: 8, y: 7, width: 1, height: 1 }, { shelfIds: [1] })).toBe(false)
  })
})

describe('moveSelection', () => {
  const plan = {
    columns: 10,
    rows: 10,
    entrance: { x: 0, y: 0 },
    checkout: { x: 9, y: 9 },
    shelves: [
      { id: 1, name: 'Regal 1', x: 3, y: 3, width: 2, height: 2, sides: {} },
      { id: 2, name: 'Regal 2', x: 6, y: 3, width: 1, height: 1, sides: {} },
    ],
    walls: [{ id: 1, x: 3, y: 6, width: 1, height: 1 }],
  }

  it('moves a mix of shelf, wall, entrance and checkout together', () => {
    const result = moveSelection(plan, [{ kind: 'shelf', id: 1 }, { kind: 'wall', id: 1 }, { kind: 'entrance', id: 0 }], 1, 0)
    expect(result.moved).toBe(true)
    expect(result.plan.shelves.find(shelf => shelf.id === 1)).toMatchObject({ x: 4, y: 3 })
    expect(result.plan.walls.find(wall => wall.id === 1)).toMatchObject({ x: 4, y: 6 })
    expect(result.plan.entrance).toEqual({ x: 1, y: 0 })
    expect(result.plan.shelves.find(shelf => shelf.id === 2)).toMatchObject({ x: 6, y: 3 })
  })

  it('changes nothing when the move would collide with an unselected element', () => {
    const result = moveSelection(plan, [{ kind: 'shelf', id: 1 }], 3, 0)
    expect(result.moved).toBe(false)
    expect(result.plan).toBe(plan)
  })

  it('changes nothing when the move would leave the grid', () => {
    const result = moveSelection(plan, [{ kind: 'checkout', id: 0 }], 1, 0)
    expect(result.moved).toBe(false)
  })
})

describe('rotateShelf', () => {
  it('swaps width and height around the top-left cell', () => {
    const shelf = { id: 1, name: 'Regal 1', x: 2, y: 3, width: 4, height: 1, sides: {} }
    expect(rotateShelf(shelf)).toMatchObject({ x: 2, y: 3, width: 1, height: 4 })
  })

  it('remaps side parts clockwise, top to right to bottom to left to top', () => {
    const shelf = { id: 1, name: 'Regal 1', x: 0, y: 0, width: 4, height: 1, sides: { top: 2, bottom: 1 } }
    expect(rotateShelf(shelf).sides).toEqual({ right: 2, left: 1 })
  })
})

describe('rotatedSectionLocation', () => {
  const shelf = { id: 1, name: 'Regal 1', x: 2, y: 2, width: 4, height: 3, sides: { top: 2, right: 3, bottom: 2, left: 3 } }

  it('keeps the part number when top turns into right and bottom into left', () => {
    expect(rotatedSectionLocation({ side: 'top' as const, part: 1 }, shelf)).toEqual({ side: 'right', part: 1 })
    expect(rotatedSectionLocation({ side: 'bottom' as const, part: 2 }, shelf)).toEqual({ side: 'left', part: 2 })
  })

  it('counts the part from the other end when right turns into bottom and left into top', () => {
    expect(rotatedSectionLocation({ side: 'right' as const, part: 1 }, shelf)).toEqual({ side: 'bottom', part: 3 })
    expect(rotatedSectionLocation({ side: 'left' as const, part: 3 }, shelf)).toEqual({ side: 'top', part: 1 })
  })

  it('keeps the section at the same corner of the shelf after rotating', () => {
    const plan = { columns: 20, rows: 20, entrance: null, checkout: null, shelves: [shelf], walls: [] }
    const rotated = rotateShelf(shelf)
    const before = sections(plan).find(section => section.side === 'right' && section.part === 1)!
    expect(before.accessCells[0]!.y).toBe(shelf.y)
    const location = rotatedSectionLocation({ side: 'right' as const, part: 1 }, shelf)
    const after = sections({ ...plan, shelves: [rotated] }).find(section => section.side === location.side && section.part === location.part)!
    expect(Math.max(...after.accessCells.map(cell => cell.x))).toBe(rotated.x + rotated.width - 1)
  })
})

describe('withoutStaleSections', () => {
  const snapshot = {
    columns: 10,
    rows: 10,
    entrance: null,
    checkout: null,
    shelves: [{ id: 1, name: 'Regal 1', x: 2, y: 2, width: 3, height: 1 }, { id: 2, name: 'Regal 2', x: 2, y: 3, width: 3, height: 1 }],
    shelfSides: [],
    walls: [],
    placements: [{ id: 1, categoryId: 1, shelfId: 1, side: 'bottom' as const, part: 1 }, { id: 2, categoryId: 2, shelfId: 1, side: 'top' as const, part: 1 }],
    overrides: [{ id: 1, productId: 1, shelfId: 2, side: 'top' as const, part: 1 }],
  }

  it('drops placements and exceptions on sides that no longer face an aisle', () => {
    const result = withoutStaleSections(snapshot)
    expect(result.snapshot.placements.map(item => item.id)).toEqual([2])
    expect(result.snapshot.overrides).toEqual([])
    expect(result.removedPlacements).toBe(1)
    expect(result.removedExceptions).toBe(1)
  })
})

describe('straightWallRect', () => {
  it('snaps a horizontal drag to a one-thick rectangle', () => {
    expect(straightWallRect({ x: 2, y: 5 }, { x: 6, y: 5 })).toEqual({ x: 2, y: 5, width: 5, height: 1 })
  })

  it('snaps a vertical drag to a one-thick rectangle', () => {
    expect(straightWallRect({ x: 2, y: 5 }, { x: 2, y: 1 })).toEqual({ x: 2, y: 1, width: 1, height: 5 })
  })

  it('picks the axis with the larger delta when the drag is diagonal', () => {
    expect(straightWallRect({ x: 0, y: 0 }, { x: 5, y: 2 })).toEqual({ x: 0, y: 0, width: 6, height: 1 })
  })

  it('returns a single cell for a click without drag', () => {
    expect(straightWallRect({ x: 4, y: 4 }, { x: 4, y: 4 })).toEqual({ x: 4, y: 4, width: 1, height: 1 })
  })
})

describe('nextShelfName', () => {
  it('reuses the first free number after a gap', () => {
    expect(nextShelfName(['Regal 1', 'Regal 3'])).toBe('Regal 2')
  })

  it('starts at 1 with no existing shelves', () => {
    expect(nextShelfName([])).toBe('Regal 1')
  })
})

describe('restoredOverrides', () => {
  const snapshot = {
    columns: 10,
    rows: 10,
    entrance: { x: 0, y: 9 },
    checkout: { x: 9, y: 9 },
    shelves: [{ id: 1, name: 'Regal 1', x: 2, y: 2, width: 3, height: 1 }],
    shelfSides: [],
    walls: [],
  }
  const plan = snapshotFloorPlan(snapshot)
  const onShelf = (id: number, productId: number) => ({ id, productId, shelfId: 1, side: 'top' as const, part: 1 })
  const onMissingShelf = (id: number, productId: number) => ({ id, productId, shelfId: 2, side: 'top' as const, part: 1 })

  it('keeps the current exceptions instead of the ones from the snapshot', () => {
    expect(restoredOverrides(plan, [onShelf(5, 50)], [])).toEqual([onShelf(5, 50)])
  })

  it('brings back exceptions the undone step removed', () => {
    expect(restoredOverrides(plan, [onShelf(5, 50)], [onShelf(3, 30)])).toEqual([onShelf(5, 50), onShelf(3, 30)])
  })

  it('drops current exceptions whose section is gone in the restored plan', () => {
    expect(restoredOverrides(plan, [onMissingShelf(6, 60)], [])).toEqual([])
    expect(overridesOutsidePlan(plan, [onShelf(5, 50), onMissingShelf(6, 60)])).toEqual([onMissingShelf(6, 60)])
  })

  it('lets a current exception win over a removed one for the same product', () => {
    expect(restoredOverrides(plan, [onShelf(5, 30)], [onShelf(3, 30)])).toEqual([onShelf(5, 30)])
  })
})
