import { describe, expect, it } from 'vitest'
import { deriveProductIcon, isProductIconKey, neutralProductIcon, productIconFor, productIconGroups, productIconKeys, productIconLabel, searchProductIcons } from '../shared/utils/productIcons'

describe('productIconGroups', () => {
  it('offers every icon exactly once in six groups', () => {
    const offered = productIconGroups.flatMap(group => group.icons.map(icon => icon.key))
    expect(productIconGroups).toHaveLength(6)
    expect(offered).toHaveLength(59)
    expect([...offered].sort()).toEqual([...productIconKeys].sort())
  })

  it('names every icon in German with a unique label and at least one keyword', () => {
    const icons = productIconGroups.flatMap(group => group.icons)
    expect(new Set(icons.map(icon => icon.label)).size).toBe(icons.length)
    expect(icons.every(icon => icon.keywords.length > 0)).toBe(true)
  })

  it('assigns no keyword to two icons', () => {
    const keywords = productIconGroups.flatMap(group => group.icons.flatMap(icon => icon.keywords.map(keyword => keyword.toLowerCase())))
    const repeated = keywords.filter((keyword, index) => keywords.indexOf(keyword) !== index)
    expect(repeated).toEqual([])
  })
})

describe('deriveProductIcon', () => {
  it.each([
    ['Milch', 'milk'],
    ['Vollmilch', 'milk'],
    ['H-Milch 3,5 %', 'milk'],
    ['Buttermilch', 'milk'],
    ['Butter', 'cheese'],
    ['Butterkekse', 'cookie'],
    ['Erdnussbutter', 'nut'],
    ['Äpfel', 'apple'],
    ['ÄPFEL', 'apple'],
    ['Aepfel', 'apple'],
    ['A\u0308pfel', 'apple'],
    ['Käse', 'cheese'],
    ['Kaese', 'cheese'],
    ['Spaghetti', 'soup'],
    ['Kaffee', 'coffee'],
    ['Früchtetee', 'coffee'],
    ['Eistee', 'cup-soda'],
    ['Pesto', 'leafy-green'],
    ['Brötchen', 'croissant'],
    ['Küchenrolle', 'brush-cleaning'],
    ['Käsekuchen', 'cake-slice'],
    ['Tiefkühlpizza', 'pizza'],
    ['TK-Erbsen', 'bean'],
    ['Olivenöl', 'utensils'],
    ['Crème fraîche', 'milk'],
    ['Schokolade', 'candy'],
  ])('finds the icon for %s', (name, expected) => {
    expect(deriveProductIcon(name)).toBe(expected)
  })

  it.each([
    ['Ei', 'egg'],
    ['6 Eier', 'egg'],
    ['Reis', 'cooking-pot'],
    ['Fleisch', 'beef'],
    ['Wein', 'wine'],
    ['Schweinefilet', 'ham'],
    ['Vanilleeis', 'ice-cream-cone'],
    ['Preiselbeeren', 'cherry'],
    ['Kamillentee', 'coffee'],
    ['Hustentee', 'coffee'],
    ['Entenbrust', 'drumstick'],
  ])('does not mistake a short keyword inside %s', (name, expected) => {
    expect(deriveProductIcon(name)).toBe(expected)
  })

  it.each([
    ['Blumenkohl', 'leafy-green'],
    ['Hühnereier', 'egg'],
    ['Zuckermais', 'can'],
    ['Weingummi', 'candy'],
    ['500 g Hack', 'beef'],
    ['Gemischtes Hack', 'beef'],
    ['Butterbrot', 'sandwich'],
    ['Fencheltee', 'coffee'],
    ['Zimtschnecken', 'cake-slice'],
    ['Knoblauchbaguette', 'croissant'],
  ])('names the product, not its first part, for %s', (name, expected) => {
    expect(deriveProductIcon(name)).toBe(expected)
  })

  it.each(['Tortilla-Wraps', 'Xyz', '', '   ', '%'])('falls back to the basket for "%s"', (name) => {
    expect(deriveProductIcon(name)).toBe(neutralProductIcon)
  })
})

describe('productIconFor', () => {
  it('prefers the chosen icon over the name', () => {
    expect(productIconFor('Milch', 'gift')).toBe('gift')
  })

  it.each([null, undefined, '', 'unknown-icon', 'shopping-basket'])('treats %s as automatic', (stored) => {
    expect(isProductIconKey(stored)).toBe(false)
    expect(productIconFor('Milch', stored)).toBe('milk')
  })
})

describe('productIconLabel', () => {
  it('names chosen and neutral icons', () => {
    expect(productIconLabel('milk')).toBe('Milch')
    expect(productIconLabel(neutralProductIcon)).toBe('Einkaufskorb')
  })
})

describe('searchProductIcons', () => {
  function foundKeys(query: string): string[] {
    return searchProductIcons(query).flatMap(group => group.icons.map(icon => icon.key))
  }

  it('returns all icons without a query', () => {
    expect(foundKeys('  ')).toHaveLength(59)
  })

  it('finds icons by label and by keyword, ignoring case and umlaut spelling', () => {
    expect(foundKeys('KAESE')).toContain('cheese')
    expect(foundKeys('gouda')).toEqual(['cheese'])
    expect(foundKeys('Zahnbürste')).toEqual(['toothbrush'])
  })

  it('leaves out groups without a match', () => {
    expect(searchProductIcons('gouda')).toHaveLength(1)
    expect(searchProductIcons('qqq')).toEqual([])
  })
})
