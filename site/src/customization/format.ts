import { validateOption, type Option, type Values } from './options.ts'
import './format.css'

type Change = (option: Option, value: string) => void

const presets: Record<string, [string, string][]> = {
  hostname: [['System · unkernel', '${(%):-%m}']],
  username: [['Login · zthxxx', '${(%):-%n}']],
  'current-dir': [['Home · ~/Project', '%~'], ['Full path · /home/zthxxx/Project', '%/'], ['Folder · Project', '%1~']],
  'current-time.dynamic': [['24 hour · 14:30:05', '%H:%M:%S'], ['24 hour · 14:30', '%H:%M'], ['12 hour · 02:30 PM', '%I:%M %p'], ['12 hour · 02:30:05 PM', '%I:%M:%S %p']],
}

const examples: Record<string, string> = {
  host: 'hostname', user: 'username', path: 'current-dir', 'git-info': 'main', 'dev-env': 'Node.js',
  'exec-elapsed': '5s', 'exit-code': '1', 'current-time': 'current-time.dynamic',
}

export function environmentExample(order: string) {
  return order.split(' ').flatMap(detector => {
    if (detector === '@jov.prompt-python-version') return ['.venv']
    if (detector === '@jov.prompt-terraform-version') return ['staging']
    return []
  }).join(', ')
}

const palette = /%k|\$\{(?:JOVIAL_PALETTE\[[\w.-]+\]|sgr_reset)\}/g

// A suffix such as "] as" can switch colors between words. Keep each token
// attached to the matching text on either side as the middle is edited.
export function withText(template: string, text: string) {
  // Zsh tracks %K separately from the raw SGR reset. Keep %k even if the
  // separator is removed, or the badge background can follow the cursor.
  if (!text) return template.includes('%k') ? '%k' : ''
  const plain = template.replace(palette, '')
  let result = ''
  let offset = 0
  let cursor = 0
  for (const token of template.matchAll(palette)) {
    const at = token.index - offset
    const tail = plain.slice(at)
    const target = at && tail && text.endsWith(tail) ? text.length - tail.length : Math.min(at, text.length)
    const next = Math.max(cursor, target)
    result += text.slice(cursor, next) + token[0]
    cursor = next
    offset += token[0].length
  }
  return result + text.slice(cursor)
}

function node<K extends keyof HTMLElementTagNameMap>(name: K, css = '', text = '') {
  const el = document.createElement(name)
  el.className = css
  el.textContent = text
  return el
}

