import { validateOption, type Option, type Values } from './options.ts'
import './symbols.css'

const alternatives: Record<string, readonly string[]> = {
  'corner.top': ['┌─', '┏━', '╔═'],
  'corner.bottom': ['└─', '┗━', '╚═'],
  arrow: ['❯', '→', 'λ'],
  'arrow.git-clean': ['❯', '✓', '(^‿^)'],
  'arrow.git-dirty': ['❯', '!', '(>_<)'],
  'git.clean': ['✓✓', '●', '◇'],
  'git.dirty': ['✗', '▲', '±'],
}

function symbolRow(option: Option, initial: string, change: (value: string) => void) {
  const row = document.createElement('div')
  row.className = 'symbol-row'
  row.dataset.search = option.label + ' ' + option.key
  const label = document.createElement('label')
  label.textContent = option.label
  const choices = document.createElement('div')
  choices.className = 'symbol-presets'
  choices.setAttribute('role', 'group')
  choices.setAttribute('aria-label', option.label + ' presets')

  const input = document.createElement('input')
  input.name = option.key
  input.id = 'option-' + option.key
  label.htmlFor = input.id
  input.autocomplete = 'off'
  input.spellcheck = false
  input.maxLength = 128
  input.title = 'Enter a custom symbol or clear to hide'
  input.placeholder = 'None'
  const editor = document.createElement('div')
  editor.className = 'symbol-editor'
  editor.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m2 14 1-4 8-8 3 3-8 8-4 1Zm7-10 3 3"/></svg>'
  editor.append(input)
  const error = document.createElement('small')
  error.id = input.id + '-error'
  error.setAttribute('role', 'alert')
  input.setAttribute('aria-describedby', error.id)
  const reset = document.createElement('button')
  reset.className = 'symbol-reset'
  reset.type = 'button'
  reset.title = 'Reset ' + option.label
  reset.setAttribute('aria-label', reset.title)
  reset.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 3v4h4M2.2 7A6 6 0 1 1 3 11"/></svg>'

  const key = option.key.slice('JOVIAL_SYMBOL['.length, -1)
  const buttons = [option.initial, ...(alternatives[key] ?? [])].map((value, i) => {
    const button = document.createElement('button')
    button.type = 'button'
    button.textContent = value
    button.title = i === 0 ? 'Default · ' + value : value
    button.setAttribute('aria-label', option.label + ' · ' + button.title)
    button.onclick = () => set(value)
    choices.append(button)
    return button
  })

  function set(value: string, notify = true) {
    const message = validateOption(option, value)
    error.textContent = message ?? ''
    input.setAttribute('aria-invalid', String(!!message))
    input.value = value
    const selected = buttons.find(button => button.textContent === value)
    for (const button of buttons) button.setAttribute('aria-pressed', String(button === selected))
    input.classList.toggle('custom-symbol', !selected)
    reset.disabled = value === option.initial
    if (notify && !message) change(value)
  }
  input.oninput = () => set(input.value)
  input.onfocus = () => input.select()
  reset.onclick = () => set(option.initial)
  set(initial, false)
  row.append(label, choices, editor, reset, error)
  return row
}

export function symbolsPanel(options: readonly Option[], change: (option: Option, value: string) => void, initial: Values = {}): HTMLElement {
  const panel = document.createElement('div')
  panel.className = 'symbols-panel'
  for (const name of ['Prompt', 'Git repository']) {
    const section = document.createElement('details')
    section.className = 'panel-folder'
    section.open = true
    const heading = document.createElement('summary')
    heading.textContent = name
    section.append(heading)
    for (const option of options) {
      const git = option.key.includes('git')
      if (git !== (name === 'Git repository')) continue
      section.append(symbolRow(option, initial[option.key] ?? option.initial, value => change(option, value)))
    }
    panel.append(section)
  }
  return panel
}
