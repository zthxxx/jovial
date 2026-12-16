import './colors.css'
import { terminalTheme } from '../theme.ts'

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

function sync(input: HTMLInputElement) {
  const picker = input.nextElementSibling as HTMLInputElement
  const color = swatchColor(input.value)
  picker.value = color ?? '#808080'
  picker.title = color ? 'Choose a foreground color · ' + color : 'Choose a foreground color'
  picker.classList.toggle('unset', !color)
}

// ANSI 0–15 depend on the page palette. Refresh without dispatching edits.
new MutationObserver(() => {
  document.querySelectorAll<HTMLInputElement>('.color-field input:first-child').forEach(sync)
}).observe(document.documentElement, { attributeFilter: ['data-theme'] })

export function colorField(input: HTMLInputElement): HTMLElement {
  const field = document.createElement('div')
  field.className = 'color-field'
  const picker = document.createElement('input')
  picker.type = 'color'
  const label = input.getAttribute('aria-label') || input.name
  picker.setAttribute('aria-label', 'Choose a color for ' + label)
  field.append(input, picker)

  picker.addEventListener('input', event => {
    event.stopPropagation()
    const token = `%F{${picker.value}}`
    input.value = foreground.test(input.value) ? input.value.replace(foreground, token) : input.value + token
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
  input.addEventListener('input', () => sync(input))
  sync(input)
  return field
}
