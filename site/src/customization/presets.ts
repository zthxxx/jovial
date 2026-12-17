import { groups, type Values } from './options.ts'

export interface Preset {
  id: string
  name: string
  description: string
  values: Values
}

type Pair = readonly [dark: number, light: number]

interface Palette {
  path: Pair
  host: Pair
  user: Pair
  userBadge?: number
  git: Pair
  typing: Pair
  normal: Pair
  muted: Pair
  success: Pair
  error: Pair
  runtime: Pair
  elapsed: Pair
}

function paint(colors: Palette) {
  const values: Record<string, string> = {}
  function color(key: string, [dark, light]: Pair, bold = false, background?: number) {
    const style = (bold ? '%B' : '') + (background === undefined ? '' : '%K{' + background + '}')
    values['JOVIAL_PALETTE_DARK[' + key + ']'] = style + '%F{' + dark + '}'
    values['JOVIAL_PALETTE_LIGHT[' + key + ']'] = style + '%F{' + light + '}'
  }
  color('path', colors.path, true)
  color('host', colors.host)
  color('user', colors.user, colors.userBadge !== undefined, colors.userBadge)
  color('root', colors.error, true)
  color('git', colors.git)
  color('success', colors.success)
  color('error', colors.error)
  color('venv', colors.runtime)
  color('time', colors.muted)
  color('elapsed', colors.elapsed)
  color('exit.mark', colors.muted)
  color('exit.code', colors.error, true)
  color('conj.', colors.muted)
  color('typing', colors.typing, true)
  color('normal', colors.normal)
  for (const language of ['node', 'golang', 'python', 'php']) color('dev-env.' + language, colors.runtime)
  return values
}

const defaults = new Map(groups.flatMap(group => group.options.map(o => [o.key, o.initial] as const)))

function overrides(colors: Palette, options: Values): Values {
  const settings = { ...paint(colors), ...options }
  return Object.fromEntries(Object.entries(settings).filter(([key, value]) => value !== defaults.get(key)))
}

function preset(id: string, name: string, description: string, colors: Palette, options: Values): Preset {
  const values = overrides(colors, options)
  return { id, name, description, values }
}

export const presets: readonly Preset[] = [
  { id: 'jovial', name: 'Jovial', description: 'The original two-line prompt with playful Git faces.', values: {} },
  preset('matcha', 'Matcha', 'Leaf greens, a short clock and just the path, branch and runtime.', {
    path: [157, 22], host: [151, 23], user: [194, 58], git: [186, 58], typing: [79, 23],
    normal: [108, 242], muted: [248, 241], success: [114, 22], error: [210, 124],
    runtime: [115, 23], elapsed: [222, 94],
  }, {
    JOVIAL_PROMPT_ORDER: 'path git-info dev-env',
    JOVIAL_PROMPT_PRIORITY: 'path git-info dev-env',
    'JOVIAL_SYMBOL[arrow]': '❯',
    'JOVIAL_SYMBOL[arrow.git-clean]': '❯',
    'JOVIAL_SYMBOL[arrow.git-dirty]': '❯',
    'JOVIAL_SYMBOL[git.clean]': '●',
    'JOVIAL_SYMBOL[git.dirty]': '+',
    'JOVIAL_AFFIXES[git-info.prefix]': ' ${JOVIAL_PALETTE[conj.]}· ',
    'JOVIAL_AFFIXES[git-info.suffix]': ' ',
    'JOVIAL_AFFIXES[current-time.dynamic]': '%H:%M',
  }),
  preset('sakura', 'Sakura', 'Rose petals, lilac accents and a compact username beside your path.', {
    path: [218, 125], host: [182, 95], user: [183, 90], git: [217, 95], typing: [211, 161],
    normal: [175, 96], muted: [181, 241], success: [115, 23], error: [204, 124],
    runtime: [225, 91], elapsed: [223, 94],
  }, {
    JOVIAL_PROMPT_ORDER: 'user path dev-env git-info',
    JOVIAL_PROMPT_PRIORITY: 'path git-info user dev-env',
    'JOVIAL_AFFIXES[user.suffix]': ' ${JOVIAL_PALETTE[conj.]}·',
    'JOVIAL_AFFIXES[git-info.prefix]': ' ${JOVIAL_PALETTE[normal]}(',
    'JOVIAL_AFFIXES[current-time.dynamic]': '%I:%M %p',
    'JOVIAL_SYMBOL[arrow]': '❖',
    'JOVIAL_SYMBOL[arrow.git-clean]': '❖',
    'JOVIAL_SYMBOL[arrow.git-dirty]': '❖',
    'JOVIAL_SYMBOL[git.clean]': '◇',
    'JOVIAL_SYMBOL[git.dirty]': '◆',
  }),
  preset('cyberpunk', 'Cyberpunk', 'A neon yellow nameplate, electric cyan paths and a red double chevron.', {
    path: [51, 23], host: [87, 23], user: [232, 232], userBadge: 226, git: [253, 238], typing: [203, 124],
    normal: [250, 240], muted: [203, 124], success: [48, 22], error: [203, 124],
    runtime: [222, 94], elapsed: [226, 94],
  }, {
    JOVIAL_PROMPT_ORDER: 'user path git-info dev-env',
    JOVIAL_PROMPT_PRIORITY: 'path git-info user dev-env',
    'JOVIAL_AFFIXES[user.prefix]': '${JOVIAL_PALETTE[user]} ',
    'JOVIAL_AFFIXES[user.suffix]': ' %k ',
    'JOVIAL_AFFIXES[path.prefix]': '',
    'JOVIAL_AFFIXES[git-info.prefix]': ' ${JOVIAL_PALETTE[conj.]}// ',
    'JOVIAL_AFFIXES[git-info.suffix]': ' ',
    'JOVIAL_AFFIXES[current-time.dynamic]': '%H:%M',
    'JOVIAL_PALETTE_DARK[root]': '%B%K{226}%F{88}',
    'JOVIAL_PALETTE_LIGHT[root]': '%B%K{226}%F{88}',
    'JOVIAL_PALETTE_DARK[time]': '%F{248}',
    'JOVIAL_PALETTE_LIGHT[time]': '%F{241}',
    'JOVIAL_SYMBOL[corner.top]': '',
    'JOVIAL_SYMBOL[corner.bottom]': '',
    'JOVIAL_SYMBOL[arrow]': '❯❯',
    'JOVIAL_SYMBOL[arrow.git-clean]': '❯❯',
    'JOVIAL_SYMBOL[arrow.git-dirty]': '❯❯',
    'JOVIAL_SYMBOL[git.clean]': '✓',
    'JOVIAL_SYMBOL[git.dirty]': '!',
  }),
  preset('iris', 'Iris', 'Warm sand and espresso, with a single chevron and no connecting lines.', {
    path: [222, 94], host: [187, 239], user: [223, 95], git: [216, 95], typing: [220, 52],
    normal: [230, 235], muted: [249, 241], success: [149, 22], error: [210, 124],
    runtime: [150, 58], elapsed: [180, 94],
  }, {
    JOVIAL_PROMPT_ORDER: 'path git-info dev-env host',
    JOVIAL_PROMPT_PRIORITY: 'path git-info dev-env host',
    'JOVIAL_AFFIXES[host.prefix]': ' ${JOVIAL_PALETTE[conj.]}· ',
    'JOVIAL_AFFIXES[host.suffix]': '',
    'JOVIAL_AFFIXES[current-time.dynamic]': '%H:%M',
    'JOVIAL_AFFIXES[git-info.prefix]': ' ${JOVIAL_PALETTE[conj.]}:: ',
    'JOVIAL_AFFIXES[git-info.suffix]': ' ',
    'JOVIAL_AFFIXES[path.prefix]': '',
    'JOVIAL_SYMBOL[corner.top]': '',
    'JOVIAL_SYMBOL[corner.bottom]': '',
    'JOVIAL_SYMBOL[arrow]': '❯',
    'JOVIAL_SYMBOL[arrow.git-clean]': '❯',
    'JOVIAL_SYMBOL[arrow.git-dirty]': '❯',
  }),
]

