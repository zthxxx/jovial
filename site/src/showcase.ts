import './showcase.css'

export function setupShowcase() {
  const viewer = document.querySelector<HTMLDialogElement>('#viewer')!
  const stage = viewer.querySelector<HTMLElement>('.viewer-stage')!
  const preview = stage.querySelector('img')!
  const swap = viewer.querySelector<HTMLButtonElement>('#switch-frame')!
  const plus = viewer.querySelector<HTMLButtonElement>('#zoom-in')!
  const minus = viewer.querySelector<HTMLButtonElement>('#zoom-out')!
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let origin: HTMLButtonElement
  let frames: HTMLImageElement[] = []
  let index = 0
  let scale = 1
  let zoomFrame = 0
  let motion: Animation | undefined

  function zoom(next: number, instant = false) {
    cancelAnimationFrame(zoomFrame)
    scale = Math.max(1, Math.min(3, next))
    minus.disabled = scale === 1
    plus.disabled = scale === 3
    const from = preview.offsetWidth / stage.clientWidth
    const center = (stage.scrollLeft + stage.clientWidth / 2) / from
    const started = performance.now()
    const draw = (at: number) => {
      const t = instant || reduced.matches ? 1 : Math.min(1, Math.max(0, (at - started) / 180))
      const value = scale + (from - scale) * (1 - t) ** 3
      preview.style.width = `${value * 100}%`
      stage.scrollLeft = center * value - stage.clientWidth / 2
      if (t < 1) zoomFrame = requestAnimationFrame(draw)
    }
    draw(started)
  }

  function showFrame() {
    const frame = frames[index]!
    preview.src = frame.dataset.src!
    preview.alt = frame.alt
  }

  // The dialog is in the top layer. Match its image to the thumbnail in viewport coordinates.
  function thumbnailTransform() {
    const thumb = origin.getBoundingClientRect()
    const target = stage.getBoundingClientRect()
    const x = thumb.left + thumb.width / 2 - target.left - target.width / 2
    const y = thumb.top + thumb.height / 2 - target.top - target.height / 2
    const matrix = new DOMMatrix(getComputedStyle(origin).transform)
    const width = origin.offsetWidth * Math.hypot(matrix.a, matrix.b)
    return `translate(${x}px, ${y}px) rotate(${Math.atan2(matrix.b, matrix.a)}rad) scale(${width / target.width}, ${width / 3 / target.height})`
  }

  function close() {
    if (viewer.classList.contains('closing')) return
    cancelAnimationFrame(zoomFrame)
    viewer.classList.add('closing')
    if (reduced.matches) return viewer.close()
    const current = getComputedStyle(stage).transform
    motion?.cancel()
    motion = stage.animate(
      [{ transform: current }, { transform: thumbnailTransform(), opacity: .3 }],
      { duration: 220, easing: 'cubic-bezier(.4,0,.2,1)' },
    )
    motion.onfinish = () => viewer.close()
  }

  // Native lazy loading starts several screens ahead, competing with the boot bundles.
  const near = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue
      near.unobserve(entry.target)
      const images = Array.from(entry.target.querySelectorAll('img'))
      for (const img of images) img.src = img.dataset.src!
      // Reveal both frames together so a slow second image cannot flash its alt text.
      void Promise.allSettled(images.map(img => img.decode())).then(() => {
        entry.target.classList.add('loaded')
      })
    }
  }, { rootMargin: '80px' })
  for (const example of document.querySelectorAll<HTMLButtonElement>('.example')) {
    near.observe(example)
    example.addEventListener('click', () => {
      origin = example
      frames = Array.from(example.querySelectorAll('img'))
      index = frames.length === 2 && Number(getComputedStyle(frames[1]!).opacity) >= .5 ? 1 : 0
      swap.hidden = frames.length === 1
      showFrame()
      viewer.classList.remove('closing')
      viewer.showModal()
      // On a phone the fitted preview is as small as the thumbnail. Start at the prompt's left edge.
      zoom(stage.clientWidth < 560 ? 2 : 1, true)
      stage.scrollTo(0, 0)
      if (!reduced.matches) {
        motion = stage.animate(
          [{ transform: thumbnailTransform() }, { transform: 'none' }],
          { duration: 280, easing: 'cubic-bezier(.2,.75,.2,1)' },
        )
      }
    })
  }
  swap.onclick = () => {
    index = 1 - index
    showFrame()
    if (!reduced.matches) preview.animate([{ opacity: .45 }, { opacity: 1 }], { duration: 180 })
  }
  plus.onclick = () => zoom(scale + .5)
  minus.onclick = () => zoom(scale - .5)
  viewer.querySelector<HTMLButtonElement>('#close-viewer')!.onclick = close
  viewer.addEventListener('click', event => {
    if (event.target === viewer || event.target === preview) close()
  })
  viewer.addEventListener('cancel', event => {
    event.preventDefault()
    close()
  })
  viewer.addEventListener('keydown', event => {
    if (event.ctrlKey || event.metaKey || event.altKey) return
    if (event.key === '+' || event.key === '=') zoom(scale + .5)
    else if (event.key === '-') zoom(scale - .5)
  })
}
