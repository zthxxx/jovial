import { expect, test } from 'bun:test'
import { ansiColors } from './ansi.ts'
import { fromHex, toHex } from './hsv.ts'

test('the picker opens at the exact color of every terminal swatch', () => {
  for (const mode of ['light', 'dark'] as const) {
    for (const color of ansiColors(mode)) expect(toHex(fromHex(color))).toBe(color)
  }
})

test('gray and black preserve the hue for the next saturation adjustment', () => {
  for (const gray of ['#000000', '#808080', '#ffffff']) {
    const color = fromHex(gray, 210)
    expect(color.saturation).toBe(0)
    expect(color.hue).toBe(210)
    expect(toHex({ ...color, saturation: 1, value: 1 })).toBe('#0080ff')
  }
})

test('hue slider wraps to red and custom colors retain their RGB channels', () => {
  expect(toHex({ hue: 360, saturation: 1, value: 1 })).toBe('#ff0000')
  for (const color of ['#3cb289', '#ff0100', '#dd00cc', '#020102', '#03ffff']) {
    expect(toHex(fromHex(color))).toBe(color)
  }
})