// Dictionary entry 3 belongs to existing Ember links.
export const legacyEmber = overrides({
  path: [215, 94], host: [217, 95], user: [209, 124], git: [222, 58], typing: [208, 124],
  normal: [180, 95], muted: [249, 241], success: [150, 22], error: [210, 160],
  runtime: [223, 94], elapsed: [221, 94],
}, {
  JOVIAL_PROMPT_ORDER: 'user host path git-info dev-env',
  'JOVIAL_AFFIXES[host.prefix]': '${JOVIAL_PALETTE[conj.]}@',
  'JOVIAL_AFFIXES[host.suffix]': '',
  'JOVIAL_AFFIXES[user.suffix]': '',
  'JOVIAL_AFFIXES[git-info.prefix]': ' ${JOVIAL_PALETTE[normal]}[',
  'JOVIAL_AFFIXES[git-info.suffix]': '${JOVIAL_PALETTE[normal]}]',
  'JOVIAL_SYMBOL[corner.top]': '┏━',
  'JOVIAL_SYMBOL[corner.bottom]': '┗━',
  'JOVIAL_SYMBOL[arrow]': '❯❯',
  'JOVIAL_SYMBOL[arrow.git-clean]': '❯❯',
  'JOVIAL_SYMBOL[arrow.git-dirty]': '❯❯',
  'JOVIAL_SYMBOL[git.clean]': '●',
  'JOVIAL_SYMBOL[git.dirty]': '!',
})

// Shared links using dictionary entry 4 must still reproduce the original Iris.
export const legacyIris = overrides({
  path: [183, 55], host: [147, 61], user: [189, 60], git: [153, 25], typing: [141, 92],
  normal: [146, 60], muted: [249, 242], success: [122, 23], error: [211, 125],
  runtime: [219, 90], elapsed: [189, 61],
}, {
  JOVIAL_PROMPT_ORDER: 'path git-info dev-env host',
  JOVIAL_PROMPT_PRIORITY: 'path git-info dev-env host',
  'JOVIAL_AFFIXES[host.prefix]': ' ${JOVIAL_PALETTE[conj.]}· ',
  'JOVIAL_AFFIXES[host.suffix]': '',
  'JOVIAL_AFFIXES[current-time.dynamic]': '%H:%M',
  'JOVIAL_AFFIXES[git-info.prefix]': ' ${JOVIAL_PALETTE[conj.]}:: ',
  'JOVIAL_AFFIXES[git-info.suffix]': ' ',
  'JOVIAL_SYMBOL[corner.top]': '╔═',
  'JOVIAL_SYMBOL[corner.bottom]': '╚═',
  'JOVIAL_SYMBOL[arrow]': 'λ',
  'JOVIAL_SYMBOL[arrow.git-clean]': 'λ',
  'JOVIAL_SYMBOL[arrow.git-dirty]': 'λ',
  'JOVIAL_SYMBOL[git.clean]': '●',
  'JOVIAL_SYMBOL[git.dirty]': '±',
})
