import { terminalColors, type ColorScheme } from '../theme.ts'

const system = [
  'black', 'red', 'green', 'yellow', 'blue', 'magenta', 'cyan', 'white',
  'brightBlack', 'brightRed', 'brightGreen', 'brightYellow', 'brightBlue', 'brightMagenta', 'brightCyan', 'brightWhite',
] as const

// @xterm/xterm@6.0.0, DEFAULT_ANSI_COLORS (indices 16–255).
// https://github.com/xtermjs/xterm.js/blob/6.0.0/src/browser/Types.ts#L181-L222
const hex = (n: number) => n.toString(16).padStart(2, '0')
const cube = [0, 95, 135, 175, 215, 255]
const extended = Array.from({ length: 240 }, (_, i) => i < 216
  ? '#' + [36, 6, 1].map(step => hex(cube[Math.floor(i / step) % 6]!)).join('')
  : '#' + hex(8 + 10 * (i - 216)).repeat(3))

export function ansiColors(mode: ColorScheme) {
  const base = terminalColors(mode)
  return [...system.map(key => base[key]), ...extended]
}

const foreground = /%F\{([^}]*)\}/

export function foregroundColor(raw: string, colors: readonly string[]) {
  const code = foreground.exec(raw)?.[1] ?? ''
  if (/^#(?:[\da-f]{3}|[\da-f]{6})$/i.test(code)) {
    const color = code.length === 4 ? code.replace(/[\da-f]/gi, '$&$&') : code
    return { value: color.toUpperCase(), color, index: undefined }
  }
  const index = /^\d+$/.test(code) ? Number(code) : system.findIndex(name => name === code)
  const color = colors[index]
  return { value: color ? String(index) : '', color, index: color ? index : undefined }
}

export function setForeground(raw: string, value: string, initial: string) {
  // Preserve the theme's spelling (e.g. 040) when switching back to its default.
  const original = foreground.exec(initial)?.[1]
  const code = original && Number(original) === Number(value) ? original : value
  const token = '%F{' + code + '}'
  return foreground.test(raw) ? raw.replace(foreground, token) : raw + token
}
