import { $ } from 'bun'
import { expect, test } from 'bun:test'
import { fileURLToPath } from 'node:url'
import { generateConfig, groups, validateOption } from './options.ts'

const options = groups.flatMap(group => group.options)
const theme = fileURLToPath(new URL('../../../jovial.zsh-theme', import.meta.url))

async function runTheme(probe: string, background = '') {
  const script = `
    unset JOVIAL_THEME_MODE JOVIAL_THEME_DETECT_TIMEOUT COLORFGBG DISABLE_UNTRACKED_FILES_DIRTY
    if [[ -n "$2" ]]; then export COLORFGBG="$2"; fi
    source "$1" || exit 1
    ${probe}
  `
  const result = await $`zsh -f -c ${script} zsh ${theme} ${background}`.quiet()
  expect(result.stderr.toString()).toBe('')
  return result.text().split('\n').slice(0, -1)
}

test('appearance defaults and palette keys agree with the actual theme', async () => {
  const rows = await runTheme(`
    print -r -- "JOVIAL_THEME_MODE=\${JOVIAL_THEME_MODE:-auto}"
    for var in JOVIAL_PROMPT_ORDER JOVIAL_PROMPT_PRIORITY JOVIAL_DEV_ENV_DETECT_FUNCS; do
      print -r -- "$var=\${(P)var}"
    done
    for var in JOVIAL_SYMBOL JOVIAL_AFFIXES JOVIAL_PALETTE_DARK JOVIAL_PALETTE_LIGHT; do
      for key value in "\${(@kvP)var}"; do
        print -r -- "\${var}[$key]=$value"
      done
    done
    for key in "\${(@k)JOVIAL_PALETTE_DARK}"; do
      print -r -- "JOVIAL_PALETTE[$key]="
    done
  `)
  expect(options.map(option => `${option.key}=${option.initial}`).sort()).toEqual(rows.sort())
  for (const option of options) expect(validateOption(option, option.initial)).toBeUndefined()
})

test('the default style includes both complete palettes without pinning a mode', () => {
  const defaults = Object.fromEntries(options.map(option => [option.key, option.initial]))
  const code = generateConfig(defaults)
  expect(code).toEqual(generateConfig({}))
  expect(code).not.toContain('JOVIAL_THEME_MODE')
  for (const group of groups.filter(g => g.id === 'light' || g.id === 'dark')) {
    for (const option of group.options) expect(code).toContain(option.key + "='" + option.initial + "'")
  }
})

test('prompt timing and Git behavior stay out of the editor, preview and copied settings', () => {
  const behavior = {
    JOVIAL_THEME_DETECT_TIMEOUT: '0.05',
    JOVIAL_EXEC_THRESHOLD_SECONDS: '-1',
    DISABLE_UNTRACKED_FILES_DIRTY: 'true',
  }
  expect(options.some(option => option.key in behavior)).toBe(false)
  expect(generateConfig(behavior)).toBe(generateConfig({}))
})

test('the copied overrides and preview use the same ordering and preserve literal strings', async () => {
  const values = {
    JOVIAL_THEME_MODE: 'light',
    JOVIAL_DEV_ENV_DETECT_FUNCS: '',
    JOVIAL_PROMPT_ORDER: 'user path',
    JOVIAL_PROMPT_PRIORITY: 'path user',
    'JOVIAL_SYMBOL[arrow]': "you're →",
    'JOVIAL_AFFIXES[user.prefix]': ' ${JOVIAL_PALETTE[normal]}as ',
    'JOVIAL_PALETTE_LIGHT[normal]': '%B%F{50}',
    'JOVIAL_PALETTE_DARK[path]': '%F{23}',
    'JOVIAL_PALETTE[path]': '%F{65}',
  }
  expect(await runTheme(`
    ${generateConfig(values)}
    @jov.apply-theme-mode
    @jov.init-affix
    print -r -- "$JOVIAL_THEME_MODE" "\${JOVIAL_AFFIXES[user.prefix]}" "\${JOVIAL_SYMBOL[arrow]}"
    print -r -- "\${JOVIAL_PALETTE_DARK[path]}" "\${JOVIAL_PALETTE_LIGHT[path]}"
    print -r -- "\${#JOVIAL_DEV_ENV_DETECT_FUNCS}" "\${JOVIAL_PROMPT_ORDER[*]}"
    print -r -- "\${JOVIAL_PROMPT_PRIORITY[*]}"
  `, '0;15')).toEqual(["light  %B%F{50}as  you're →", '%F{65} %F{65}', '0 user path', 'path user'])
})

