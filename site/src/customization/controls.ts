import { groups, type Option, type Values } from './options.ts'
import { colorsPanel } from './colors.ts'
import { formatPanel } from './format.ts'
import { orderFields } from './order.ts'
import { symbolsPanel } from './symbols.ts'
import { getColorScheme } from '../theme.ts'
import { setupImport } from './import-dialog.ts'
import { setupFilter } from './filter.ts'
import './controls.css'

const group = (id: string) => groups.find(entry => entry.id === id)!
const prompt = group('prompt')
const layout = prompt.options.filter(option => option.kind === 'list')
const mode = prompt.options.find(option => option.key === 'JOVIAL_THEME_MODE')!
const colors = ['dark', 'light', 'shared'].map(group)

function layoutPanel(initial: Values, change: (edits: Map<Option, string>) => void) {
  const [order, priority, runtimes] = orderFields(layout, change, initial)
  const panel = document.createElement('div')
  panel.className = 'layout-panel'
  function section(title: string, hint: string, ...rows: HTMLElement[]) {
    const block = document.createElement('details')
    block.className = 'panel-folder'
    block.open = true
    const heading = document.createElement('summary')
    heading.textContent = title
    const help = document.createElement('p')
    help.textContent = hint
    block.append(heading, help, ...rows)
    panel.append(block)
  }
  section('Prompt sections', 'Drag to reorder. Use the eye to hide a part. In narrow panes, priority runs from left to right.', order!, priority!)
  section('Languages', 'Jovial shows the first runtime it detects in the current project.', runtimes!)
  return panel
}

export function setupOptions(update: (values: Values) => void) {
  const reset = document.querySelector<HTMLButtonElement>('#reset-options')!
  const count = document.getElementById('edit-count')!
  const modes = document.querySelectorAll<HTMLButtonElement>('.mode-picker button')
  const values: Record<string, string> = {}
  const tabs = [...document.querySelectorAll<HTMLButtonElement>('#option-groups button')]
  const panels = tabs.map(tab => document.getElementById(tab.getAttribute('aria-controls')!)!)
  const clearFilter = setupFilter(tabs, panels)
  const paletteMode = () => values[mode.key] === 'dark' ? 'dark' : values[mode.key] === 'light' ? 'light' : getColorScheme()
  let palette: ReturnType<typeof colorsPanel>

  function change(edits: Map<Option, string>) {
    for (const [option, value] of edits) {
      if (value === option.initial) delete values[option.key]
      else values[option.key] = value
    }
    const n = Object.keys(values).length
    count.textContent = n ? n + (n === 1 ? ' change' : ' changes') : ''
    reset.disabled = n === 0
    for (const button of modes) button.setAttribute('aria-pressed', String(button.dataset.mode === (values[mode.key] ?? mode.initial)))
    for (const tab of tabs) {
      const id = tab.getAttribute('aria-controls')!.slice('options-'.length)
      const sections = id === 'colors' ? colors : [group(id)]
      const changed = sections.some(section => section.options.some(option => option !== mode && option.key in values))
      tab.toggleAttribute('data-changed', changed)
    }
    palette.setMode(paletteMode())
    update(values)
  }

  const edit = (option: Option, value: string) => change(new Map([[option, value]]))
  function initialize(initial: Values = {}) {
    for (const key of Object.keys(values)) delete values[key]
    for (const section of groups) {
      for (const option of section.options) {
        const value = initial[option.key]
        if (value !== undefined && value !== option.initial) values[option.key] = value
      }
    }
    palette = colorsPanel(colors, edit, initial)
    document.getElementById('options-prompt')!.replaceChildren(layoutPanel(initial, change))
    document.getElementById('options-symbols')!.replaceChildren(symbolsPanel(group('symbols').options, edit, initial))
    document.getElementById('options-affixes')!.replaceChildren(formatPanel(group('affixes').options, edit, initial))
    document.getElementById('options-colors')!.replaceChildren(palette.panel)
    for (const panel of panels) panel.scrollTop = 0
    clearFilter()
    change(new Map())
  }
  for (const button of modes) button.onclick = () => edit(mode, button.dataset.mode!)
  new MutationObserver(() => palette.setMode(paletteMode())).observe(document.documentElement, { attributeFilter: ['data-theme'] })
  reset.onclick = () => initialize()
  setupImport(initialize)
  initialize()
}
