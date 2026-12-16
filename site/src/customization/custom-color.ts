import { fromHex, toHex } from './hsv.ts'
import './custom-color.css'

const clamp = (n: number) => Math.max(0, Math.min(1, n))

export function customColor(initial: string, change: (hex: string) => void) {
  const panel = document.createElement('section')
  panel.className = 'custom-color'
  panel.innerHTML = `
    <strong>Custom color</strong>
    <div class="color-plane" role="slider" tabindex="0" aria-label="Saturation and brightness"
      aria-description="Left and right adjust saturation. Up and down adjust brightness.">
      <i></i>
    </div>
    <input type="range" aria-label="Hue" min="0" max="360" step="1">
    <label class="custom-hex">HEX
      <input type="text" spellcheck="false" autocomplete="off" maxlength="7" aria-label="Hex color">
      <i></i>
    </label>
    <div class="custom-rgb">
      <label>R<input type="number" aria-label="Red" min="0" max="255"></label>
      <label>G<input type="number" aria-label="Green" min="0" max="255"></label>
      <label>B<input type="number" aria-label="Blue" min="0" max="255"></label>
    </div>`
  const plane = panel.querySelector<HTMLElement>('.color-plane')!
  const hue = panel.querySelector<HTMLInputElement>('[type=range]')!
  const hex = panel.querySelector<HTMLInputElement>('[type=text]')!
  const rgb = [...panel.querySelectorAll<HTMLInputElement>('[type=number]')]
  let hsv = fromHex(initial)

  function paint(editing?: HTMLInputElement) {
    const color = toHex(hsv)
    const x = Math.round(hsv.saturation * 100)
    const y = Math.round(hsv.value * 100)
    panel.style.setProperty('--custom-color', color)
    plane.style.setProperty('--hue', String(hsv.hue))
    plane.style.setProperty('--x', x + '%')
    plane.style.setProperty('--y', (100 - y) + '%')
    plane.setAttribute('aria-valuenow', String(x))
    plane.setAttribute('aria-valuetext', x + '% saturation, ' + y + '% brightness')
    hue.value = String(hsv.hue)
    if (editing !== hex) hex.value = color.toUpperCase()
    rgb.forEach((input, i) => {
      if (input !== editing) input.value = String(parseInt(color.slice(1 + i * 2, 3 + i * 2), 16))
    })
    return color
  }

  function pick(event: PointerEvent) {
    const box = plane.getBoundingClientRect()
    hsv.saturation = clamp((event.clientX - box.left) / box.width)
    hsv.value = 1 - clamp((event.clientY - box.top) / box.height)
    change(paint())
  }
  plane.onpointerdown = event => {
    if (!event.isPrimary || event.button !== 0) return
    plane.setPointerCapture(event.pointerId)
    pick(event)
  }
  plane.onpointermove = event => {
    if (plane.hasPointerCapture(event.pointerId)) pick(event)
  }
  plane.onkeydown = event => {
    const step = event.shiftKey ? .1 : .01
    switch (event.key) {
      case 'ArrowLeft': hsv.saturation = clamp(hsv.saturation - step); break
      case 'ArrowRight': hsv.saturation = clamp(hsv.saturation + step); break
      case 'ArrowUp': hsv.value = clamp(hsv.value + step); break
      case 'ArrowDown': hsv.value = clamp(hsv.value - step); break
      default: return
    }
    event.preventDefault()
    change(paint())
  }
  hue.oninput = () => {
    hsv.hue = hue.valueAsNumber
    change(paint())
  }
  hex.oninput = () => {
    if (!/^#?[\da-f]{6}$/i.test(hex.value)) return
    hsv = fromHex('#' + hex.value.replace(/^#/, ''), hsv.hue)
    change(paint(hex))
  }
  for (const input of rgb) {
    input.oninput = () => {
      if (!input.value || !input.validity.valid) return
      hsv = fromHex('#' + rgb.map(field => field.valueAsNumber.toString(16).padStart(2, '0')).join(''), hsv.hue)
      change(paint(input))
    }
  }
  for (const input of [hex, ...rgb]) {
    input.onfocus = () => input.select()
    input.onblur = () => paint()
    input.onkeydown = event => { if (event.key === 'Enter') input.blur() }
  }
  paint()
  return panel
}