export function formatPanel(options: readonly Option[], change: Change, initial: Values = {}) {
  const root = node('div', 'format-panel')
  const values = new Map(options.map(o => [o, initial[o.key] ?? o.initial]))
  const templates = new Map(values)
  const advanced = node('input')
  advanced.type = 'checkbox'
  const toggle = node('label', 'format-toggle')
  toggle.append(advanced, 'Advanced')
  const header = node('div', 'format-header')
  const help = node('span')
  header.append(help, toggle)
  function folder(label: string, css: string) {
    const section = node('details', 'panel-folder')
    section.open = true
    const content = node('div', css)
    section.append(node('summary', '', label), content)
    root.append(section)
    return content
  }
  root.append(header)
  const formats = folder('Name, path & clock', 'format-presets')
  const table = folder('Surrounding text', 'format-table')
  const samples: (() => void)[] = []
  let environments = ''
  function example(part: string) {
    if (part === 'venv') return environments
    const key = examples[part]!
    const option = options.find(o => o.key === 'JOVIAL_AFFIXES[' + key + ']')
    if (!option) return key
    const value = values.get(option)!
    return presets[key]!.find(([, code]) => code === value)?.[0].split(' · ')[1] ?? value
  }

  function field(option: Option, choices?: [string, string][]) {
    const wrap = node('div', 'format-field')
    const raw = advanced.checked
    const input = node('input')
    input.autocomplete = 'off'
    input.spellcheck = false
    input.maxLength = 128
    input.name = option.key
    input.setAttribute('aria-label', option.label)
    const error = node('small')
    error.setAttribute('role', 'alert')
    const reset = node('button', 'format-reset', '↺')
    reset.type = 'button'
    reset.title = 'Reset ' + option.label
    reset.setAttribute('aria-label', reset.title)
    const current = values.get(option)!
    const value = raw || choices ? current : current.replace(palette, '')
    const resetValue = !raw && !choices && templates.get(option)!.includes('%k') ? '%k' + option.initial : option.initial
    reset.hidden = current === resetValue
    input.value = value
    input.placeholder = 'None'
    const commit = (next: string) => {
      const message = validateOption(option, next)
      error.textContent = message ?? ''
      input.setAttribute('aria-invalid', String(!!message))
      reset.hidden = !message && next === resetValue
      if (message) return
      values.set(option, next)
      if (raw) templates.set(option, next)
      change(option, next)
      for (const refresh of samples) refresh()
    }
    input.oninput = () => commit(raw || choices ? input.value : withText(templates.get(option)!, input.value))
    const controls = node('div', 'format-edit')
    if (choices && !raw) {
      const holder = node('div', 'select-field')
      const select = node('select')
      select.setAttribute('aria-label', option.label + ' preset')
      for (const [label, code] of choices) select.add(new Option(label, code))
      select.add(new Option('Custom…', ''))
      select.value = choices.some(([, code]) => code === value) ? value : ''
      input.hidden = !!select.value
      select.onchange = () => {
        input.hidden = !!select.value
        if (select.value) commit(select.value)
        else {
          const customName = choices.length === 1
          input.value = customName ? '' : values.get(option)!
          input.placeholder = customName ? 'Enter a name' : 'Custom format'
          input.focus()
          input.select()
        }
      }
      holder.append(select)
      controls.append(holder)
    } else if (!raw) {
      const display = node('span', 'format-spaces')
      const showSpaces = () => { display.textContent = input.value.replaceAll(' ', '·') }
      input.addEventListener('input', showSpaces)
      showSpaces()
      controls.prepend(display)
    }
    reset.onclick = () => {
      templates.set(option, resetValue)
      commit(resetValue)
      const fresh = field(option, choices)
      wrap.replaceWith(fresh)
      fresh.querySelector<HTMLElement>('select, input')!.focus({ preventScroll: true })
    }
    controls.append(input)
    wrap.append(controls, reset, error)
    return wrap
  }

  function render() {
    samples.length = 0
    help.textContent = advanced.checked ? 'Edit Zsh expressions directly.' : 'Dots mark spaces. Edit the text on either side of each part.'
    formats.replaceChildren()
    const heading = node('div', 'format-pair format-columns')
    heading.append(node('span', '', 'Part'), node('span', '', 'Before'), node('span', '', 'After'))
    if (!advanced.checked) heading.append(node('span', 'format-sample', 'Example'))
    table.replaceChildren(heading)
    for (const option of options) {
      const key = option.key.slice('JOVIAL_AFFIXES['.length, -1)
      if (presets[key]) {
        const row = node('div', 'format-preset')
        row.dataset.search = option.label + ' ' + option.key
        row.append(node('span', '', option.label), field(option, presets[key]))
        formats.append(row)
      } else if (key.endsWith('.prefix')) {
        const suffix = options.find(o => o.key === option.key.replace('.prefix]', '.suffix]'))!
        const row = node('div', 'format-pair')
        row.dataset.search = [option.label, option.key, suffix.label, suffix.key].join(' ')
        const label = node('span', '', option.label.replace(/ prefix$/, ''))
        row.append(label, field(option), field(suffix))
        if (!advanced.checked) {
          const part = key.slice(0, -7)
          const sample = node('div', 'format-sample')
          const show = () => {
            if (part === 'venv' && !environments) return sample.replaceChildren()
            sample.replaceChildren(
              values.get(option)!.replace(palette, ''),
              node('span', '', example(part)),
              values.get(suffix)!.replace(palette, ''),
            )
          }
          samples.push(show)
          show()
          row.append(sample)
        }
        table.append(row)
      }
    }
  }
  advanced.onchange = render
  render()
  return {
    panel: root,
    setToolOrder(order: string) {
      const next = environmentExample(order)
      if (next === environments) return
      environments = next
      for (const refresh of samples) refresh()
    },
  }
}
