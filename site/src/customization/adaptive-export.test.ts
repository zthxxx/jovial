import { $ } from 'bun'
import { expect, test } from 'bun:test'
import { fileURLToPath } from 'node:url'
import { generateConfig, groups, type Values } from './options.ts'
import { presets } from './presets.ts'

const theme = fileURLToPath(new URL('../../../jovial.zsh-theme', import.meta.url))
const defaults = Object.fromEntries(groups.flatMap(group => group.options.map(option => [option.key, option.initial])))

async function checkAdaptiveExport(values: Values) {
  const block = generateConfig({ ...values, JOVIAL_THEME_MODE: 'light' })
  expect(block).toBe(generateConfig({ ...values, JOVIAL_THEME_MODE: 'dark' }))
  expect(block).toBe(generateConfig(values))
  expect(block).not.toContain('JOVIAL_THEME_MODE')

  for (const [mode, background] of [['dark', '15;0'], ['light', '0;15']] as const) {
    // Start outside the checkout so Git state cannot replace the normal arrow.
    const script = `
      cd /
      source "$1" || exit 1
      ${block}
      COLUMNS=120 LINES=10
      @jov.prompt-prepare
      print -r -- "$JOVIAL_THEME_MODE"
      @jovial-prompt
    `
    const result = await $`env -i PATH=${process.env.PATH} LANG=C.UTF-8 COLORFGBG=${background} zsh -f -c ${script} zsh ${theme}`.quiet()
    expect(result.stderr.toString()).toBe('')
    const [detected, first, second] = result.text().split('\n')
    expect(detected).toBe(mode)
    const color = (key: string) => {
      const name = 'JOVIAL_PALETTE_' + mode.toUpperCase() + '[' + key + ']'
      return values['JOVIAL_PALETTE[' + key + ']'] ?? values[name] ?? defaults[name]!
    }
    expect(first).toContain(color('path') + '/')
    expect(second).toContain(color('typing') + (values['JOVIAL_SYMBOL[arrow]'] ?? defaults['JOVIAL_SYMBOL[arrow]']))
  }
}

for (const preset of presets) {
  test(preset.name + ' exports one block that adapts to either terminal background', async () => {
    await checkAdaptiveExport(preset.values)
  })
}

test('per-background edits and a linked color survive automatic detection together', async () => {
  await checkAdaptiveExport({
    'JOVIAL_PALETTE_DARK[path]': '%F{86}',
    'JOVIAL_PALETTE_LIGHT[path]': '%F{94}',
    'JOVIAL_PALETTE[typing]': '%B%F{33}',
    'JOVIAL_SYMBOL[arrow]': '>>',
  })
})