test('templates accept adjacent references and literal dollar signs', () => {
  const option = options.find(option => option.key === 'JOVIAL_AFFIXES[host.prefix]')!
  const value = '$ ${JOVIAL_PALETTE[conj.]}${(%):-%n}@${(%):-%m}${sgr_reset}$'
  expect(validateOption(option, value)).toBeUndefined()
  expect(generateConfig({ [option.key]: value })).toContain(`${option.key}='${value}'`)
})

test('the share limit includes palette references hidden by the text editor', () => {
  const option = options.find(option => option.key === 'JOVIAL_AFFIXES[host.prefix]')!
  const value = '${JOVIAL_PALETTE[normal]}'.padEnd(128, 'x')
  expect(validateOption(option, value)).toBeUndefined()
  expect(validateOption(option, value + 'x')).toBeTruthy()
})

test('configuration cannot introduce extra statements or execute arbitrary expansions', () => {
  const invalid: [string, string][] = [
    ['JOVIAL_AFFIXES[host.prefix]', '$(date)'],
    ['JOVIAL_AFFIXES[user.suffix]', '${JOVIAL_PALETTE[$(date)]}'],
    ['JOVIAL_AFFIXES[user.suffix]', '${JOVIAL_PALETTE[unknown]}'],
    ['JOVIAL_AFFIXES[host.prefix]', '${sgr_${JOVIAL_PALETTE[normal]}reset}'],
    ['JOVIAL_AFFIXES[user.prefix]', '$${sgr_reset}'],
    ['JOVIAL_PALETTE[normal]', '%B<%jov:host%>'],
    ['JOVIAL_AFFIXES[username]', '"; date; "'],
    ['JOVIAL_AFFIXES[user.prefix]', '`date`'],
    ['JOVIAL_SYMBOL[arrow]', 'x\nfoo'],
    ['JOVIAL_THEME_MODE', 'dark; ls'],
    ['JOVIAL_PROMPT_PRIORITY', 'user user'],
    ['JOVIAL_DEV_ENV_DETECT_FUNCS', 'date'],
  ]
  for (const [key, value] of invalid) {
    expect(validateOption(options.find(option => option.key === key)!, value)).toBeTruthy()
    if (key === 'JOVIAL_THEME_MODE') expect(generateConfig({ [key]: value })).toEqual(generateConfig({}))
    else expect(() => generateConfig({ [key]: value })).toThrow()
  }
  expect(generateConfig({ 'other command': 'ignored' })).toEqual(generateConfig({}))
})

test('a reordered export places the Terraform workspace before the Python environment', async () => {
  const settings = {
    JOVIAL_DEV_ENV_DETECT_FUNCS: '@jov.prompt-terraform-version @jov.prompt-python-version',
    'JOVIAL_AFFIXES[venv.prefix]': ' [',
    'JOVIAL_AFFIXES[venv.suffix]': ']',
    'JOVIAL_PALETTE[venv]': '%F{86}',
  }
  expect(await runTheme(`
    cd /
    unset CONDA_DEFAULT_ENV TF_DATA_DIR
    export TF_WORKSPACE=staging VIRTUAL_ENV=/project/.venv
    ${generateConfig(settings)}
    @jov.prompt-prepare
    print -r -- "\${jovial_parts[venv]}"
  `, '0;15')).toEqual([' [%F{86}staging, .venv]'])
})
