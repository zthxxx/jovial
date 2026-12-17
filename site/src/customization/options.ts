import { formatConfig } from './export.ts'

export interface Option {
  key: string
  label: string
  initial: string
  kind: 'text' | 'color' | 'select' | 'list'
  choices?: readonly { value: string, label: string }[]
}

export interface OptionGroup {
  id: string
  label: string
  options: readonly Option[]
}

export type Values = Readonly<Record<string, string>>

const parts = [
  { value: 'host', label: 'Host' },
  { value: 'user', label: 'User' },
  { value: 'path', label: 'Path' },
  { value: 'dev-env', label: 'Runtime' },
  { value: 'git-info', label: 'Git' },
]

// Keep detection order and both palette columns in sync with jovial.zsh-theme.
export const runtimeTools = [
  ['bun', 'Bun', '%F{223}', '%F{130}'],
  ['node', 'Node.js', '%F{120}', '%F{35}'],
  ['golang', 'Go', '%F{086}', '%F{30}'],
  ['python', 'Python', '%F{123}', '%F{25}'],
  ['php', 'PHP', '%F{105}', '%F{56}'],
  ['java', 'Java', '%F{215}', '%F{166}'],
  ['rust', 'Rust', '%F{209}', '%F{124}'],
  ['terraform', 'Terraform', '%F{147}', '%F{55}'],
] as const

const detectors = runtimeTools.map(([name, label]) => ({ value: '@jov.prompt-' + name + '-version', label }))

export const toolOrder: Option = {
  key: 'JOVIAL_DEV_ENV_DETECT_FUNCS', label: 'Detection order', kind: 'list',
  initial: detectors.map(item => item.value).join(' '), choices: detectors,
}

const prompt: Option[] = [
  {
    key: 'JOVIAL_THEME_MODE', label: 'Palette', kind: 'select', initial: 'auto',
    choices: [
      { value: 'auto', label: 'Automatic' },
      { value: 'dark', label: 'Dark' },
      { value: 'light', label: 'Light' },
    ],
  },
  { key: 'JOVIAL_PROMPT_ORDER', label: 'Display order', kind: 'list', initial: 'host user path dev-env git-info', choices: parts },
  { key: 'JOVIAL_PROMPT_PRIORITY', label: 'Width priority', kind: 'list', initial: 'path git-info user host dev-env', choices: parts },
  toolOrder,
]

function fields(variable: string, entries: [string, string, string][]): Option[] {
  return entries.map(([key, label, initial]) => ({ key: `${variable}[${key}]`, label, initial, kind: 'text' }))
}

const symbols = fields('JOVIAL_SYMBOL', [
  ['corner.top', 'First line', '╭─'],
  ['corner.bottom', 'Second line', '╰─'],
  ['arrow', 'Arrow', '─➤'],
  ['arrow.git-clean', 'Clean Git arrow', '(๑˃̵ᴗ˂̵)و'],
  ['arrow.git-dirty', 'Dirty Git arrow', '(ﾉ˚Д˚)ﾉ'],
  ['git.clean', 'Clean Git status', '✔'],
  ['git.dirty', 'Dirty Git status', '✘✘✘'],
])

const affixes = fields('JOVIAL_AFFIXES', [
  ['hostname', 'Host name', '${(%):-%m}'],
  ['username', 'User name', '${(%):-%n}'],
  ['current-dir', 'Path format', '%~'],
  ['current-time.dynamic', 'Clock format', '%H:%M:%S'],
  ['host.prefix', 'Host prefix', '${JOVIAL_PALETTE[normal]}['],
  ['host.suffix', 'Host suffix', '${JOVIAL_PALETTE[normal]}] ${JOVIAL_PALETTE[conj.]}as'],
  ['user.prefix', 'User prefix', ' '],
  ['user.suffix', 'User suffix', ' ${JOVIAL_PALETTE[conj.]}in'],
  ['path.prefix', 'Path prefix', ' '],
  ['path.suffix', 'Path suffix', ''],
  ['git-info.prefix', 'Git prefix', ' ${JOVIAL_PALETTE[conj.]}on ${JOVIAL_PALETTE[normal]}('],
  ['git-info.suffix', 'Git suffix', '${JOVIAL_PALETTE[normal]})'],
  ['dev-env.prefix', 'Runtime prefix', ' '],
  ['dev-env.suffix', 'Runtime suffix', ''],
  ['venv.prefix', 'Tool environments prefix', ' ${JOVIAL_PALETTE[normal]}('],
  ['venv.suffix', 'Tool environments suffix', '${JOVIAL_PALETTE[normal]})'],
  ['exec-elapsed.prefix', 'Elapsed time prefix', ' ${JOVIAL_PALETTE[elapsed]}~'],
  ['exec-elapsed.suffix', 'Elapsed time suffix', ' '],
  ['exit-code.prefix', 'Exit code prefix', ' ${JOVIAL_PALETTE[exit.mark]}exit:'],
  ['exit-code.suffix', 'Exit code suffix', ' '],
  ['current-time.prefix', 'Clock prefix', ' '],
  ['current-time.suffix', 'Clock suffix', ' '],
])

