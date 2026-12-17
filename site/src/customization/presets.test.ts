import { $ } from 'bun'
import { expect, test } from 'bun:test'
import { fileURLToPath } from 'node:url'
import { parseConfig } from './import.ts'
import { generateConfig, previewConfig } from './options.ts'
import { normalizeOrders } from './order.ts'
import { presets } from './presets.ts'

test('each preset exports only overrides and reopens as the same editable settings', () => {
  expect(presets[0]!.values).toEqual({})
  expect(new Set(presets.map(preset => preset.id)).size).toBe(presets.length)
  for (const { values } of presets) {
    expect(values.JOVIAL_THEME_MODE).toBeUndefined()
    const imported = parseConfig(generateConfig(values))
    expect(imported.skipped).toEqual([])
    expect(normalizeOrders(imported.values)).toEqual(values)
  }
})

const theme = fileURLToPath(new URL('../../../jovial.zsh-theme', import.meta.url))

test('Zsh renders the preset palettes and keeps the two-line prompt on narrow terminals', async () => {
  const arrows = new Set<string>()
  for (const { values } of presets.slice(1)) {
    const { before, after } = previewConfig(values)
    expect(before).toBe('')
    for (const mode of ['dark', 'light']) {
      const script = `
        JOVIAL_THEME_MODE=${mode}
        source "$1" || exit 1
        ${after}
        JOVIAL_AFFIXES[hostname]=unkernel
        JOVIAL_AFFIXES[username]=zthxxx
        JOVIAL_AFFIXES[current-dir]='~/Project'
        @jov.apply-theme-mode
        @jov.init-affix
        @jov.set-host-name
        @jov.set-user-name
        @jov.set-current-dir
        @jov.set-typing-pointer
        for COLUMNS in 120 32; do
          @jovial-prompt
        done
      `
      const result = await $`zsh -f -c ${script} zsh ${theme}`.quiet()
      expect(result.stderr.toString()).toBe('')
      const lines = result.text().trimEnd().split('\n')
      expect(lines).toHaveLength(4)
      const palette = 'JOVIAL_PALETTE_' + mode.toUpperCase()
      for (const index of [0, 2]) {
        expect(lines[index]).toContain(values[palette + '[path]'] + '~/Project')
        expect(lines[index + 1]).toContain(values[palette + '[typing]'] + values['JOVIAL_SYMBOL[arrow]'])
      }
    }
    arrows.add(values['JOVIAL_SYMBOL[arrow]']!)
  }
  expect(arrows.size).toBe(presets.length - 1)
})
