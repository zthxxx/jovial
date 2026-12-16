import { expect, test } from 'bun:test'
import { groups, generateConfig } from './options.ts'
import { normalizeOrders, PromptOrder } from './order.ts'

const lists = groups.flatMap(group => group.options).filter(option => option.kind === 'list')
const order = lists.find(o => o.key === 'JOVIAL_PROMPT_ORDER')!
const priority = lists.find(o => o.key === 'JOVIAL_PROMPT_PRIORITY')!
const runtime = lists.find(o => o.key === 'JOVIAL_DEV_ENV_DETECT_FUNCS')!

test('a single prompt list filters its counterpart without changing its relative order', () => {
  const input = { [order.key]: 'user path git-info', JOVIAL_THEME_MODE: 'dark' }
  const normalized = normalizeOrders(input)
  expect(normalized).toEqual({ ...input, [priority.key]: 'path git-info user' })
  expect(generateConfig(normalized)).toBe([
    '# Before loading Jovial',
    'JOVIAL_THEME_MODE=dark',
    '',
    '# After loading Jovial',
    'JOVIAL_PROMPT_ORDER=( user path git-info )',
    'JOVIAL_PROMPT_PRIORITY=( path git-info user )',
  ].join('\n'))
  expect(normalizeOrders({ [priority.key]: 'path host user' })).toEqual({
    [order.key]: 'host user path', [priority.key]: 'path host user',
  })
  expect(normalizeOrders({ [priority.key]: priority.initial })).toEqual({})
})

test('conflicting lists keep only common items, with stable positions after reimport', () => {
  const input = { [order.key]: 'path host user', [priority.key]: 'user path git-info', [runtime.key]: '' }
  const normalized = normalizeOrders(input)
  expect(normalized).toEqual({ [order.key]: 'path user', [priority.key]: 'user path', [runtime.key]: '' })
  expect(normalizeOrders(normalized)).toEqual(normalized)
  const state = new PromptOrder(normalized)
  expect(state.active(runtime)).toEqual([])
  state.toggle('host')
  expect(state.active(order)).toEqual(['host', 'path', 'user'])
  expect(state.active(priority)).toEqual(['user', 'path', 'host'])
  state.move(priority, 2, 0)
  state.toggle('git-info')
  expect(state.active(priority)).toEqual(['host', 'git-info', 'user', 'path'])
  state.reset(order)
  expect(state.active(order).join(' ')).toBe(order.initial)
  expect(state.active(runtime)).toEqual([])
})

test('empty prompt lists do not hide runtime choices or discard their custom order', () => {
  const subset = '@jov.prompt-python-version @jov.prompt-node-version'
  const normalized = normalizeOrders({ [order.key]: '', [runtime.key]: subset })
  expect(normalized).toEqual({ [order.key]: '', [priority.key]: '', [runtime.key]: subset })
  expect(generateConfig(normalized)).toContain('JOVIAL_DEV_ENV_DETECT_FUNCS=( ' + subset + ' )')
  const state = new PromptOrder(normalized)
  state.toggle('@jov.prompt-golang-version')
  expect(state.active(runtime)).toEqual(['@jov.prompt-python-version', '@jov.prompt-golang-version', '@jov.prompt-node-version'])
  expect(state.active(order)).toEqual([])
})

test('hidden prompt parts take no space, independent orders survive hiding and reordering', () => {
  const state = new PromptOrder()
  state.toggle('user')
  state.move(order, 0, 2)
  expect(state.active(order)).toEqual(['path', 'dev-env', 'host', 'git-info'])
  expect(state.active(priority)).toEqual(['path', 'git-info', 'host', 'dev-env'])
  state.move(priority, 1, 0)
  state.toggle('user')
  expect(state.active(order)).toEqual(['path', 'user', 'dev-env', 'host', 'git-info'])
  expect(state.active(priority)).toEqual(['git-info', 'path', 'user', 'host', 'dev-env'])
})

test('all hidden, individual restore and reset keep the generated arrays in sync', () => {
  const state = new PromptOrder()
  const config = () => generateConfig(Object.fromEntries(lists.map(o => [o.key, state.active(o).join(' ')])))
  for (const item of [...state.items(order), ...state.items(runtime)]) state.toggle(item)
  for (const list of lists) expect(config()).toContain(list.key + '=()')
  state.toggle('path')
  expect(state.active(priority)).toEqual(['path'])
  state.reset(priority)
  expect(config()).toBe('# After loading Jovial\nJOVIAL_DEV_ENV_DETECT_FUNCS=()')
  state.reset(runtime)
  expect(config()).toBe(generateConfig({}))
})
