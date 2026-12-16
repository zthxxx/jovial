import './colors.css'
import { getColorScheme, terminalTheme } from '../theme.ts'
import { type Option, type OptionGroup, type Values, validateOption } from './options.ts'

const foreground = /%F\{([^}]*)\}/
const ansi = [
  'black', 'red', 'green', 'yellow', 'blue', 'magenta', 'cyan', 'white',
  'brightBlack', 'brightRed', 'brightGreen', 'brightYellow', 'brightBlue', 'brightMagenta', 'brightCyan', 'brightWhite',
] as const

// @xterm/xterm@6.0.0 src/browser/Types.ts#DEFAULT_ANSI_COLORS, with the
// first 16 entries supplied by the playground's active terminal theme.
// https://github.com/xtermjs/xterm.js/blob/6.0.0/src/browser/Types.ts#L181-L222
function swatchColor(value: string) {
  const code = foreground.exec(value)?.[1]
  if (!code) return
  if (/^#[\da-f]{6}$/i.test(code)) return code
  if (/^#[\da-f]{3}$/i.test(code)) return code.replace(/[\da-f]/gi, '$&$&')

  const index = /^\d+$/.test(code) ? Number(code) : ansi.findIndex(name => name === code)
  if (index < 0 || index > 255) return
  if (index < 16) return terminalTheme()[ansi[index]!]
  const hex = (n: number) => n.toString(16).padStart(2, '0')
  if (index >= 232) return '#' + hex(8 + 10 * (index - 232)).repeat(3)
  const cube = [0, 95, 135, 175, 215, 255]
  return '#' + [36, 6, 1].map(step => hex(cube[Math.floor((index - 16) / step) % 6]!)).join('')
}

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
  let advanced = false
  const panel = document.createElement('div')
  panel.className = 'palette-editor'
  panel.innerHTML = `
    <div class="palette-tools">
      <span>Link a color to use it in both themes.</span>
      <button type="button" class="palette-source">Zsh codes</button>
    </div>
    <div class="palette-sections"></div>`
  const source = panel.querySelector<HTMLButtonElement>('.palette-source')!

  function colorRow(key: string) {
    const local = palettes[mode].get(key)!
    const shared = palettes.shared.get(key)!
    const row = document.createElement('div')
    row.className = 'palette-row'
    row.dataset.search = [local.label, local.key, shared.key].join(' ')
    row.innerHTML = `
      <span></span>
      <div class="palette-value">
        <input type="color">
        <input type="text" autocomplete="off" spellcheck="false" maxlength="128">
      </div>
      <button type="button" class="bold">B</button>
      <button type="button" class="link">
        <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M10 13a5 5 0 0 0 7 0l4-4a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7 0l-4 4a5 5 0 0 0 7 7l2-2"/></svg>
      </button>
      <button type="button" class="reset">↺</button>
      <small role="alert"></small>`
    row.querySelector('span')!.textContent = local.label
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
    label(picker, 'Choose ' + local.label + ' color')
    label(bold, 'Bold ' + local.label)
    const active = () => read(shared) ? shared : local

    function sync() {
      const option = active()
      const raw = read(option)
      const color = swatchColor(raw)
      const linked = option === shared
      error.textContent = ''
      text.removeAttribute('aria-invalid')
      text.name = option.key
      label(text, local.label + (advanced ? ' Zsh code' : ' color'))
      text.placeholder = advanced ? 'Empty' : 'Default'
      text.value = advanced ? raw : color?.toUpperCase() ?? ''
      picker.value = color ?? '#808080'
      picker.classList.toggle('unset', !color)
      bold.setAttribute('aria-pressed', String(raw.includes('%B')))
      link.setAttribute('aria-pressed', String(linked))
      label(link, linked ? 'Restore separate colors for ' + local.label : 'Use ' + local.label + ' for both themes')
      reset.disabled = raw === option.initial
      label(reset, 'Reset ' + local.label)
    }

    function set(option: Option, value: string) {
      values.set(option, value)
      sync()
      change(option, value)
    }
    function tint(color: string) {
      const raw = read(active())
      const token = '%F{' + color + '}'
      return foreground.test(raw) ? raw.replace(foreground, token) : raw + token
    }
    picker.oninput = () => set(active(), tint(picker.value))
    text.oninput = () => {
      const value = text.value
      const problem = advanced ? validateOption(active(), value)
        : /^#?[0-9a-f]{6}$/i.test(value) ? undefined : 'Enter six hex digits, e.g. #00AABB.'
      if (problem) {
        error.textContent = problem
        text.setAttribute('aria-invalid', 'true')
        reset.disabled = false
        return
      }
      const caret = text.selectionStart
      set(active(), advanced ? value : tint('#' + value.replace(/^#/, '')))
      text.setSelectionRange(caret, caret)
    }
    bold.onclick = () => {
      const raw = read(active())
      set(active(), raw.includes('%B') ? raw.replaceAll('%B', '') : '%B' + raw)
    }
    link.onclick = () => set(shared, read(shared) ? '' : read(local) || '%f')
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
    panel.querySelector('.palette-tools span')!.textContent = (mode === 'light' ? 'Light' : 'Dark') + ' palette · Link a color to use it in both themes.'
    for (const refresh of folders) refresh()
  }
  source.onclick = () => { advanced = !advanced; render() }
  render()
  return {
    panel,
    setMode(next: typeof mode) {
      if (next === mode) return
      mode = next
      render()
    },
  }
}
