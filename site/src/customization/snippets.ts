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

export function enableCopy(button: HTMLButtonElement, content: HTMLElement) {
  const caption = button.textContent
  let timer: ReturnType<typeof setTimeout>
  button.setAttribute('aria-live', 'polite')
  button.onclick = async () => {
    try {
      await navigator.clipboard.writeText(content.textContent ?? '')
      button.textContent = 'Copied'
    } catch {
      window.getSelection()?.selectAllChildren(content)
      button.textContent = 'Copy manually'
    }
    clearTimeout(timer)
    timer = setTimeout(() => { button.textContent = caption }, 1600)
  }
}
