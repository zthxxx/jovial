import { expect, test } from 'bun:test'
import { groups, generateConfig } from './options.ts'
import { PromptOrder } from './order.ts'

const lists = groups.flatMap(group => group.options).filter(option => option.kind === 'list')
const order = lists.find(o => o.key === 'JOVIAL_PROMPT_ORDER')!
const priority = lists.find(o => o.key === 'JOVIAL_PROMPT_PRIORITY')!
const runtime = lists.find(o => o.key === 'JOVIAL_DEV_ENV_DETECT_FUNCS')!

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