const colors: [string, string, string, string][] = [
  ['path', 'Path', '%B%F{227}%}', '%B%F{214}'],
  ['host', 'Host', '%F{157}', '%F{34}'],
  ['user', 'User', '%F{253}', '%F{241}'],
  ['root', 'Root user', '%B%F{203}', '%B%F{160}'],
  ['git', 'Git branch', '%F{159}', '%F{75}'],
  ['success', 'Success', '%F{040}', '%F{28}'],
  ['error', 'Error', '%F{203}', '%F{160}'],
  ['venv', 'Tool environments', '%F{159}', '%F{30}'],
  ['time', 'Clock', '%F{254}', '%F{242}'],
  ['elapsed', 'Elapsed time', '%F{222}', '%F{130}'],
  ['exit.mark', 'Exit label', '%F{246}', '%F{102}'],
  ['exit.code', 'Exit code', '%B%F{203}', '%B%F{160}'],
  ['conj.', 'Connecting words', '%F{102}', '%F{102}'],
  ['typing', 'Arrow', '%F{252}', '%F{102}'],
  ['normal', 'Plain text', '%F{252}', '%F{102}'],
  ...runtimeTools.map(([name, label, dark, light]): [string, string, string, string] =>
    ['dev-env.' + name, label, dark, light]),
]

function palette(id: 'dark' | 'light' | 'shared', label: string): OptionGroup {
  const variable = id === 'shared' ? 'JOVIAL_PALETTE' : 'JOVIAL_PALETTE_' + id.toUpperCase()
  return {
    id, label,
    options: colors.map(([key, name, dark, light]) => ({
      key: `${variable}[${key}]`, label: name, kind: 'color',
      initial: id === 'shared' ? '' : id === 'dark' ? dark : light,
    })),
  }
}

export const groups: readonly OptionGroup[] = [
  { id: 'prompt', label: 'Layout', options: prompt },
  { id: 'symbols', label: 'Symbols', options: symbols },
  { id: 'affixes', label: 'Text & time', options: affixes },
  palette('dark', 'Dark palette'),
  palette('light', 'Light palette'),
  palette('shared', 'Shared colors'),
]

const references = [
  '${(%):-%m}', '${(%):-%n}', '${sgr_reset}',
  ...colors.map(([key]) => '${JOVIAL_PALETTE[' + key + ']}'),
]

// A complete tool order exceeds the text limit. List values are permutations
// of a fixed set, so the full default order bounds their serialized length.
export const optionLimit = (option: Option) => option.kind === 'list' ? option.initial.length : 128

export function validateOption(option: Option, value: string): string | undefined {
  if (value.length > optionLimit(option)) return 'Use a value of ' + optionLimit(option) + ' characters or fewer.'
  if (/[\p{Cc}\p{Cs}]/u.test(value)) return 'Enter one line without control characters.'
  if (option.kind === 'list' || option.kind === 'select') {
    const items = option.kind === 'list' ? (value ? value.split(' ') : []) : [value]
    if (new Set(items).size !== items.length || items.some(item => !option.choices?.some(choice => choice.value === item))) {
      return 'Choose each available item at most once.'
    }
    return
  }

  // @jov.detokenize-palette in jovial.zsh-theme can reprocess markers in replacement text.
  if (value.includes('<%jov:')) return 'The <%jov: prefix is reserved for Jovial.'

  // @jov.init-affix evaluates the original template in double quotes. Removing
  // references before checking the rest could join fragments into a valid one.
  const error = 'Use plain text, a prompt escape, or a Jovial palette reference.'
  if (/["`\\]/.test(value)) return error
  for (const { index } of value.matchAll(/\$(?!\s|$)/g)) {
    if (!references.some(reference => value.startsWith(reference, index))) return error
  }
}

function assignment(option: Option, value: string) {
  const error = validateOption(option, value)
  if (error) throw new Error(`${option.label}: ${error}`)
  if (option.kind === 'list') return `${option.key}=${value ? `( ${value} )` : '()'}`
  return `${option.key}='${value.replaceAll("'", "'\\''")}'`
}

// Preview mode changes xterm's background. Let Jovial detect it, exactly as it
// will when the same block is loaded by the user's terminal.
export function generateConfig(values: Values): string {
  const sections: string[] = []
  for (const group of groups) {
    const palette = group.id === 'dark' || group.id === 'light'
    const lines: string[] = []
    for (const option of group.options) {
      if (option.key === 'JOVIAL_THEME_MODE') continue
      const value = values[option.key] ?? option.initial
      if (palette || value !== option.initial) lines.push(assignment(option, value))
    }
    if (lines.length) sections.push(['# ' + group.label, ...lines].join('\n'))
  }
  return formatConfig(sections.join('\n\n'))
}
