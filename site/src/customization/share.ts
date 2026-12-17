import { groups, validateOption, type Values } from './options.ts'

const anchor = '#customization'
const prefix = anchor + '/1.'
const options = new Map(groups.flatMap(group => group.options.map(option => [option.key, option] as const)))

// V1 IDs must survive UI reordering and changes to presets. Append new IDs
// after the final palette. Changing existing IDs requires a new version.
const colors = 'path host user root git success error venv time elapsed exit.mark exit.code conj. typing normal dev-env.node dev-env.golang dev-env.python dev-env.php'
const fields = (name: string, ids: string) => ids.split(' ').map(id => 'JOVIAL_' + name + '[' + id + ']')
const keys = [
  'JOVIAL_THEME_MODE', 'JOVIAL_PROMPT_ORDER', 'JOVIAL_PROMPT_PRIORITY', 'JOVIAL_DEV_ENV_DETECT_FUNCS',
  ...fields('SYMBOL', 'corner.top corner.bottom arrow arrow.git-clean arrow.git-dirty git.clean git.dirty'),
  ...fields('AFFIXES', 'hostname username current-dir current-time.dynamic'),
  ...'host user path git-info dev-env venv exec-elapsed exit-code current-time'.split(' ').flatMap(part =>
    fields('AFFIXES', part + '.prefix ' + part + '.suffix')),
  ...fields('PALETTE_DARK', colors),
  ...fields('PALETTE_LIGHT', colors),
  ...fields('PALETTE', colors),
]

// A field can contain up to 128 UTF-16 units (at most three UTF-8 bytes per
// unit). Limit the expanded stream as well as the input from an untrusted URL.
const maxLength = 128
const maxBytes = keys.length * (3 * maxLength + 2)
const invalid = () => new Error('Invalid or unsupported Jovial share link.')

function check(key: string, value: string) {
  const option = options.get(key)
  if (!option || typeof value !== 'string' || value.length > maxLength || validateOption(option, value)) throw invalid()
  return option
}

// These common fragments have stable one-byte codes in v1. Their control
// characters cannot occur in validated input, including user-supplied Unicode.
const tokens = [
  '${JOVIAL_PALETTE[normal]}', '${JOVIAL_PALETTE[conj.]}', '${JOVIAL_PALETTE[',
  '%B%F{', '%F{', 'host', 'user', 'path', 'git-info', 'dev-env', '@jov.prompt-', '-version',
]

function pack(value: string) {
  for (const [i, token] of tokens.entries()) value = value.replaceAll(token, String.fromCharCode(i + 1))
  return value
}

function unpack(value: string) {
  return value.replace(/[\x01-\x1f]/g, code => tokens[code.charCodeAt(0) - 1] ?? code)
}

function base64url(bytes: Uint8Array) {
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
}

export async function encodeShare(values: Values): Promise<string> {
  const records: string[] = []
  let previous = -1
  for (const key of Object.keys(values)) if (!keys.includes(key)) throw invalid()
  for (const [id, key] of keys.entries()) {
    const value = values[key]
    if (value === undefined || value === check(key, value).initial) continue
    // Delta-coded IDs make neighboring palette keys compress identically.
    records.push(String.fromCharCode(id - previous) + pack(value))
    previous = id
  }
  if (!records.length) return anchor
  // The zlib wrapper includes a checksum to detect damaged or truncated links.
  // Compression Streams Standard, deflate (RFC 1950): https://compression.spec.whatwg.org/#supported-formats
  const data = new Blob([records.join('\0')]).stream().pipeThrough(new CompressionStream('deflate'))
  return prefix + base64url(new Uint8Array(await new Response(data).arrayBuffer()))
}

async function inflate(token: string) {
  if (!token || token.length > Math.ceil((maxBytes + 128) * 4 / 3) || /[^\w-]/.test(token)) throw invalid()
  const encoded = atob(token.replaceAll('-', '+').replaceAll('_', '/'))
  const bytes = Uint8Array.from(encoded, c => c.charCodeAt(0))
  if (base64url(bytes) !== token) throw invalid()
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'))
  const reader = stream.getReader()
  const buffer = new Uint8Array(maxBytes)
  let offset = 0
  while (true) {
    const { value, done } = await reader.read()
    if (done) break
    if (offset + value.byteLength > maxBytes) {
      await reader.cancel()
      throw invalid()
    }
    buffer.set(value, offset)
    offset += value.byteLength
  }
  return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(buffer.subarray(0, offset))
}

export async function decodeShare(hash: string): Promise<Record<string, string> | undefined> {
  if (!hash.startsWith(anchor + '/')) return
  if (!hash.startsWith(prefix)) throw invalid()
  const raw = await inflate(hash.slice(prefix.length)).catch(() => { throw invalid() })
  const values: Record<string, string> = {}
  let id = -1
  for (const record of raw.split('\0')) {
    if (!record) throw invalid()
    id += record.charCodeAt(0)
    const key = keys[id]
    if (!key) throw invalid()
    const value = unpack(record.slice(1))
    if (value !== check(key, value).initial) values[key] = value
  }
  return values
}
