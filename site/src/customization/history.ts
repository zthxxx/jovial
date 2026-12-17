import type { Values } from './options.ts'

export function sameValues(a: Values, b: Values) {
  const keys = Object.keys(a)
  return keys.length === Object.keys(b).length && keys.every(key => a[key] === b[key])
}

// Store only the overrides. A dialog drag or a continuous typing burst is one edit.
export class EditHistory {
  private snapshots: Values[] = [{}]
  private index = 0
  private group?: object
  private time = 0

  get current() { return this.snapshots[this.index]! }
  get canUndo() { return this.index > 0 }
  get canRedo() { return this.index < this.snapshots.length - 1 }

  load(values: Values) {
    this.snapshots = [{ ...values }]
    this.index = 0
    this.stopGrouping()
  }

  stopGrouping() { this.group = undefined }

  record(values: Values, group?: object, now = performance.now()) {
    if (sameValues(values, this.current)) return false
    this.snapshots.length = this.index + 1
    if (group && group === this.group && now - this.time < 700) {
      this.snapshots[this.index] = { ...values }
      if (sameValues(this.snapshots[this.index - 1]!, values)) {
        this.snapshots.pop()
        this.index--
        this.stopGrouping()
        return true
      }
    } else {
      this.snapshots.push({ ...values })
      if (this.snapshots.length > 101) this.snapshots.shift()
      else this.index++
    }
    this.group = group
    this.time = now
    return true
  }

  step(direction: -1 | 1) {
    if (direction === -1 ? !this.canUndo : !this.canRedo) return false
    this.stopGrouping()
    this.index += direction
    return true
  }
}
