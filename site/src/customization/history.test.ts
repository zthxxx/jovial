import { expect, test } from 'bun:test'
import { EditHistory } from './history.ts'

test('a new editor or shared link starts with no local history', () => {
  const history = new EditHistory()
  expect(history.step(-1)).toBe(false)
  history.record({ a: 'first' })
  history.load({ b: 'shared' })
  expect(history.canUndo || history.canRedo).toBe(false)
  history.record({ b: 'edited' })
  expect(history.step(-1)).toBe(true)
  expect(history.current).toEqual({ b: 'shared' })
})

test('batched edits, reset, redo and branching preserve independent snapshots', () => {
  const history = new EditHistory()
  const preset = { a: 'A', b: 'B' }
  history.record(preset)
  preset.a = 'new'
  expect(history.record({ b: 'B', a: 'A' })).toBe(false)
  history.record({})
  history.step(-1)
  expect(history.current).toEqual({ a: 'A', b: 'B' })
  history.step(1)
  expect(history.current).toEqual({})
  history.step(-1)
  history.record(preset)
  expect(history.canRedo).toBe(false)
})

test('edits coalesce only within a burst in the same field', () => {
  const history = new EditHistory()
  const input = {}
  history.record({ x: 'a' }, input, 0)
  history.record({ x: 'ab' }, input, 400)
  history.record({ x: 'abc' }, input, 1300)
  history.record({ x: 'abc', y: '1' }, {}, 1310)
  history.step(-1)
  expect(history.current.x).toBe('abc')
  history.step(-1)
  expect(history.current.x).toBe('ab')
  history.step(-1)
  expect(history.canUndo).toBe(false)
  history.record({ x: 'test' }, input)
  history.record({}, input)
  expect(history.canUndo).toBe(false)
  expect(history.canRedo).toBe(false)
})
