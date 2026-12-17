import { expect, test } from 'bun:test'
import { agentRequest, configEnd, configStart } from './export.ts'
import { generateConfig } from './options.ts'
import { parseConfig } from './import.ts'

test('style exports show their placement and a direct link to the online editor', () => {
  const code = generateConfig({ 'JOVIAL_SYMBOL[arrow]': '❯' })
  const lines = code.split('\n')
  expect(lines[0]).toBe(configStart)
  expect(lines[1]).toContain('~/.zshrc immediately after loading Jovial')
  expect(lines[2]).toContain('https://jovial.zthxxx.me/#customization')
  expect(lines.at(-1)).toBe(configEnd)
  expect(generateConfig({})).toEndWith(configEnd)
})

test('both copy actions export one adaptive block regardless of the preview background', () => {
  const settings = { 'JOVIAL_SYMBOL[arrow]': '→', 'JOVIAL_PALETTE_LIGHT[path]': '%F{28}', 'JOVIAL_PALETTE_DARK[path]': '%F{86}' }
  const code = generateConfig(settings)
  for (const mode of ['auto', 'light', 'dark']) {
    const preview = generateConfig({ ...settings, JOVIAL_THEME_MODE: mode })
    expect(preview).toBe(code)
    expect(preview.split(configStart)).toHaveLength(2)
    expect(agentRequest(preview)).not.toContain('JOVIAL_THEME_MODE')
    expect(parseConfig(preview).values).toMatchObject(settings)
  }
})

test('the agent request wraps the exact displayed configuration in one Zsh fence', () => {
  const settings = { 'JOVIAL_AFFIXES[user.suffix]': " user’s 'shell' " }
  const code = generateConfig(settings)
  const text = agentRequest(code)
  expect(text).toStartWith('Please read https://github.com/zthxxx/jovial/blob/master/README.md')
  expect(text).toContain('verify the prompt')
  expect(text).toEndWith('\n\n```zsh\n' + code + '\n```')
  expect(parseConfig(text).values).toMatchObject(settings)
})
