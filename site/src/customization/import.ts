import { groups, validateOption } from './options.ts'
import { configEnd, configStart } from './export.ts'

export interface ConfigImport {
  values: Record<string, string>
  recognized: number
  skipped: { line: number, reason: string }[]
}

const options = new Map(groups.flatMap(group => group.options.map(option => [option.key, option] as const)))
const assignment = /^(?:export[ \t]+)?(JOVIAL_[A-Z_]+(?:\[[\w.-]+\])?)=(.*)$/su
const end = /^(?:[ \t]+(?:#.*)?)?$/s

// Parse a literal word, including the adjacent quoted pieces emitted by
// options.ts for apostrophes. No expansion, command execution or shell parser.
function word(line: string, start: number) {
  let value = ''
  let i = start
  while (i < line.length && !/[ \t)]/.test(line[i]!)) {
    const c = line[i++]!
    if (c === "'" || c === '"') {
      const close = line.indexOf(c, i)
      if (close < 0) return
      const part = line.slice(i, close)
      value += c === '"' ? part.replaceAll('\\$', '$') : part
      i = close + 1
    } else if (c === '\\') {
      if (i === line.length) return
      value += line[i++]!
    } else {
      if (/[;&|<>(`$]/.test(c)) return
      value += c
    }
  }
  return { value, next: i }
}

function scalar(rhs: string) {
  const parsed = word(rhs, 0)
  if (parsed && end.test(rhs.slice(parsed.next))) return parsed.value
}

function list(lines: string[], row: number, rhs: string) {
  if (!rhs.startsWith('(')) return
  const items: string[] = []
  let line = rhs
  let i = 1
  while (true) {
    while (i < line.length && /[ \t]/.test(line[i]!)) i++
    if (i === line.length || line[i] === '#') {
      if (++row === lines.length) return
      line = lines[row]!
      i = 0
    } else if (line[i] === ')') {
      if (end.test(line.slice(i + 1))) return { value: items.join(' '), row }
      return
    } else {
      const parsed = word(line, i)
      if (!parsed?.value || /\s/.test(parsed.value)) return
      items.push(parsed.value)
      i = parsed.next
    }
  }
}

// An assignment-looking line in a here-document or an unfinished quote is
// data. Stop at ambiguous boundaries rather than importing it as code.
function spansLines(line: string) {
  const rest = line.replace(/'[^']*'|"[^"]*"|`[^`]*`|\\.|(?:^|[ \t])#.*/gs, '')
  return /['"`]|<<|\\$/.test(rest)
}

function parseLines(lines: string[], offset: number, result: ConfigImport) {
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!.trimStart()
    if (!line || line.startsWith('#')) continue
    const number = offset + i + 1
    const match = assignment.exec(line)
    const option = match && options.get(match[1]!)
    if (spansLines(line)) {
      result.skipped.push({ line: number, reason: 'Unsupported multiline expression. Skipped the rest of the snippet.' })
      break
    }
    if (!option) {
      result.skipped.push({ line: number, reason: 'Not a supported Jovial setting.' })
      continue
    }
    const rhs = match[2]!
    let value: string | undefined
    if (option.kind === 'list') {
      const parsed = list(lines, i, rhs)
      if (parsed) {
        value = parsed.value
        i = parsed.row
      }
    } else {
      value = scalar(rhs)
    }
    if (value === undefined) {
      result.skipped.push({ line: number, reason: option.kind === 'list'
        ? 'Expected a list in parentheses.' : 'Expected a single literal value.' })
      continue
    }
    const error = validateOption(option, value)
    if (error) {
      result.skipped.push({ line: number, reason: error })
      continue
    }
    result.values[option.key] = value
    result.recognized++
  }
}

export function parseConfig(text: string): ConfigImport {
  const result: ConfigImport = { values: {}, recognized: 0, skipped: [] }
  const lines = text.split(/\r?\n/)
  let marked = false
  let start: number | undefined
  // A complete .zshrc may contain separate blocks on either side of the loader.
  // Slice each one so even an unfinished list cannot consume the next block.
  for (const [i, raw] of lines.entries()) {
    const line = raw.trim()
    if (line !== configStart && line !== configEnd) continue
    marked = true
    if (line === configStart) {
      if (start !== undefined) result.skipped.push({ line: start + 1, reason: 'Missing Jovial end marker.' })
      start = i
    } else if (start === undefined) {
      result.skipped.push({ line: i + 1, reason: 'Missing Jovial begin marker.' })
    } else {
      parseLines(lines.slice(start + 1, i), start + 1, result)
      start = undefined
    }
  }
  if (start !== undefined) result.skipped.push({ line: start + 1, reason: 'Missing Jovial end marker.' })
  if (!marked) parseLines(lines, 0, result)
  return result
}
