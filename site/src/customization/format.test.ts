import { expect, test } from 'bun:test'
import { withText } from './format.ts'
import { groups } from './options.ts'

test('editing visible separators preserves each original palette reference', () => {
  const affixes = groups.find(group => group.id === 'affixes')!.options
  for (const option of affixes.filter(option => /\.(prefix|suffix)\]/.test(option.key))) {
    const text = option.initial.replace(/\$\{JOVIAL_PALETTE\[[\w.-]+\]\}/g, '')
    expect(withText(option.initial, text)).toBe(option.initial)
  }
  expect(withText(' ${JOVIAL_PALETTE[conj.]}on ${JOVIAL_PALETTE[normal]}(', ' branch ('))
    .toBe(' ${JOVIAL_PALETTE[conj.]}branch ${JOVIAL_PALETTE[normal]}(')
  expect(withText('${JOVIAL_PALETTE[normal]}[', '')).toBe('')
  expect(withText(' ', '  ')).toBe('  ')
  expect(withText(' %k ', '  ')).toBe(' %k ')
  expect(withText(' %k ', '')).toBe('%k')
})
