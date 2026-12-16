import './ansi-picker.css'
import { customColor } from './custom-color.ts'

export function openAnsiPicker(
  anchor: HTMLButtonElement,
  current: { index: number | undefined, color: string | undefined },
  colors: readonly string[],
  onSelect: (value: string) => void,
): void {
  let selected = current.index
  let custom = current.color
  const dialog = document.createElement('dialog')
  dialog.className = 'ansi-picker'
  dialog.setAttribute('aria-label', 'Terminal and custom colors')
  dialog.innerHTML = `
    <div class="ansi-body">
      <header>
        <strong>Terminal colors</strong>
        <output><i></i><b></b><span></span></output>
        <button type="button" aria-label="Close color picker">×</button>
      </header>
      <div class="color-choices">
        <div class="ansi-colors"></div>
      </div>
    </div>`
  const palette = dialog.querySelector<HTMLElement>('.ansi-colors')!
  const preview = dialog.querySelector('output')!
  const sample = preview.querySelector('i')!
  const number = preview.querySelector('b')!
  const hex = preview.querySelector('span')!
  const cells: HTMLButtonElement[] = []

  function inspect(index = selected) {
    const color = index === undefined ? custom : colors[index]
    preview.hidden = !color
    if (!color) return
    sample.style.background = color
    number.textContent = index === undefined ? '' : String(index)
    hex.textContent = color.toUpperCase()
  }

  function group(label: string, start: number, end: number, columns: number) {
    const section = document.createElement('section')
    section.setAttribute('aria-label', label)
    section.innerHTML = `<div>${label}<span>${start}–${end}</span></div>`
    const grid = document.createElement('div')
    grid.className = 'ansi-grid'
    grid.style.setProperty('--columns', String(columns))
    section.append(grid)
    palette.append(section)
    let block = grid
    for (let index = start; index <= end; index++) {
      // Each red channel level has one 6×6 plane of green and blue.
      if (start === 16 && (index - start) % 36 === 0) {
        block = document.createElement('div')
        grid.append(block)
      }
      const cell = document.createElement('button')
      cell.type = 'button'
      cell.dataset.index = String(index)
      cell.style.backgroundColor = colors[index]!
      cell.setAttribute('aria-label', 'Color ' + index + ' · ' + colors[index])
      cell.setAttribute('aria-pressed', String(index === selected))
      cell.tabIndex = index === (selected ?? 0) ? 0 : -1
      cell.onpointerenter = () => inspect(index)
      cell.onfocus = () => inspect(index)
      cell.onclick = () => {
        dialog.close()
        onSelect(String(index))
      }
      block.append(cell)
      cells.push(cell)
    }
  }

  group('System', 0, 15, 16)
  group('Color cube', 16, 231, 3)
  group('Grayscale', 232, 255, 24)
  palette.onpointerleave = () => inspect()
  palette.onkeydown = event => {
    const target = event.target as HTMLButtonElement
    const index = Number(target.dataset.index)
    if (!Number.isInteger(index)) return
    const next = event.key === 'Home' ? cells[0] : event.key === 'End' ? cells[255]
      : neighbor(target, event.key, cells)
    if (!next) return
    event.preventDefault()
    target.tabIndex = -1
    next.tabIndex = 0
    next.focus()
  }

  dialog.querySelector('header button')!.addEventListener('click', () => dialog.close())
  dialog.querySelector('.color-choices')!.append(customColor(custom ?? '#808080', color => {
    if (color === custom) return
    if (selected !== undefined) cells[selected]!.setAttribute('aria-pressed', 'false')
    selected = undefined
    custom = color
    inspect()
    onSelect(color)
  }))
  dialog.onclick = event => { if (event.target === dialog) dialog.close() }
  function position() {
    const box = anchor.getBoundingClientRect()
    const { offsetWidth: width, offsetHeight: height } = dialog
    const left = box.right + width + 20 <= innerWidth ? box.right + 10
      : box.left >= width + 20 ? box.left - width - 10 : (innerWidth - width) / 2
    dialog.style.left = left + 'px'
    dialog.style.top = Math.max(10, Math.min(innerHeight - height - 10, box.top + (box.height - height) / 2)) + 'px'
  }
  dialog.onclose = () => {
    window.removeEventListener('resize', position)
    dialog.remove()
  }
  document.body.append(dialog)
  dialog.showModal()
  position()
  window.addEventListener('resize', position)
  cells[selected ?? 0]!.focus({ preventScroll: true })
  inspect()
}

// The three sections have different column counts, and the cube wraps on phones.
// Move to the closest cell on the adjacent visual row or column.
function neighbor(from: HTMLElement, key: string, cells: HTMLButtonElement[]) {
  if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(key)) return
  const horizontal = key === 'ArrowLeft' || key === 'ArrowRight'
  const sign = key === 'ArrowRight' || key === 'ArrowDown' ? 1 : -1
  const start = from.getBoundingClientRect()
  let best = Infinity
  let next = from
  for (const cell of cells) {
    const rect = cell.getBoundingClientRect()
    const dx = rect.left - start.left + (rect.width - start.width) / 2
    const dy = rect.top - start.top + (rect.height - start.height) / 2
    if ((horizontal ? dx : dy) * sign < 1 || (horizontal && Math.abs(dy) > 1)) continue
    const distance = Math.hypot(dx, dy)
    if (distance < best) {
      best = distance
      next = cell
    }
  }
  return next
}
