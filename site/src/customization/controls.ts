import { groups, toolOrder, type Option, type Values } from './options.ts'
import { colorsPanel } from './colors.ts'
import { formatPanel } from './format.ts'
import { orderFields } from './order.ts'
import { symbolsPanel } from './symbols.ts'
import { getColorScheme } from '../theme.ts'
import { setupImport } from './import-dialog.ts'
import { setupFilter } from './filter.ts'
import { EditHistory } from './history.ts'
import { setupPresets, matchingPreset } from './preset-strip.ts'
import { setupLinks } from './links.ts'
import type { Preset } from './presets.ts'
import './controls.css'
import './preset-strip.css'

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
  runtimes!.classList.add('tool-order')
  section('Development tools', 'Show the first matching version. List the active Python environment and Terraform workspace in this order.', runtimes!)
  return panel
}

export function setupOptions(update: (values: Values) => void) {
  const editor = document.getElementById('customization')!
  const reset = editor.querySelector<HTMLButtonElement>('#reset-options')!
  const count = editor.querySelector<HTMLElement>('#edit-count')!
  const modes = editor.querySelectorAll<HTMLButtonElement>('.mode-picker button')
  const tabs = [...editor.querySelectorAll<HTMLButtonElement>('#option-groups button')]
  const panels = tabs.map(tab => document.getElementById(tab.getAttribute('aria-controls')!)!)
  const clearFilter = setupFilter(tabs, panels)
  const history = new EditHistory()
  const undo = editor.querySelector<HTMLButtonElement>('#undo')!
  const redo = editor.querySelector<HTMLButtonElement>('#redo')!
  const styles = setupPresets(selectPreset)
  let palette: ReturnType<typeof colorsPanel>
  let format: ReturnType<typeof formatPanel>

  function syncPalette() {
    const choice = history.current[mode.key]
    const scheme = choice === 'light' || choice === 'dark' ? choice : getColorScheme()
    palette.setMode(scheme)
    const preset = matchingPreset(history.current)
    styles(preset, scheme)
    return preset
  }

  function publish() {
    const values = history.current
    const n = Object.keys(values).length
    const preset = syncPalette()
    count.textContent = preset ? '' : 'Custom'
    reset.disabled = n === 0
    undo.disabled = !history.canUndo
    redo.disabled = !history.canRedo
    for (const button of modes) button.setAttribute('aria-pressed', String(button.dataset.mode === (values[mode.key] ?? mode.initial)))
    for (const tab of tabs) {
      const id = tab.getAttribute('aria-controls')!.slice('options-'.length)
      const sections = id === 'colors' ? colors : [group(id)]
      const changed = !preset && sections.some(section => section.options.some(option => option !== mode && option.key in values))
      tab.toggleAttribute('data-changed', changed)
    }
    format.setToolOrder(values[toolOrder.key] ?? toolOrder.initial)
    update(values)
  }

  function change(edits: Map<Option, string>) {
    const next = { ...history.current }
    for (const [option, value] of edits) {
      if (value === option.initial) delete next[option.key]
      else next[option.key] = value
    }
    const focus = document.activeElement
    const group = document.querySelector('.ansi-picker[open]') ??
      (focus instanceof HTMLInputElement && focus.type === 'text' ? focus : undefined)
    if (history.record(next, group)) publish()
  }

  const edit = (option: Option, value: string) => change(new Map([[option, value]]))

  function render(restore = false) {
    const initial = history.current
    const focus = document.activeElement
    const field = focus instanceof HTMLInputElement && focus.name
    const scroll = panels.map(panel => panel.scrollTop)
    const folders = Array.from(editor.querySelectorAll('details'), folder => folder.open)
    const advanced = editor.querySelector<HTMLInputElement>('.format-toggle input')?.checked
    const rawColors = editor.querySelector('.palette-editor.codes')
    palette = colorsPanel(colors, edit, initial)
    document.getElementById('options-prompt')!.replaceChildren(layoutPanel(initial, change))
    document.getElementById('options-symbols')!.replaceChildren(symbolsPanel(group('symbols').options, edit, initial))
    format = formatPanel(group('affixes').options, edit, initial)
    document.getElementById('options-affixes')!.replaceChildren(format.panel)
    document.getElementById('options-colors')!.replaceChildren(palette.panel)
    if (restore) {
      if (advanced) editor.querySelector<HTMLInputElement>('.format-toggle input')!.click()
      if (rawColors) editor.querySelector<HTMLButtonElement>('.palette-source')!.click()
      editor.querySelectorAll('details').forEach((folder, i) => { folder.open = folders[i] ?? true })
    } else clearFilter()
    panels.forEach((panel, i) => { panel.scrollTop = restore ? scroll[i]! : 0 })
    publish()
    if (restore && field) editor.querySelector<HTMLInputElement>('[name="' + CSS.escape(field) + '"]')?.focus({ preventScroll: true })
    if ((document.activeElement === document.body && focus !== document.body) || document.activeElement?.matches(':disabled')) {
      editor.focus({ preventScroll: true })
    }
  }

  function replace(values: Values) {
    const entries = groups.flatMap(section => section.options)
      .filter(option => values[option.key] !== undefined && values[option.key] !== option.initial)
    const next = Object.fromEntries(entries.map(option => [option.key, values[option.key]!]))
    history.record(next)
    render()
  }

  function confirmSwitch(name: string, apply: () => void) {
    if (matchingPreset(history.current) && !editor.querySelector('[aria-invalid=true]')) {
      apply()
      return
    }
    const dialog = document.querySelector<HTMLDialogElement>('#replace-settings')!
    if (dialog.open) return
    dialog.querySelector('p')!.textContent = 'Switching to ' + name + ' will replace your custom settings. You can undo this change.'
    dialog.returnValue = ''
    dialog.onclose = () => { if (dialog.returnValue === 'replace') apply() }
    dialog.showModal()
  }

  function revealPreview() {
    document.getElementById('custom-terminal-tab')!.click()
    const terminal = document.getElementById('custom-terminal')!
    const missing = terminal.getBoundingClientRect().top + 54 - innerHeight
    if (missing > 0) window.scrollBy({ top: missing, behavior: 'smooth' })
  }

  function selectPreset(preset: Preset) {
    confirmSwitch(preset.name, () => {
      const choice = history.current[mode.key]
      replace(choice ? { ...preset.values, [mode.key]: choice } : preset.values)
      revealPreview()
    })
  }

  const step = (direction: -1 | 1) => { if (history.step(direction)) render(true) }
  undo.onclick = () => step(-1)
  redo.onclick = () => step(1)
  undo.title = 'Undo (Ctrl/⌘ Z)'
  redo.title = 'Redo (Ctrl/⌘ Shift Z)'
  editor.addEventListener('keydown', event => {
    if (event.isComposing || event.altKey || !(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 'z') return
    if ((event.target as Element).closest('.xterm, .filter-settings')) return
    event.preventDefault()
    step(event.shiftKey ? 1 : -1)
  })
  editor.addEventListener('focusout', () => history.stopGrouping())
  for (const button of modes) button.onclick = () => edit(mode, button.dataset.mode!)
  new MutationObserver(syncPalette).observe(document.documentElement, { attributeFilter: ['data-theme'] })
  reset.onclick = () => replace({})
  setupImport(replace)
  render()
  setupLinks(() => history.current, (values, first) => {
    function applyShared() {
      if (first) {
        history.load(values)
        render()
      } else replace(values)
      requestAnimationFrame(revealPreview)
    }
    if (first) applyShared()
    else confirmSwitch('the shared prompt', applyShared)
  })
}
