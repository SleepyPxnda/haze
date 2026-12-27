import { describe, expect, it } from 'vitest'
import { centerOn, clampViewport, MAX_SCALE, MIN_SCALE, panBy, rescaleViewport, viewBoxFor, zoomAt } from '../shared/utils/viewport'

const size = { width: 300, height: 200 }

describe('clampViewport', () => {
  it('centres the whole plan at scale 1 regardless of the given centre', () => {
    const viewport = clampViewport({ scale: 1, centerX: 0, centerY: 0 }, size.width, size.height)
    expect(viewport).toEqual({ scale: 1, centerX: 150, centerY: 100 })
  })

  it('clamps the scale to the 1-4 range', () => {
    expect(clampViewport({ scale: 10, centerX: 150, centerY: 100 }, size.width, size.height).scale).toBe(MAX_SCALE)
    expect(clampViewport({ scale: 0.2, centerX: 150, centerY: 100 }, size.width, size.height).scale).toBe(MIN_SCALE)
  })

  it('clamps the centre so the visible window stays inside the plan at every edge at scale 2', () => {
    const topLeft = clampViewport({ scale: 2, centerX: -100, centerY: -100 }, size.width, size.height)
    expect(topLeft).toEqual({ scale: 2, centerX: 75, centerY: 50 })

    const bottomRight = clampViewport({ scale: 2, centerX: 1000, centerY: 1000 }, size.width, size.height)
    expect(bottomRight).toEqual({ scale: 2, centerX: 225, centerY: 150 })
  })

  it('clamps the centre at scale 4', () => {
    const topLeft = clampViewport({ scale: 4, centerX: -100, centerY: -100 }, size.width, size.height)
    expect(topLeft).toEqual({ scale: 4, centerX: 37.5, centerY: 25 })

    const bottomRight = clampViewport({ scale: 4, centerX: 1000, centerY: 1000 }, size.width, size.height)
    expect(bottomRight).toEqual({ scale: 4, centerX: 262.5, centerY: 175 })
  })
})

describe('clampViewport with a custom scale range', () => {
  it('clamps to the given range instead of the default', () => {
    const range = { minScale: 0.5, maxScale: 4 }
    expect(clampViewport({ scale: 0.1, centerX: 150, centerY: 100 }, size.width, size.height, range).scale).toBe(0.5)
    expect(clampViewport({ scale: 10, centerX: 150, centerY: 100 }, size.width, size.height, range).scale).toBe(4)
  })

  it('keeps the plan centred when zoomed out below the plan size', () => {
    const viewport = clampViewport({ scale: 0.5, centerX: 0, centerY: 0 }, size.width, size.height, { minScale: 0.5, maxScale: 4 })
    expect(viewBoxFor(viewport, size)).toBe('-150 -100 600 400')
  })
})

describe('zoomAt', () => {
  it('keeps the anchor point fixed on screen while zooming in', () => {
    const start = { scale: 1, centerX: 150, centerY: 100 }
    const point = { x: 50, y: 40 }
    const zoomed = zoomAt(start, 2, point, size)

    expect(zoomed.scale).toBe(2)
    const startScreenOffsetX = (point.x - start.centerX) * start.scale
    const zoomedScreenOffsetX = (point.x - zoomed.centerX) * zoomed.scale
    expect(zoomedScreenOffsetX).toBeCloseTo(startScreenOffsetX, 5)
  })

  it('never zooms past the maximum scale', () => {
    const zoomed = zoomAt({ scale: 3.5, centerX: 150, centerY: 100 }, 2, { x: 150, y: 100 }, size)
    expect(zoomed.scale).toBe(MAX_SCALE)
  })

  it('never zooms below the minimum scale', () => {
    const zoomed = zoomAt({ scale: 1.2, centerX: 150, centerY: 100 }, 1 / 1.5, { x: 150, y: 100 }, size)
    expect(zoomed.scale).toBe(MIN_SCALE)
  })
})

describe('panBy', () => {
  it('pans by the given delta', () => {
    const panned = panBy({ scale: 2, centerX: 150, centerY: 100 }, 10, -5, size)
    expect(panned).toEqual({ scale: 2, centerX: 160, centerY: 95 })
  })

  it('clamps the pan so the plan never leaves its frame', () => {
    const panned = panBy({ scale: 2, centerX: 150, centerY: 100 }, 1000, 1000, size)
    expect(panned).toEqual({ scale: 2, centerX: 225, centerY: 150 })
  })
})

describe('panBy with keepVisible', () => {
  const range = { minScale: 0.5, maxScale: 4, keepVisible: 0.25 }

  it.each([0.5, 1, 2])('moves the view by the full delta at scale %s', (scale) => {
    const panned = panBy({ scale, centerX: 150, centerY: 100 }, 20, -10, size, range)
    expect(panned).toEqual({ scale, centerX: 170, centerY: 90 })
  })

  it.each([0.5, 1, 2])('keeps a quarter of the smaller side visible at every edge at scale %s', (scale) => {
    const windowWidth = size.width / scale
    const windowHeight = size.height / scale
    const farEnd = panBy({ scale, centerX: 150, centerY: 100 }, 10000, 10000, size, range)
    const farStart = panBy({ scale, centerX: 150, centerY: 100 }, -10000, -10000, size, range)

    expect(size.width - (farEnd.centerX - windowWidth / 2)).toBeCloseTo(Math.min(windowWidth, size.width) / 4)
    expect(size.height - (farEnd.centerY - windowHeight / 2)).toBeCloseTo(Math.min(windowHeight, size.height) / 4)
    expect(farStart.centerX + windowWidth / 2).toBeCloseTo(Math.min(windowWidth, size.width) / 4)
    expect(farStart.centerY + windowHeight / 2).toBeCloseTo(Math.min(windowHeight, size.height) / 4)
  })
})

describe('rescaleViewport', () => {
  it('keeps the same part of the plan in view when its pixel size changes', () => {
    expect(rescaleViewport({ scale: 2, centerX: 75, centerY: 150 }, size, { width: 600, height: 400 })).toEqual({ scale: 2, centerX: 150, centerY: 300 })
  })
})

describe('centerOn', () => {
  it('centres on the given point', () => {
    const centered = centerOn({ scale: 2, centerX: 150, centerY: 100 }, { x: 200, y: 120 }, size)
    expect(centered).toEqual({ scale: 2, centerX: 200, centerY: 120 })
  })

  it('stays clamped when centring near an edge', () => {
    const centered = centerOn({ scale: 2, centerX: 150, centerY: 100 }, { x: 10, y: 5 }, size)
    expect(centered).toEqual({ scale: 2, centerX: 75, centerY: 50 })
  })
})

describe('viewBoxFor', () => {
  it('equals the full plan at scale 1', () => {
    expect(viewBoxFor({ scale: 1, centerX: 150, centerY: 100 }, size)).toBe('0 0 300 200')
  })

  it('shows a quarter of the plan at scale 2 centred on the plan', () => {
    expect(viewBoxFor({ scale: 2, centerX: 150, centerY: 100 }, size)).toBe('75 50 150 100')
  })
})
