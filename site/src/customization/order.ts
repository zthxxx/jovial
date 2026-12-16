import { groups, validateOption, type Option, type Values } from './options.ts'

const lists = groups.flatMap(group => group.options).filter(option => option.kind === 'list')

const grip = '<svg aria-hidden="true" viewBox="0 0 16 20" stroke="currentColor" stroke-linecap="round" stroke-width="2.8"><path d="M5 4h0m6 0h0M5 10h0m6 0h0M5 16h0m6 0h0"/></svg>'
const eye = '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M2 12Q6 4.5 12 4.5T22 12Q18 19.5 12 19.5T2 12Z"/><circle cx="12" cy="12" r="3.2"/></svg>'
const eyeOff = '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M3 3l18 18M9 5q1.5-.5 3-.5 6 0 10 7.5-1 2-3 4M6 7Q3 9 2 12q4 7.5 10 7.5 3 0 5-1.5M9 9a4 4 0 0 0 6 6"/></svg>'

function tool(name: string, icon: string) {
  const button = document.createElement('button')
  button.type = 'button'
  button.title = name
  button.setAttribute('aria-label', name)
  button.innerHTML = icon
  return button
}

// Keep the pointer captured by the stationary grid. Only commit the new order
// on release, so crossing several items starts just one new preview shell.
function drag(start: PointerEvent, item: HTMLElement, commit: (index: number) => void) {
  const grid = item.parentElement!
  if (!start.isPrimary || start.button !== 0 || grid.hasAttribute('data-dragging')) return
  const items = Array.from(grid.children) as HTMLElement[]
  const slots = items.map(node => node.getBoundingClientRect())
  const from = items.indexOf(item)
  const origin = slots[from]!
  let to = from
  let placeholder = origin
  const listeners = new AbortController()
  const { signal } = listeners
  grid.setPointerCapture(start.pointerId)
  grid.setAttribute('data-dragging', '')
  item.classList.add('dragging')

  function finish(accept: boolean) {
    listeners.abort()
    grid.releasePointerCapture(start.pointerId)
    grid.removeAttribute('data-dragging')
    item.classList.remove('dragging')
    for (const node of items) node.style.removeProperty('order')
    item.style.removeProperty('translate')
    if (accept && from !== to) commit(to)
  }

  grid.addEventListener('pointermove', event => {
    if (event.pointerId !== start.pointerId) return
    const dx = event.clientX - start.clientX
    const dy = event.clientY - start.clientY
    let nearest = Infinity
    let target = from
    for (const [index, slot] of slots.entries()) {
      const distance = Math.hypot(origin.x + dx - slot.x, origin.y + dy - slot.y)
      if (distance < nearest) {
        target = index
        nearest = distance
      }
    }
    if (target !== to) {
      to = target
      // Tags have different widths. Let flexbox place them, including row wraps.
      const sorted = items.filter(node => node !== item)
      sorted.splice(to, 0, item)
      const before = sorted.map(node => node.getBoundingClientRect())
      item.style.removeProperty('translate')
      sorted.forEach((node, i) => { node.style.order = String(i) })
      placeholder = item.getBoundingClientRect()
      sorted.forEach((node, i) => {
        if (node === item) return
        const next = node.getBoundingClientRect()
        const x = before[i]!.x - next.x
        const y = before[i]!.y - next.y
        if (x || y) node.animate([{ translate: x + 'px ' + y + 'px' }, { translate: 'none' }], { duration: 130, easing: 'ease-out' })
      })
    }
    item.style.translate = (origin.x + dx - placeholder.x) + 'px ' + (origin.y + dy - placeholder.y) + 'px'
  }, { signal })
  grid.addEventListener('pointerup', event => {
    if (event.pointerId === start.pointerId) finish(true)
  }, { signal })
  grid.addEventListener('lostpointercapture', event => {
    if (event.pointerId === start.pointerId) finish(false)
  }, { signal })
  window.addEventListener('keydown', event => {
    if (event.key === 'Escape') finish(false)
  }, { signal })
}

export class PromptOrder {
  // @jovial-prompt budgets space by priority, then prints in prompt order.
  // Both lists must omit hidden parts, but their sort orders are independent.
  private hidden = new Set<string>()
  private orders = new Map<Option, string[]>()

  constructor(initial: Values = {}) {
    const imported = new Map<Option, string[]>()
    for (const option of lists) {
      const value = initial[option.key]
      if (value === undefined || validateOption(option, value)) continue
      const items = value ? value.split(' ') : []
      imported.set(option, items)
      for (const key of this.items(option)) {
        if (!items.includes(key)) this.hidden.add(key)
      }
    }
    // A pasted list has no record of hidden positions. Restore those slots
    // from each list's defaults after resolving shared visibility.
    for (const [option, items] of imported) {
      this.place(option, items.filter(key => !this.hidden.has(key)))
    }
  }

