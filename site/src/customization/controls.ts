import { groups, validateOption, type Option, type Values } from './options.ts'
import { colorField } from './colors.ts'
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

function orderedList(option: Option, change: Change) {
  const list = document.createElement('div')
  list.className = 'order-items'
  const update = () => {
    const checked = list.querySelectorAll<HTMLInputElement>('input:checked')
    change(Array.from(checked, input => input.value).join(' '))
  }
  for (const value of option.initial.split(' ')) {
    const item = option.choices!.find(entry => entry.value === value)!
    const row = document.createElement('div')
    const label = document.createElement('label')
    const box = document.createElement('input')
    box.type = 'checkbox'
    box.value = item.value
    box.checked = true
    box.onchange = update
    label.append(box, item.label)

    function move(forward: boolean) {
      const target = forward ? row.nextElementSibling : row.previousElementSibling
      if (!target) return
      if (forward) target.after(row)
      else target.before(row)
      box.focus({ preventScroll: true })
      row.scrollIntoView({ block: 'nearest' })
      update()
    }
    box.setAttribute('aria-keyshortcuts', 'Alt+ArrowLeft Alt+ArrowRight')
    box.onkeydown = event => {
      if (!event.altKey || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return
      event.preventDefault()
      move(event.key === 'ArrowRight')
    }
    row.append(
      button('Move ' + item.label + ' earlier', '‹', () => move(false)),
      label,
      button('Move ' + item.label + ' later', '›', () => move(true)),
    )
    list.append(row)
  }
  return list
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
  if (option.kind === 'list') {
    row.className = 'ordered-list'
    row.setAttribute('role', 'group')
    row.setAttribute('aria-labelledby', label.id)
    row.append(orderedList(option, edit))
    return row
  }
  row.className = 'option'
  const input = option.kind === 'select' ? document.createElement('select') : document.createElement('input')
  input.id = 'option-' + option.key
  input.name = option.key
  input.setAttribute('aria-label', option.label)
  label.htmlFor = input.id
  if (input instanceof HTMLSelectElement) {
    for (const item of option.choices!) input.add(new Option(item.label, item.value))
  } else if (option.kind === 'number') {
    input.type = 'number'
    input.min = String(option.min)
    input.step = String(option.step)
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
    return () => {
      fields.replaceChildren(...group.options.map(option => field(option, value => {
        if (value === option.initial) delete values[option.key]
        else values[option.key] = value
        tab.toggleAttribute('data-changed', group.options.some(entry => entry.key in values))
        update(values)
      })))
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
