import { expect, test } from 'bun:test'
import { generateConfig, groups, toolOrder, type Values } from './options.ts'
import { parseConfig } from './import.ts'
import { presets } from './presets.ts'
import { decodeShare, encodeShare } from './share.ts'

const options = groups.flatMap(group => group.options)
const defaults = Object.fromEntries(options.map(({ key, initial }) => [key, initial]))

test('ordinary anchors leave edits alone and unchanged options take no space', async () => {
  for (const hash of ['', '#install', '#customization', '#customization-extra']) {
    expect(await decodeShare(hash)).toBeUndefined()
  }
  expect(await encodeShare({})).toBe('#customization')
  expect(await encodeShare(defaults)).toBe('#customization')
  const arrow = { 'JOVIAL_SYMBOL[arrow]': '✨' }
  const hash = await encodeShare(arrow)
  expect(hash.length).toBeLessThan(40)
  expect(await encodeShare({ ...defaults, ...arrow })).toBe(hash)
  expect(await decodeShare(hash)).toEqual(arrow)
})

test('v1 links remain readable independently of editor layout or preset changes', async () => {
  const hash = '#customization/1.eJxjzMlMzyhhYGRX4FDgZGB91DaJgV-BUYNBnsXCrJZBmtXAxKAWAIhwBwk'
  expect(await decodeShare(hash)).toEqual({
    JOVIAL_THEME_MODE: 'light',
    JOVIAL_PROMPT_ORDER: 'user path git-info',
    'JOVIAL_SYMBOL[arrow]': '→',
    'JOVIAL_AFFIXES[git-info.prefix]': ' ${JOVIAL_PALETTE[normal]}(',
    'JOVIAL_PALETTE_LIGHT[path]': '%B%F{86}',
    'JOVIAL_PALETTE[time]': '%F{040}',
  })
})

test('each paired palette fits a short URL even with a custom symbol', async () => {
  for (const preset of presets) {
    const values = { ...preset.values, 'JOVIAL_SYMBOL[arrow]': 'λ →' }
    const url = new URL('https://jovial.zthxxx.me/')
    url.hash = await encodeShare(values)
    expect(url.href.length).toBeLessThan(320)
    expect(url.hash).toMatch(/^#customization\/1\.[a-zA-Z0-9_-]+$/)
    expect(await decodeShare(url.hash)).toEqual(values)
  }
})

test('every option round-trips, including empty strings, Unicode and Zsh literals', async () => {
  const values: Values = Object.fromEntries(options.map(option => [option.key,
    option.kind === 'select' ? 'dark' : option.kind === 'list' ? ''
      : option.kind === 'color' ? '%B%F{#a4ef61}' : "用戶's 🍀 ${JOVIAL_PALETTE[conj.]}  "
  ]))
  expect(Object.keys(values)).toHaveLength(102)
  const hash = await encodeShare(values)
  expect(await decodeShare(hash)).toEqual(values)
  expect(await encodeShare(Object.fromEntries(Object.entries(values).reverse()))).toBe(hash)
  expect(await decodeShare(await encodeShare({ 'JOVIAL_SYMBOL[arrow]': '' }))).toEqual({ 'JOVIAL_SYMBOL[arrow]': '' })
})

async function forged(raw: string | Uint8Array<ArrayBuffer>) {
  const data = new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate'))
  return '#customization/1.' + Buffer.from(await new Response(data).arrayBuffer()).toString('base64url')
}

test('malformed, oversized and unsafe shares fail without returning partial settings', async () => {
  const real = await encodeShare({ JOVIAL_THEME_MODE: 'dark' })
  for (const hash of [
    '#customization/', '#customization/2.abc', '#customization/1.', real + '%', real.slice(0, -2),
    real + 'aaa', '#customization/1.' + 'a'.repeat(50000),
    await forged(''), await forged('zunknown'), await forged('\x01dark\0'), await forged('\x01wrong'),
    await forged('\x07' + 'x'.repeat(129)), await forged('\x07' + 'x'.repeat(100000)),
    await forged(new Uint8Array([7, 0xff])), await forged('\x01dark\0\x06$(date)'),
    await forged('\x02user path user'), await forged('\x04unexpected command'),
  ]) {
    await expect(decodeShare(hash)).rejects.toThrow('Invalid or unsupported Jovial share link.')
  }
  await expect(encodeShare({ unknown: 'x' })).rejects.toThrow()
  await expect(encodeShare({ 'JOVIAL_SYMBOL[arrow]': '$(date)' })).rejects.toThrow()
})

test('published v1 preset links retain their original settings', async () => {
  const fixtures = [
    ['eJxjYAQAAAMAAg', '3ef34810d152acea'],
    ['eJxjYAIAAAQAAw', 'da473c6525fc6ffe'],
    ['eJxjYAYAAAUABA', '7c00de5055eac790'],
    ['eJxjYAEAAAYABQ', 'c70a7794c8f20cd6'],
    ['eJxjYAUAAAcABg', '50c92255ec80e7c0'],
    ['eJxjYAMAAAgABw', 'd3b2d24ce567d516'],
  ] as const
  for (const [payload, fingerprint] of fixtures) {
    const values = await decodeShare('#customization/1.' + payload)
    const stable = JSON.stringify(Object.entries(values!).sort())
    expect(new Bun.CryptoHasher('sha256').update(stable).digest('hex').slice(0, 16)).toBe(fingerprint)
  }
})

test('preset links store just a base and edits, including resets to Jovial defaults', async () => {
  for (const preset of presets.slice(1)) {
    expect((await encodeShare(preset.values)).length).toBeLessThan(40)
    const edited: Record<string, string> = { ...preset.values, 'JOVIAL_SYMBOL[arrow]': '✦' }
    delete edited['JOVIAL_PALETTE_DARK[host]']
    const hash = await encodeShare(edited)
    expect(hash.length).toBeLessThan(70)
    expect(await decodeShare(hash)).toEqual(edited)
  }
  await expect(decodeShare(await forged('\0Z'))).rejects.toThrow()
})

test('all eight tools can be reordered, copied and shared without relaxing text limits', async () => {
  const order = toolOrder.initial.split(' ').reverse().join(' ')
  expect(order.length).toBeGreaterThan(128)
  const values = { [toolOrder.key]: order, 'JOVIAL_PALETTE_DARK[dev-env.terraform]': '%F{86}' }
  const decoded = await decodeShare(await encodeShare(values))
  expect(decoded).toEqual(values)
  const parsed = parseConfig(generateConfig(decoded!))
  expect(parsed.skipped).toEqual([])
  expect(parsed.values).toMatchObject(values)
  await expect(encodeShare({ [toolOrder.key]: order.replace('rust', 'evil') })).rejects.toThrow()
  await expect(encodeShare({ 'JOVIAL_SYMBOL[arrow]': 'a'.repeat(129) })).rejects.toThrow()
})
