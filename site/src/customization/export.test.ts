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

test('a fixed mode and style overrides can be copied to opposite sides of the loader', () => {
  const [mode, style] = generateConfig({ JOVIAL_THEME_MODE: 'light', 'JOVIAL_SYMBOL[arrow]': '→' }).split('\n\n')
  expect(mode).toContain('before loading Jovial')
  expect(style).toContain('after loading Jovial')
  expect(parseConfig(mode!).values).toEqual({ JOVIAL_THEME_MODE: 'light' })
  expect(parseConfig(style!).values).toEqual({ 'JOVIAL_SYMBOL[arrow]': '→' })
})

test('the agent request wraps the exact displayed configuration in one Zsh fence', () => {
  const settings = { 'JOVIAL_AFFIXES[user.suffix]': " user’s 'shell' " }
  const code = generateConfig(settings)
  const text = agentRequest(code)
  expect(text).toStartWith('Please read https://github.com/zthxxx/jovial/blob/master/README.md')
  expect(text).toContain('verify the prompt')
  expect(text).toEndWith('\n\n```zsh\n' + code + '\n```')
  expect(parseConfig(text).values).toEqual(settings)
})
