import { parseConfig } from './import.ts'
import { generateConfig, type Values } from './options.ts'
import { normalizeOrders } from './order.ts'
import { highlight } from './snippets.ts'
import './import-dialog.css'

export function setupImport(load: (settings: Values) => void) {
  const dialog = document.querySelector<HTMLDialogElement>('#import-dialog')!
  const input = dialog.querySelector('textarea')!
  const file = dialog.querySelector<HTMLInputElement>('#zshrc-file')!
  const name = dialog.querySelector<HTMLElement>('#file-name')!
  const remove = dialog.querySelector<HTMLButtonElement>('#remove-zshrc')!
  const apply = dialog.querySelector<HTMLButtonElement>('#apply-import')!
  const summary = dialog.querySelector<HTMLElement>('#import-summary')!
  const skipped = dialog.querySelector<HTMLDetailsElement>('#skipped-lines')!
  const list = skipped.querySelector('ul')!
  const output = dialog.querySelector<HTMLElement>('#normalized')!
  const code = output.querySelector('code')!
  let settings: Values = {}

  function review(text: string) {
    const parsed = parseConfig(text)
    settings = normalizeOrders(parsed.values)
    const n = Object.keys(parsed.values).length
    apply.disabled = output.hidden = n === 0
    summary.textContent = !text.trim() && !input.hidden ? '' : n === 0 ? 'No supported settings found.'
      : n === 1 ? '1 setting recognized' : n + ' settings recognized'
    skipped.hidden = !parsed.skipped.length
    skipped.querySelector('summary')!.textContent = 'Skipped lines (' + parsed.skipped.length + ')'
    list.replaceChildren(...parsed.skipped.slice(0, 50).map(({ line, reason }) => {
      const item = document.createElement('li')
      item.textContent = 'Line ' + line + ' · ' + reason
      return item
    }))
    if (parsed.skipped.length > 50) list.append('Showing the first 50 skipped lines.')
    highlight(code, n ? generateConfig(settings) : '')
  }

  document.getElementById('import-options')!.onclick = () => dialog.showModal()
  input.oninput = () => review(input.value)
  document.getElementById('choose-zshrc')!.onclick = () => file.click()
  file.onchange = async () => {
    const selected = file.files?.[0]
    if (!selected) return
    input.hidden = true
    remove.hidden = false
    name.textContent = selected.name
    apply.disabled = output.hidden = skipped.hidden = true
    summary.textContent = 'Reading file…'
    try {
      const text = await selected.text()
      // The user may have closed the dialog or selected another file during the read.
      if (selected === file.files?.[0]) review(text)
    } catch {
      if (selected === file.files?.[0]) summary.textContent = 'Could not read this file. Try pasting the settings.'
    }
  }
  function clearFile() {
    file.value = name.textContent = ''
    remove.hidden = true
    input.hidden = false
    review(input.value)
  }
  remove.onclick = () => {
    clearFile()
    input.focus()
  }
  document.getElementById('cancel-import')!.onclick = () => dialog.close()
  apply.onclick = () => {
    load(settings)
    dialog.close()
  }
  dialog.onclose = () => {
    input.value = ''
    skipped.open = false
    clearFile()
  }
}
