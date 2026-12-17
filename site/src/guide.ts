import './guide.css'
import { enableCopy, highlight } from './customization/snippets.ts'
import { setupOptions } from './customization/controls.ts'
import { setupPreview } from './customization/preview.ts'
import { generateConfig } from './customization/options.ts'
import { agentRequest } from './customization/export.ts'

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

  buttons.forEach(tab => {
    tab.onclick = () => select(tab)
    tab.onkeydown = event => {
      const enabled = buttons.filter(item => !item.disabled)
      const i = enabled.indexOf(tab)
      const vertical = list.getAttribute('aria-orientation') === 'vertical'
      const next = event.key === (vertical ? 'ArrowDown' : 'ArrowRight') ? (i + 1) % enabled.length
        : event.key === (vertical ? 'ArrowUp' : 'ArrowLeft') ? (i + enabled.length - 1) % enabled.length
          : event.key === 'Home' ? 0 : event.key === 'End' ? enabled.length - 1 : undefined
      if (next === undefined) return
      event.preventDefault()
      select(enabled[next]!)
      enabled[next]!.focus()
    }
  })
  select(buttons[0]!)
}

export function setupGuide(restart: () => void) {
  const preview = setupPreview(restart)
  const code = document.getElementById('config-code')!
  const actions = document.querySelector<HTMLElement>('.config-actions')!
  const path = document.querySelector<HTMLElement>('.preview-location')!
  for (const button of document.querySelectorAll<HTMLButtonElement>('[data-copy]')) {
    enableCopy(button, document.getElementById(button.dataset.copy!)!, button.hasAttribute('data-agent') ? agentRequest : undefined)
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
  const sections = document.getElementById('option-groups')!
  const rail = matchMedia('(min-width: 801px)')
  const orient = () => sections.setAttribute('aria-orientation', rail.matches ? 'vertical' : 'horizontal')
  rail.addEventListener('change', orient)
  orient()
  tabs(sections)
  tabs(document.getElementById('output-tabs')!, id => {
    path.hidden = id !== 'custom-terminal'
    actions.hidden = !path.hidden
  })
  return preview
}
