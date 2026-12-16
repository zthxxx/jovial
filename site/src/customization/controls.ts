import { groups, validateOption, type Option, type Values } from './options.ts'
import { colorField } from './colors.ts'
import { orderFields } from './order.ts'
import './controls.css'

type Change = (value: string) => void

function button(action: string, text: string, onclick: () => void) {
  const control = document.createElement('button')
  control.type = 'button'
  control.title = action
  control.setAttribute('aria-label', action)
  control.textContent = text
  control.onclick = onclick
  return control
}

function field(option: Option, change: Change) {
  const row = document.createElement('div')
  const label = document.createElement('label')
  label.textContent = option.label
  label.title = option.key
  label.id = 'label-' + option.key
  const reset = button('Reset ' + option.label, '↺', () => {
    const replacement = field(option, change)
    row.replaceWith(replacement)
    replacement.querySelector<HTMLElement>('input, select')!.focus({ preventScroll: true })
    change(option.initial)
  })
  reset.hidden = true
  const heading = document.createElement('div')
  heading.className = 'field-heading'
  heading.append(label, reset)
  row.append(heading)

  const edit = (value: string) => {
    reset.hidden = value === option.initial
    change(value)
  }
  row.className = 'option'
  const input = option.kind === 'select' ? document.createElement('select') : document.createElement('input')
  input.id = 'option-' + option.key
  input.name = option.key
  input.setAttribute('aria-label', option.label)
  label.htmlFor = input.id
  if (input instanceof HTMLSelectElement) {
    for (const item of option.choices!) input.add(new Option(item.label, item.value))
  } else {
    input.autocomplete = 'off'
    input.spellcheck = false
    input.maxLength = 128
    if (option.initial === '') input.placeholder = option.kind === 'color' ? 'Inherit' : 'Empty'
  }
  input.value = option.initial
  const error = document.createElement('small')
  error.id = input.id + '-error'
  error.setAttribute('role', 'alert')
  input.setAttribute('aria-describedby', error.id)
  input.oninput = () => {
    const message = validateOption(option, input.value)
    input.setAttribute('aria-invalid', String(!!message))
    error.textContent = message ?? ''
    if (!message) edit(input.value)
    else reset.hidden = false
  }
  const control = document.createElement('div')
  control.append(option.kind === 'color' ? colorField(input as HTMLInputElement) : input, error)
  row.append(control)
  return row
}

export function setupOptions(update: (values: Values) => void) {
  const tabs = document.getElementById('option-groups')!
  const settings = document.getElementById('settings')!
  const reset = document.getElementById('reset-options') as HTMLButtonElement
  const values: Record<string, string> = {}
  function updateOverflow(fields: HTMLElement) {
    fields.toggleAttribute('data-more', fields.scrollTop + fields.clientHeight < fields.scrollHeight - 1)
  }
  const size = new ResizeObserver(entries => {
    for (const { target } of entries) updateOverflow(target as HTMLElement)
  })
  const renderers = groups.map(group => {
    const tab = document.createElement('button')
    tab.type = 'button'
    tab.textContent = group.label
    tab.setAttribute('role', 'tab')
    const panel = document.createElement('div')
    panel.id = 'options-' + group.id
    tab.setAttribute('aria-controls', panel.id)
    tabs.append(tab)
    const hint = document.createElement('p')
    hint.textContent = group.hint
    const fields = document.createElement('div')
    fields.className = 'fields'
    fields.onscroll = () => updateOverflow(fields)
    size.observe(fields)
    panel.append(hint, fields)
    settings.append(panel)
    function change(edits: Map<Option, string>) {
      for (const [option, value] of edits) {
        if (value === option.initial) delete values[option.key]
        else values[option.key] = value
      }
      tab.toggleAttribute('data-changed', group.options.some(entry => entry.key in values))
      update(values)
    }
    return () => {
      const inputs = group.options.filter(option => option.kind !== 'list')
      const lists = group.options.filter(option => option.kind === 'list')
      fields.replaceChildren(
        ...inputs.map(option => field(option, value => change(new Map([[option, value]])))),
        ...orderFields(lists, change),
      )
      fields.scrollTop = 0
      tab.removeAttribute('data-changed')
    }
  })
  const initialize = () => {
    for (const key of Object.keys(values)) delete values[key]
    for (const render of renderers) render()
    update(values)
  }
  reset.onclick = initialize
  initialize()
}