  items(option: Option) {
    return this.orders.get(option) ?? option.initial.split(' ')
  }

  active(option: Option) {
    return this.items(option).filter(key => !this.hidden.has(key))
  }

  toggle(key: string) {
    if (!this.hidden.delete(key)) this.hidden.add(key)
  }

  move(option: Option, from: number, to: number) {
    const active = this.active(option)
    active.splice(to, 0, ...active.splice(from, 1))
    this.place(option, active)
  }

  private place(option: Option, active: string[]) {
    // Keep hidden slots so showing a part restores its place in each list.
    this.orders.set(option, this.items(option).map(key => this.hidden.has(key) ? key : active.shift()!))
  }

  reset(option: Option) {
    this.orders.delete(option)
    for (const key of this.items(option)) this.hidden.delete(key)
  }
}

export function normalizeOrders(values: Values): Record<string, string> {
  const result = { ...values }
  const state = new PromptOrder(values)
  for (const option of lists) {
    const value = state.active(option).join(' ')
    if (value === option.initial) delete result[option.key]
    else result[option.key] = value
  }
  return result
}

function handleFor(item: HTMLElement, label: string, index: number, count: number, move: (to: number) => void) {
  const handle = tool('Reorder ' + label, grip)
  handle.className = 'grip'
  handle.disabled = count < 2
  handle.setAttribute('aria-keyshortcuts', 'ArrowLeft ArrowRight Home End')
  handle.onpointerdown = event => drag(event, item, move)
  handle.onkeydown = event => {
    const target = event.key === 'ArrowLeft' ? index - 1 : event.key === 'ArrowRight' ? index + 1
      : event.key === 'Home' ? 0 : event.key === 'End' ? count - 1 : undefined
    if (target === undefined) return
    event.preventDefault()
    if (target >= 0 && target < count && target !== index) move(target)
  }
  return handle
}

export function orderFields(options: readonly Option[], change: (edits: Map<Option, string>) => void, initial: Values = {}) {
  const state = new PromptOrder(initial)
  const rows = options.map(option => {
    const field = document.createElement('div')
    field.className = 'ordered-list'
    field.dataset.search = [option.label, option.key, ...option.choices!.map(item => item.label)].join(' ')
    field.setAttribute('role', 'group')
    field.setAttribute('aria-label', option.label)
    const title = document.createElement('div')
    title.className = 'field-heading'
    title.textContent = option.label
    const reset = tool('Reset ' + option.label, '↺')
    reset.onclick = () => {
      state.reset(option)
      refresh()
      field.querySelector<HTMLElement>('.grip')?.focus({ preventScroll: true })
    }
    title.append(reset)
    const track = document.createElement('div')
    track.className = 'order-items'
    const visible = document.createElement('div')
    const muted = document.createElement('div')
    muted.className = 'muted-items'
    track.append(visible, muted)
    field.append(title, track)

    function render() {
      const active = state.active(option)
      const value = active.join(' ')
      reset.hidden = value === option.initial
      visible.replaceChildren()
      muted.replaceChildren()
      for (const key of state.items(option)) {
        const label = option.choices!.find(item => item.value === key)!.label
        const item = document.createElement('div')
        item.className = 'order-item'
        item.dataset.part = key
        const index = active.indexOf(key)
        const off = index < 0
        const toggle = tool((off ? 'Show ' : 'Hide ') + label, off ? eyeOff : eye)
        toggle.className = 'visibility'
        toggle.onclick = () => {
          state.toggle(key)
          refresh()
          const next = track.querySelector<HTMLElement>('[data-part="' + key + '"] .visibility')!
          next.focus({ preventScroll: true })
          next.scrollIntoView({ block: 'nearest' })
        }
        if (!off) {
          item.append(handleFor(item, label, index, active.length, to => {
            state.move(option, index, to)
            refresh()
            visible.querySelectorAll<HTMLElement>('.grip')[to]!.focus({ preventScroll: true })
          }))
        }
        item.append(label, toggle)
        const container = off ? muted : visible
        container.append(item)
      }
      muted.hidden = !muted.childElementCount
      return value
    }
    render()
    return { field, option, render }
  })

  function refresh() {
    change(new Map(rows.map(({ option, render }) => [option, render()])))
  }
  return rows.map(row => row.field)
}
