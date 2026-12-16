import './colors.css'
import { getColorScheme } from '../theme.ts'
import { type Option, type OptionGroup, type Values, validateOption } from './options.ts'
import { ansiColors, foregroundColor, setForeground } from './ansi.ts'
import { openAnsiPicker } from './ansi-picker.ts'

const sections = [
  ['Prompt', ['path', 'host', 'user', 'root', 'typing']],
  ['Git and status', ['git', 'success', 'error', 'exit.mark', 'exit.code']],
  ['Environments', ['venv', 'dev-env.node', 'dev-env.golang', 'dev-env.python', 'dev-env.php']],
  ['Time and text', ['time', 'elapsed', 'normal', 'conj.']],
] as const

export function colorsPanel(groups: readonly OptionGroup[], change: (option: Option, value: string) => void, initial: Values = {}) {
  const palette = (id: string) => new Map(groups.find(group => group.id === id)!.options.map(option =>
    [option.key.split('[')[1]!.slice(0, -1), option]))
  const palettes = { dark: palette('dark'), light: palette('light'), shared: palette('shared') }
  const values = new Map(groups.flatMap(group => group.options).map(o => [o, initial[o.key] ?? o.initial]))
  const read = (option: Option) => values.get(option) ?? option.initial
  let mode = getColorScheme()
  let colors = ansiColors(mode)
  let advanced = false
  const panel = document.createElement('div')
  panel.className = 'palette-editor'
  panel.innerHTML = `
    <div class="palette-tools">
      <span role="status"></span>
      <button type="button" class="palette-source">Zsh codes</button>
    </div>
    <div class="palette-sections"></div>`
  const hint = panel.querySelector<HTMLElement>('.palette-tools span')!
  const source = panel.querySelector<HTMLButtonElement>('.palette-source')!

  function describePalette() {
    hint.textContent = (mode === 'light' ? 'Light' : 'Dark') + ' palette · Click a swatch for 256 colors. Link to share a color across light and dark terminals.'
  }

  function colorRow(key: string) {
    const local = palettes[mode].get(key)!
    const shared = palettes.shared.get(key)!
    const row = document.createElement('div')
    row.className = 'palette-row'
    row.dataset.search = [local.label, local.key, shared.key].join(' ')
    row.innerHTML = `
      <span></span>
      <div class="palette-value">
        <button type="button" class="swatch" aria-haspopup="dialog"></button>
        <input type="color" hidden>
        <input type="text" autocomplete="off" spellcheck="false" maxlength="128">
      </div>
      <button type="button" class="bold">B</button>
      <button type="button" class="link">
        <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M10 13a5 5 0 0 0 7 0l4-4a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7 0l-4 4a5 5 0 0 0 7 7l2-2"/></svg>
      </button>
      <button type="button" class="reset">↺</button>
      <small role="alert"></small>`
    row.querySelector('span')!.textContent = local.label
    const swatch = row.querySelector<HTMLButtonElement>('.swatch')!
    const picker = row.querySelector<HTMLInputElement>('[type=color]')!
    const text = row.querySelector<HTMLInputElement>('[type=text]')!
    const bold = row.querySelector<HTMLButtonElement>('.bold')!
    const link = row.querySelector<HTMLButtonElement>('.link')!
    const reset = row.querySelector<HTMLButtonElement>('.reset')!
    const error = row.querySelector('small')!
    const label = (el: HTMLElement, action: string) => {
      el.title = action
      el.setAttribute('aria-label', action)
    }
    label(picker, 'Custom ' + local.label + ' color')
    label(bold, 'Bold ' + local.label)
    const active = () => read(shared) ? shared : local

    function sync() {
      const option = active()
      const raw = read(option)
      const { color, value } = foregroundColor(raw, colors)
      const linked = option === shared
      error.textContent = ''
      text.removeAttribute('aria-invalid')
      text.name = option.key
      label(text, local.label + (advanced ? ' Zsh code' : ' color'))
      text.placeholder = advanced ? 'Empty' : 'Default'
      text.value = advanced ? raw : value
      swatch.style.backgroundColor = color ?? ''
      swatch.classList.toggle('unset', !color)
      label(swatch, 'Choose ' + local.label + ' from 256 terminal colors')
      if (!advanced) text.title = 'Enter a color number (0–255) or #RRGGBB'
      picker.value = color ?? '#808080'
      bold.setAttribute('aria-pressed', String(raw.includes('%B')))
      link.setAttribute('aria-pressed', String(linked))
      link.setAttribute('aria-label', local.label + (linked
        ? ' · Restore separate colors for light and dark terminals'
        : ' · Use the same color in light and dark terminals'))
      reset.disabled = raw === option.initial
      label(reset, 'Reset ' + local.label)
    }

    function set(option: Option, value: string) {
      values.set(option, value)
      describePalette()
      sync()
      change(option, value)
    }
    const tint = (value: string) => setForeground(read(active()), value, active().initial)
    swatch.onclick = () => {
      const { index } = foregroundColor(read(active()), colors)
      openAnsiPicker(swatch, index, colors,
        next => set(active(), tint(String(next))),
        () => picker.click())
    }
    picker.oninput = () => set(active(), tint(picker.value))
    text.onkeydown = event => {
      if (event.key === 'ArrowDown' && !advanced) {
        event.preventDefault()
        swatch.click()
      }
    }
    text.oninput = () => {
      const value = text.value
      const indexed = /^\d{1,3}$/.test(value) && Number(value) <= 255
      const problem = advanced ? validateOption(active(), value)
        : indexed || /^#?[0-9a-f]{6}$/i.test(value) ? undefined : 'Enter 0–255 or #RRGGBB.'
      if (problem) {
        error.textContent = problem
        text.setAttribute('aria-invalid', 'true')
        reset.disabled = false
        return
      }
      const caret = text.selectionStart
      const code = indexed ? value : '#' + value.replace(/^#/, '')
      set(active(), advanced ? value : tint(code))
      text.setSelectionRange(caret, caret)
    }
    bold.onclick = () => {
      const raw = read(active())
      set(active(), raw.includes('%B') ? raw.replaceAll('%B', '') : '%B' + raw)
    }
    link.onpointerenter = link.onfocus = () => {
      const top = link.closest('[role=tabpanel]')!.getBoundingClientRect().top
      link.toggleAttribute('data-below', link.getBoundingClientRect().top - top < 70)
    }
    link.onclick = () => {
      set(shared, read(shared) ? '' : read(local) || '%f')
      hint.textContent = read(shared)
        ? local.label + ' now uses the same color in light and dark terminals.'
        : local.label + ' now uses separate colors for light and dark terminals.'
    }
    reset.onclick = () => set(active(), active().initial)
    sync()
    return row
  }

  const folders = sections.map(([name, keys]) => {
    const section = document.createElement('details')
    section.className = 'panel-folder'
    section.open = true
    const title = document.createElement('summary')
    title.textContent = name
    panel.querySelector('.palette-sections')!.append(section)
    return () => section.replaceChildren(title, ...keys.map(colorRow))
  })
  function render() {
    panel.classList.toggle('codes', advanced)
    source.setAttribute('aria-pressed', String(advanced))
    describePalette()
    for (const refresh of folders) refresh()
  }
  source.onclick = () => { advanced = !advanced; render() }
  render()
  return {
    panel,
    setMode(next: typeof mode) {
      if (next === mode) return
      mode = next
      colors = ansiColors(mode)
      render()
    },
  }
}
