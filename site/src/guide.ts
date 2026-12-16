import './guide.css'
import { enableCopy, highlight } from './customization/snippets.ts'
import { setupOptions } from './customization/controls.ts'
import { setupPreview } from './customization/preview.ts'
import { generateConfig } from './customization/options.ts'

function tabs(list: HTMLElement, onSelect?: (id: string) => void) {
  const buttons = [...list.querySelectorAll('button')]
  function select(button: HTMLButtonElement) {
    for (const tab of buttons) {
      const panel = document.getElementById(tab.getAttribute('aria-controls')!)!
      tab.id = panel.id + '-tab'
      tab.setAttribute('aria-selected', String(button === tab))
      tab.tabIndex = button === tab ? 0 : -1
      panel.setAttribute('aria-labelledby', tab.id)
      panel.setAttribute('role', 'tabpanel')
      panel.hidden = button !== tab
    }
    onSelect?.(button.getAttribute('aria-controls')!)
  }

  buttons.forEach((tab, i) => {
    tab.onclick = () => select(tab)
    tab.onkeydown = event => {
      const next = event.key === 'ArrowRight' ? (i + 1) % buttons.length
        : event.key === 'ArrowLeft' ? (i + buttons.length - 1) % buttons.length
          : event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1 : undefined
      if (next === undefined) return
      event.preventDefault()
      select(buttons[next]!)
      buttons[next]!.focus()
    }
  })
  select(buttons[0]!)
}

export function setupGuide(restart: () => void) {
  const preview = setupPreview(restart)
  const code = document.getElementById('config-code')!
  const copyCode = document.querySelector<HTMLButtonElement>('[data-copy="config-code"]')!
  const path = document.getElementById('preview-path')!
  for (const button of document.querySelectorAll<HTMLButtonElement>('[data-copy]')) {
    enableCopy(button, document.getElementById(button.dataset.copy!)!)
  }
  for (const snippet of document.querySelectorAll<HTMLElement>('.instructions pre code')) {
    const copy = document.createElement('button')
    copy.type = 'button'
    copy.textContent = 'Copy'
    copy.className = 'copy-snippet'
    highlight(snippet, snippet.textContent!)
    enableCopy(copy, snippet)
    snippet.after(copy)
  }
  setupOptions(values => {
    highlight(code, generateConfig(values))
    preview.update(values)
  })
  tabs(document.getElementById('methods')!)
  tabs(document.getElementById('option-groups')!)
  tabs(document.getElementById('output-tabs')!, id => {
    path.hidden = id !== 'custom-terminal'
    copyCode.hidden = !path.hidden
  })
  return preview
}
