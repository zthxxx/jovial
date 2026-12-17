import { $ } from 'bun'
import { expect, test } from 'bun:test'
import { fileURLToPath } from 'node:url'
import { parseConfig } from './import.ts'
import { generateConfig } from './options.ts'
import { normalizeOrders } from './order.ts'
import { presets } from './presets.ts'

test('each preset reopens with the same complete light and dark palettes', () => {
  expect(presets[0]!.values).toEqual({})
  expect(new Set(presets.map(preset => preset.id)).size).toBe(presets.length)
  for (const { values } of presets) {
    expect(values.JOVIAL_THEME_MODE).toBeUndefined()
    const imported = parseConfig(generateConfig(values))
    expect(imported.skipped).toEqual([])
    expect(generateConfig(normalizeOrders(imported.values))).toBe(generateConfig(values))
    expect(imported.values).toMatchObject(values)
  }
})

const theme = fileURLToPath(new URL('../../../jovial.zsh-theme', import.meta.url))

test('Cyberpunk confines the yellow background to the username in both palettes', async () => {
  const cyberpunk = presets[3]!
  expect(cyberpunk.name).toBe('Cyberpunk')
  const after = generateConfig(cyberpunk.values)
  for (const mode of ['dark', 'light']) {
    const script = `
      JOVIAL_THEME_MODE=${mode}
      source "$1" || exit 1
      ${after}
      JOVIAL_AFFIXES[username]=runner
      @jov.apply-theme-mode
      @jov.init-affix
      @jov.set-user-name
      print -r -- "\${jovial_parts[user]}"
    `
    const result = await $`zsh -f -c ${script} zsh ${theme}`.quiet()
    expect(result.text()).toStartWith('%B%K{226}%F{232} ')
    expect(result.text()).toEndWith('runner %k \n')
  }
})

test('Iris keeps one chevron in every directory and uses the standard Git marks', async () => {
  const iris = presets.find(item => item.id === 'iris')!
  const after = generateConfig(iris.values)
  const script = `
    source "$1" || exit 1
    ${after}
    print -r -- "\${JOVIAL_SYMBOL[corner.top]}\${JOVIAL_SYMBOL[corner.bottom]}"
    print -r -- "\${JOVIAL_SYMBOL[git.clean]} \${JOVIAL_SYMBOL[git.dirty]}"
    for state in plain clean dirty; do
      jovial_rev_git_dir=.git
      [[ $state == plain ]] && jovial_rev_git_dir=''
      jovial_is_git_dirty=false
      [[ $state == dirty ]] && jovial_is_git_dirty=true
      @jov.set-typing-pointer
      print -r -- "\${jovial_parts[typing]}"
    done
  `
  const result = await $`zsh -f -c ${script} zsh ${theme}`.quiet()
  expect(result.text()).toBe('\n✔ ✘✘✘\n❯\n❯\n❯\n')
})

test('Zsh renders the preset palettes and keeps the two-line prompt on narrow terminals', async () => {
  const pointers = new Set<string>()
  for (const { values } of presets.slice(1)) {
    const after = generateConfig(values)
    expect(after).not.toContain('JOVIAL_THEME_MODE')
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
    pointers.add((values['JOVIAL_SYMBOL[corner.bottom]'] ?? '╰─') + values['JOVIAL_SYMBOL[arrow]'])
  }
  expect(pointers.size).toBe(presets.length - 1)
})
