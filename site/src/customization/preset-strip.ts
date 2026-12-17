import { groups, type Values } from './options.ts'
import { presets, type Preset } from './presets.ts'
import { ansiColors, foregroundColor } from './ansi.ts'
import { getColorScheme, type ColorScheme } from '../theme.ts'
import { sameValues } from './history.ts'

const defaults = Object.fromEntries(groups.flatMap(group => group.options.map(o => [o.key, o.initial])))

export function matchingPreset(values: Values) {
  // The preview mode is preserved when comparing or applying styles.
  const style = { ...values }
  delete style.JOVIAL_THEME_MODE
  return presets.find(preset => sameValues(preset.values, style))
}

function sample(preset: Preset, scheme: ColorScheme) {
  const settings = { ...defaults, ...preset.values }
  const palette = ansiColors(scheme)
  const color = (key: string) => foregroundColor(settings['JOVIAL_PALETTE_' + scheme.toUpperCase() + '[' + key + ']']!, palette).color!
  const symbol = (key: string) => settings['JOVIAL_SYMBOL[' + key + ']']!
  const sample = document.createElement('span')
  sample.className = 'style-sample'
  sample.setAttribute('aria-hidden', 'true')
  const token = (key: string, text: string) => {
    const item = document.createElement('span')
    item.style.color = color(key)
    item.textContent = text
    sample.append(item)
  }
  const affix = (key: string) => settings['JOVIAL_AFFIXES[' + key + ']']!.replace(/\$\{[^}]+\}/g, '')
  const parts: Record<string, string> = { path: '~/app', user: 'me', host: 'dev' }
  token('normal', symbol('corner.top'))
  for (const key of settings.JOVIAL_PROMPT_ORDER!.split(' ')) {
    if (!parts[key]) continue
    token('conj.', affix(key + '.prefix'))
    token(key, parts[key]!)
    token('conj.', affix(key + '.suffix'))
  }
  token('normal', '\n' + symbol('corner.bottom'))
  token('typing', symbol('arrow'))
  token('success', ' ls')
  const colors = document.createElement('span')
  colors.className = 'style-swatches'
  for (const key of ['path', 'typing', 'git', 'dev-env.node']) {
    const dot = document.createElement('i')
    dot.style.background = color(key)
    colors.append(dot)
  }
  return { sample, colors }
}

export function setupPresets(choose: (preset: Preset) => void) {
  const strip = document.getElementById('preset-strip')!
  const cards = presets.map(preset => {
    const button = document.createElement('button')
    button.type = 'button'
    button.title = preset.description
    button.setAttribute('aria-label', preset.name)
    button.dataset.preset = preset.id
    const label = document.createElement('span')
    label.className = 'style-name'
    label.textContent = preset.name
    button.onclick = () => choose(preset)
    strip.append(button)
    return { button, label, preset }
  })
  let lastScheme: ColorScheme | undefined
  return (selected: Preset | undefined, scheme = getColorScheme()) => {
    strip.dataset.theme = scheme
    for (const { button, label, preset } of cards) {
      if (preset === selected && button.getAttribute('aria-pressed') !== 'true') {
        strip.scrollLeft = button.offsetLeft - strip.offsetLeft - (strip.clientWidth - button.offsetWidth) / 2
      }
      button.setAttribute('aria-pressed', String(preset === selected))
      if (lastScheme === scheme) continue
      const { sample: preview, colors } = sample(preset, scheme)
      button.replaceChildren(label, colors, preview)
    }
    lastScheme = scheme
  }
}
