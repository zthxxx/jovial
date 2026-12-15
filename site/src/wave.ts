// A static field of terminal-sized dots follows the fold of the two-line prompt.
export function drawWave() {
  const canvas = document.querySelector<HTMLCanvasElement>('#wave')!
  const ctx = canvas.getContext('2d')!
  const paint = () => {
    const { width, height } = canvas.getBoundingClientRect()
    if (!width || !height) return
    const ratio = Math.min(devicePixelRatio, 2)
    canvas.width = width * ratio
    canvas.height = height * ratio
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    const light = document.documentElement.dataset.theme === 'light'
    const ink = ctx.createLinearGradient(0, 0, width, height * .35)
    ink.addColorStop(0, light ? '#16838e' : '#5090ff')
    ink.addColorStop(.48, light ? '#006e93' : '#5de6ff')
    ink.addColorStop(.78, light ? '#00765b' : '#6df2c1')
    ink.addColorStop(1, light ? '#79982e' : '#cefa82')
    ctx.fillStyle = ink
    const columns = Math.round(width / 6)
    const lines = Math.round(height / 9)
    for (let row = 0; row < lines; row++) {
      const v = row / (lines - 1)
      const depth = Math.sin(Math.PI * v)
      ctx.beginPath()
      for (let col = 0; col <= columns; col++) {
        const u = col / columns
        const sweep = Math.sin(2 * Math.PI * (u - .09 + v * .24))
        const twist = Math.sin(Math.PI * (u * 3 - v * .7))
        const x = width * u
        const y = height * (.48 + sweep * .21 + (v - .5) * (.58 + .18 * twist) + .06 * twist)
        const radius = (.52 + depth * .89) * Math.min(1, height / 290)
        ctx.moveTo(x + radius, y)
        ctx.arc(x, y, radius, 0, Math.PI * 2)
      }
      ctx.globalAlpha = .16 + depth * .72
      ctx.fill()
    }
  }
  new ResizeObserver(paint).observe(canvas)
  new MutationObserver(paint).observe(document.documentElement, { attributeFilter: ['data-theme'] })
}
