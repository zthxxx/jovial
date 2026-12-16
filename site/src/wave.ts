export function drawWave() {
  const canvas = document.querySelector<HTMLCanvasElement>('#wave')!
  const ctx = canvas.getContext('2d')!
  const field = document.createElement('canvas')
  const dots = field.getContext('2d')!
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let visible = false
  let columns = 0
  let frame = 0
  let lastPaint = 0

  // Rasterize once per size or palette. The animation moves each column of
  // dots as one strip, without rebuilding thousands of arcs on every frame.
  function prepare() {
    const { width, height } = canvas.getBoundingClientRect()
    if (!width || !height) return
    const ratio = Math.min(devicePixelRatio, 2)
    canvas.width = field.width = Math.round(width * ratio)
    canvas.height = Math.round(height * ratio)
    field.height = Math.round(canvas.height * 1.16)
    dots.setTransform(ratio, 0, 0, ratio, 0, (field.height - canvas.height) / 2)
    const light = document.documentElement.dataset.theme === 'light'
    const ink = dots.createLinearGradient(0, 0, width, height * .35)
    ink.addColorStop(0, light ? '#16838e' : '#5090ff')
    ink.addColorStop(.48, light ? '#006e93' : '#5de6ff')
    ink.addColorStop(.78, light ? '#00765b' : '#6df2c1')
    ink.addColorStop(1, light ? '#79982e' : '#cefa82')
    dots.fillStyle = ink
    columns = Math.max(1, Math.round(width / 6))
    const lines = Math.max(2, Math.round(height / 9))
    for (let row = 0; row < lines; row++) {
      const v = row / (lines - 1)
      const depth = Math.sin(Math.PI * v)
      const radius = (.52 + depth * .89) * Math.min(1, height / 290)
      dots.beginPath()
      for (let col = 0; col < columns; col++) {
        const u = (col + .5) / columns
        const sweep = Math.sin(2 * Math.PI * (u - .09 + v * .24))
        const twist = Math.sin(Math.PI * (u * 3 - v * .7))
        const x = width * u
        const y = height * (.48 + sweep * .21 + (v - .5) * (.58 + .18 * twist) + .06 * twist)
        dots.moveTo(x + radius, y)
        dots.arc(x, y, radius, 0, Math.PI * 2)
      }
      dots.globalAlpha = .16 + depth * .72
      dots.fill()
    }
    paint(lastPaint)
  }

  function paint(now: number) {
    const { width, height } = canvas
    ctx.clearRect(0, 0, width, height)
    if (reduced.matches) {
      ctx.globalAlpha = 1
      ctx.drawImage(field, 0, (height - field.height) / 2)
      return
    }
    const phase = now * Math.PI / 6000
    for (let i = 0; i < columns; i++) {
      const u = i / columns
      const x = Math.round(u * width)
      const w = Math.round((i + 1) * width / columns) - x
      const breath = Math.sin(phase * 1.5 - u * Math.PI)
      const h = field.height * (1 + .045 * breath)
      const y = (height - h) / 2 + .042 * height * Math.sin(phase - 2 * Math.PI * u)
      ctx.globalAlpha = .91 + .09 * breath
      ctx.drawImage(field, x, 0, w, field.height, x, y, w, h)
    }
  }

  function animate(now: number) {
    if (now - lastPaint >= 1000 / 30 - 1) {
      lastPaint = now
      paint(now)
    }
    frame = requestAnimationFrame(animate)
  }

  function syncMotion() {
    cancelAnimationFrame(frame)
    if (!visible || document.hidden) return
    if (reduced.matches) paint(0)
    else frame = requestAnimationFrame(animate)
  }

  new ResizeObserver(prepare).observe(canvas)
  new MutationObserver(prepare).observe(document.documentElement, { attributeFilter: ['data-theme'] })
  new IntersectionObserver(([entry]) => {
    visible = entry!.isIntersecting
    syncMotion()
  }).observe(canvas)
  reduced.addEventListener('change', syncMotion)
  document.addEventListener('visibilitychange', syncMotion)
}
