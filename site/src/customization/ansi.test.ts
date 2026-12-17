import { expect, test } from 'bun:test'
import { ansiColors, foregroundColor, setForeground } from './ansi.ts'
import { generateConfig, groups } from './options.ts'
import { parseConfig } from './import.ts'

test('the terminal palette has 16 theme colors, 216 cube colors and 24 grays', () => {
  const dark = ansiColors('dark')
  const light = ansiColors('light')
  expect(dark).toHaveLength(256)
  expect(dark.slice(0, 16)).not.toEqual(light.slice(0, 16))
  expect(dark.slice(16)).toEqual(light.slice(16))
  expect([16, 86, 227, 231, 232, 255].map(index => dark[index]))
    .toEqual(['#000000', '#5fffd7', '#ffff5f', '#ffffff', '#080808', '#eeeeee'])
})

test('every theme default opens at its original index and survives a round trip', () => {
  for (const mode of ['dark', 'light'] as const) {
    const colors = ansiColors(mode)
    for (const option of groups.find(g => g.id === mode)!.options) {
      const raw = option.initial
      const picked = foregroundColor(raw, colors)
      expect(picked.index).toBeDefined()
      expect(setForeground('%B%F{45}', picked.value, raw)).toContain(raw.match(/%F\{\d+\}/)![0])
      expect(setForeground(setForeground(raw, '45', raw), picked.value, raw)).toBe(raw)
    }
  }
})

test('all indices are exported as indices, including on a shared bold color', () => {
  const colors = ansiColors('dark')
  for (let i = 0; i < colors.length; i++) {
    const raw = setForeground('%B%F{#aabbcc}', String(i), '')
    expect(raw).toBe('%B%F{' + i + '}')
    expect(foregroundColor(raw, colors).index).toBe(i)
    const values = { 'JOVIAL_PALETTE[path]': raw }
    expect(parseConfig(generateConfig(values)).values).toMatchObject(values)
  }
  expect(foregroundColor('%F{#09a}', colors).value).toBe('#0099AA')
  expect(foregroundColor('%F{256}', colors).index).toBeUndefined()
})
