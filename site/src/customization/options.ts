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

const detectors = [
  { value: '@jov.prompt-node-version', label: 'Node.js' },
  { value: '@jov.prompt-golang-version', label: 'Go' },
  { value: '@jov.prompt-python-version', label: 'Python' },
  { value: '@jov.prompt-php-version', label: 'PHP' },
]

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
  { key: 'JOVIAL_PROMPT_PRIORITY', label: 'Keep visible first', kind: 'list', initial: 'path git-info user host dev-env', choices: parts },
  {
    key: 'JOVIAL_DEV_ENV_DETECT_FUNCS', label: 'Detection order', kind: 'list',
    initial: detectors.map(item => item.value).join(' '), choices: detectors,
  },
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
  ['venv.prefix', 'Virtual environment prefix', ' ${JOVIAL_PALETTE[normal]}('],
  ['venv.suffix', 'Virtual environment suffix', '${JOVIAL_PALETTE[normal]})'],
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
  ['venv', 'Virtual environment', '%F{159}', '%F{30}'],
  ['time', 'Clock', '%F{254}', '%F{242}'],
  ['elapsed', 'Elapsed time', '%F{222}', '%F{130}'],
  ['exit.mark', 'Exit label', '%F{246}', '%F{102}'],
  ['exit.code', 'Exit code', '%B%F{203}', '%B%F{160}'],
  ['conj.', 'Connecting words', '%F{102}', '%F{102}'],
  ['typing', 'Arrow', '%F{252}', '%F{102}'],
  ['normal', 'Plain text', '%F{252}', '%F{102}'],
  ['dev-env.node', 'Node.js', '%F{120}', '%F{35}'],
  ['dev-env.golang', 'Go', '%F{086}', '%F{30}'],
  ['dev-env.python', 'Python', '%F{123}', '%F{25}'],
  ['dev-env.php', 'PHP', '%F{105}', '%F{56}'],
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

export function validateOption(option: Option, value: string): string | undefined {
  if (value.length > 128) return 'Use a value of 128 characters or fewer.'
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
  if (option.kind === 'select') return `${option.key}=${value}`
  return `${option.key}='${value.replaceAll("'", "'\\''")}'`
}

export function previewConfig(values: Values): { before: string, after: string } {
  const before: string[] = []
  const after: string[] = []
  for (const group of groups) {
    for (const option of group.options) {
      const value = values[option.key] ?? option.initial
      if (value === option.initial) continue
      // @jov.theme-early-send runs while sourcing the theme. The remaining
      // options override defaults declared by the theme before its first precmd.
      const lines = option.key === 'JOVIAL_THEME_MODE' ? before : after
      lines.push(assignment(option, value))
    }
  }
  return { before: before.join('\n'), after: after.join('\n') }
}

export function generateConfig(values: Values): string {
  const { before, after } = previewConfig(values)
  const blocks: string[] = []
  if (before) blocks.push('# Before loading Jovial\n' + before)
  if (after) blocks.push('# After loading Jovial\n' + after)
  if (!blocks.length) {
    return "# Jovial uses its defaults. Try changing the arrow.\n# JOVIAL_SYMBOL[arrow]='→'"
  }
  return blocks.join('\n\n')
}
