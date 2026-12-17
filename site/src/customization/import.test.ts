import { expect, test } from 'bun:test'
import { generateConfig, groups } from './options.ts'
import { configEnd, configStart } from './export.ts'
import { parseConfig } from './import.ts'

test('a complete .zshrc only imports the marked blocks around the theme loader', () => {
  const values = { JOVIAL_THEME_MODE: 'dark', 'JOVIAL_SYMBOL[arrow]': '→' }
  const config = [configStart, 'JOVIAL_THEME_MODE=dark', configEnd,
    configStart, "JOVIAL_SYMBOL[arrow]='→'", configEnd].join('\n')
  const file = [
    "cat <<'EOF'",
    "JOVIAL_SYMBOL[corner.top]='ignore me'",
    'EOF',
    config.replace(configEnd, configEnd + '\nsource "$HOME/.config/jovial/jovial.zsh-theme"'),
    'JOVIAL_THEME_MODE=light',
    'source ~/.aliases',
  ].join('\n').replaceAll('\n', '\r\n')
  expect(parseConfig(file)).toEqual({ values, recognized: 2, skipped: [] })
})

test('block boundaries constrain multiline lists and preserve original line numbers', () => {
  const result = parseConfig([
    'source ~/.plugins.zsh',
    '  ' + configStart,
    '  JOVIAL_PROMPT_ORDER=(host',
    '  ' + configEnd,
    'path)',
    configStart,
    "JOVIAL_SYMBOL[arrow]='$(date)'",
    'JOVIAL_PROMPT_PRIORITY=(path',
    '  user)',
    configEnd,
    'JOVIAL_PROMPT_PRIORITY=(host)',
  ].join('\n'))
  expect(result.skipped.map(item => item.line)).toEqual([3, 7])
  expect(result.values).toEqual({ JOVIAL_PROMPT_PRIORITY: 'path user' })
})

test('an incomplete marker never extends into unrelated configuration', () => {
  for (const marker of [configStart, configEnd]) {
    const result = parseConfig(['JOVIAL_THEME_MODE=dark', marker, 'JOVIAL_THEME_MODE=light'].join('\n'))
    expect(result.skipped.map(item => item.line)).toEqual([2])
    expect(result.recognized).toBe(0)
  }
  const result = parseConfig([
    configStart, 'JOVIAL_THEME_MODE=dark',
    configStart, "JOVIAL_SYMBOL[arrow]='→'", configEnd,
  ].join('\n'))
  expect(result.skipped.map(item => item.line)).toEqual([1])
  expect(result.values).toEqual({ 'JOVIAL_SYMBOL[arrow]': '→' })
})

test('style properties survive copying and pasting regardless of preview mode', () => {
  const options = groups.flatMap(group => group.options)
  const values = Object.fromEntries(options.map(option => {
    const value = option.kind === 'list' ? option.initial.split(' ').reverse().join(' ')
      : option.kind === 'select' ? 'dark'
        : option.kind === 'color' ? '%B%F{#23aBcD}'
          : option.initial + " you're 'here' # <<"
    return [option.key, value]
  }))
  const code = generateConfig(values)
  const imported = parseConfig(code)
  const { JOVIAL_THEME_MODE: _, ...style } = values
  expect(imported).toEqual({ values: style, recognized: options.length - 1, skipped: [] })
  expect(generateConfig(imported.values)).toBe(code)
  expect(generateConfig(parseConfig(generateConfig({})).values)).toBe(generateConfig({}))
})

test('normalizes whitespace, optional export, quotes, comments and multiline lists', () => {
  const data = parseConfig([
    '# Before loading Jovial',
    ' export JOVIAL_THEME_MODE="light"  # prefer light',
    '',
    'JOVIAL_PROMPT_ORDER=(  "path"   git-info )',
    'JOVIAL_PROMPT_PRIORITY=(',
    "  'git-info' # first",
    '  path',
    ') # end',
    'JOVIAL_DEV_ENV_DETECT_FUNCS=()',
    "JOVIAL_SYMBOL[arrow]='→'",
    "JOVIAL_AFFIXES[user.prefix]=' ${JOVIAL_PALETTE[normal]}['",
    "JOVIAL_AFFIXES[user.suffix]='  '",
    "JOVIAL_SYMBOL[arrow]='it'\\''s #1' # use last",
    'JOVIAL_AFFIXES[current-time.dynamic]="%I:%M %p"',
    'JOVIAL_AFFIXES[path.suffix]=\'\'',
  ].join('\r\n'))
  expect(data).toEqual({
    recognized: 10,
    skipped: [],
    values: {
      JOVIAL_THEME_MODE: 'light',
      JOVIAL_PROMPT_ORDER: 'path git-info',
      JOVIAL_PROMPT_PRIORITY: 'git-info path',
      JOVIAL_DEV_ENV_DETECT_FUNCS: '',
      'JOVIAL_SYMBOL[arrow]': "it's #1",
      'JOVIAL_AFFIXES[user.prefix]': ' ${JOVIAL_PALETTE[normal]}[',
      'JOVIAL_AFFIXES[user.suffix]': '  ',
      'JOVIAL_AFFIXES[current-time.dynamic]': '%I:%M %p',
      'JOVIAL_AFFIXES[path.suffix]': '',
    },
  })
  const normalized = generateConfig(data.values)
  expect(normalized).not.toContain('path.suffix')
  expect(generateConfig(parseConfig(normalized).values)).toBe(normalized)
})

test('skips unknown keys, invalid values, substitutions and commands without copying their text', () => {
  const invalid = [
    'source ~/.zshrc',
    '__proto__=123',
    'JOVIAL_SYMBOL[unknown]=abc',
    'JOVIAL_SYMBOL[$(date)]=abc',
    'JOVIAL_THEME_MODE=dark && echo hello',
    'JOVIAL_THEME_MODE=rainbow',
    'JOVIAL_SYMBOL[arrow]="$(date)"',
    'JOVIAL_SYMBOL[arrow]=`date`',
    "JOVIAL_AFFIXES[user.prefix]='$(date)'",
    "JOVIAL_AFFIXES[user.prefix]='${JOVIAL_PALETTE[$(date)]}'",
    "JOVIAL_SYMBOL[arrow]='safe'; echo hello",
    'JOVIAL_SYMBOL[arrow]=>out',
    'JOVIAL_SYMBOL[arrow]=' + 'a'.repeat(129),
    'JOVIAL_PROMPT_PRIORITY=(path path)',
    "JOVIAL_PROMPT_ORDER=('user path')",
    'JOVIAL_PROMPT_ORDER=(host) | echo hello',
    'JOVIAL_DEV_ENV_DETECT_FUNCS=(other)',
  ]
  const data = parseConfig([...invalid, "JOVIAL_SYMBOL[arrow]='→'"].join('\n'))
  expect(data.skipped.map(item => item.line)).toEqual(invalid.map((_, i) => i + 1))
  expect(data.values).toEqual({ 'JOVIAL_SYMBOL[arrow]': '→' })
  expect(data.recognized).toBe(1)
  expect(JSON.stringify(data)).not.toContain('date')
})

test('stops before treating the contents of a heredoc or multiline quote as a setting', () => {
  for (const start of ["cat <<'EOF'", 'cat <<-EOF', "text='", 'JOVIAL_SYMBOL[arrow]="']) {
    const data = parseConfig(['JOVIAL_THEME_MODE=dark', start, 'JOVIAL_THEME_MODE=light', 'EOF'].join('\n'))
    expect(data.values).toEqual({ JOVIAL_THEME_MODE: 'dark' })
    expect(data.skipped[0]?.line).toBe(2)
  }
})
