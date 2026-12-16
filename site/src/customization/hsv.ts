export interface HSV {
  hue: number
  saturation: number
  value: number
}

export function fromHex(hex: string, previousHue = 0): HSV {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number]
  const value = Math.max(r, g, b)
  const delta = value - Math.min(r, g, b)
  // Grays have no hue. Keep the last one when the user moves back into color.
  if (!delta) return { hue: previousHue, saturation: 0, value }
  const sector = value === r ? (g - b) / delta
    : value === g ? (b - r) / delta + 2 : (r - g) / delta + 4
  return { hue: (sector + 6) % 6 * 60, saturation: delta / value, value }
}

export function toHex({ hue, saturation, value }: HSV) {
  const channel = (offset: number) => {
    const k = (offset + hue / 60) % 6
    const component = value * (1 - saturation * Math.max(0, Math.min(k, 4 - k, 1)))
    return Math.round(component * 255).toString(16).padStart(2, '0')
  }
  return '#' + channel(5) + channel(3) + channel(1)
}
