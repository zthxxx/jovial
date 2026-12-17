import './snippets.css'

// This grammar covers the installation commands and the assignments from
// generateConfig. Leave unrecognized text intact for selection and copying.
const shellToken = /#(?= JOVIAL_)|#[^\n]*|'[^'\n]*'|"[^"\n]*"|\\'|https?:\/\/\S+|\[[\w.-]+\]|@[\w.-]+|--?[a-zA-Z]+|[\w./-]+|[()=|]/g

function tokenKind(word: string, command: boolean, next: string) {
  if (word.startsWith('#')) return 'comment'
  if (/^['"\\]/.test(word)) return 'string'
  if (word.startsWith('[')) return 'key'
  if (next === '[' || next === '=') return 'variable'
  if (/^[()=|]$/.test(word)) return 'operator'
  if (command) return 'command'
  if (/^--?[a-zA-Z]/.test(word)) return 'flag'
  if (word.includes('/') || word.startsWith('@')) return 'path'
  return 'value'
}

export function highlight(code: HTMLElement, text: string) {
  const fragment = document.createDocumentFragment()
  let cursor = 0
  let command = true
  for (const match of text.matchAll(shellToken)) {
    const gap = text.slice(cursor, match.index)
    if (gap) fragment.append(gap)
    const word = match[0]
    cursor = match.index + word.length
    const token = document.createElement('span')
    token.className = 'zsh-' + tokenKind(word, command || gap.includes('\n'), text.charAt(cursor))
    token.textContent = word
    fragment.append(token)
    command = word === '|'
  }
  fragment.append(text.slice(cursor))
  code.replaceChildren(fragment)
}

function manualCopy(text: string) {
  const dialog = document.createElement('dialog')
  dialog.className = 'manual-copy'
  dialog.innerHTML = `<form method="dialog">
    <label>Copy the selected text for your agent<textarea readonly rows="10"></textarea></label>
    <button>Close</button>
  </form>`
  const field = dialog.querySelector('textarea')!
  field.value = text
  dialog.onclose = () => dialog.remove()
  document.body.append(dialog)
  dialog.showModal()
  field.select()
}

export function enableCopy(button: HTMLButtonElement, content: HTMLElement, format?: (text: string) => string) {
  const caption = button.textContent
  let timer: ReturnType<typeof setTimeout>
  button.setAttribute('aria-live', 'polite')
  button.onclick = async () => {
    const source = content.textContent ?? ''
    const text = format ? format(source) : source
    try {
      await navigator.clipboard.writeText(text)
      button.textContent = 'Copied'
    } catch {
      if (format) manualCopy(text)
      else window.getSelection()?.selectAllChildren(content)
      button.textContent = 'Copy manually'
    }
    clearTimeout(timer)
    timer = setTimeout(() => { button.textContent = caption }, 1600)
  }
}
