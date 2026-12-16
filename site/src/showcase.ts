import './showcase.css'
import { getColorScheme, type ColorScheme } from './theme.ts'

function source(media: HTMLImageElement | HTMLVideoElement, scheme = getColorScheme()) {
  return media.dataset[scheme]!
}

export function setupShowcase() {
  const viewer = document.querySelector<HTMLDialogElement>('#viewer')!
  const stage = viewer.querySelector<HTMLElement>('.viewer-stage')!
  const image = stage.querySelector('img')!
  const replay = stage.querySelector('video')!
  const playback = viewer.querySelector<HTMLButtonElement>('#toggle-replay')!
  const clip = document.querySelector<HTMLVideoElement>('.example video')!
  let preview: HTMLImageElement | HTMLVideoElement = image
  const swap = viewer.querySelector<HTMLButtonElement>('#switch-frame')!
  const plus = viewer.querySelector<HTMLButtonElement>('#zoom-in')!
  const minus = viewer.querySelector<HTMLButtonElement>('#zoom-out')!
  let origin: HTMLButtonElement
  let frames: HTMLImageElement[] = []
  let palette: ColorScheme = getColorScheme()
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
      const t = instant ? 1 : Math.min(1, Math.max(0, (at - started) / 180))
      const value = scale + (from - scale) * (1 - t) ** 3
      preview.style.width = `${value * 100}%`
      stage.scrollLeft = center * value - stage.clientWidth / 2
      if (t < 1) zoomFrame = requestAnimationFrame(draw)
    }
    draw(started)
  }

  function showFrame() {
    const frame = frames[index]!
    image.src = source(frame, palette)
    image.alt = frame.alt
    swap.hidden = frames.length < 2 && !frame.hasAttribute('data-compare')
    swap.textContent = frame.hasAttribute('data-compare')
      ? (palette === 'dark' ? 'View light' : 'View dark')
      : 'Switch view'
  }

  // Both recordings have the same timeline. Keep the Git update at the same point
  // when changing palettes or moving between the thumbnail and the viewer.
  function setRecording(video: HTMLVideoElement, time = video.currentTime) {
    const url = source(clip)
    if (video.getAttribute('src') !== url) {
      video.poster = url.replace(/\.mp4$/, '.png')
      video.src = url
    }
    if (time !== video.currentTime) video.currentTime = time
  }

  let clipVisible = false
  function syncClip() {
    if (!clipVisible || document.hidden || viewer.open) {
      clip.pause()
      return
    }
    setRecording(clip)
    void clip.play().catch(() => {}) // The viewer also offers manual playback.
  }

  new IntersectionObserver(([entry]) => {
    clipVisible = entry!.isIntersecting
    syncClip()
  }, { threshold: .25 }).observe(clip)
  document.addEventListener('visibilitychange', syncClip)

  replay.onplay = () => { playback.textContent = 'Pause' }
  replay.onpause = () => { playback.textContent = 'Play' }
  playback.onclick = () => {
    if (replay.paused) void replay.play()
    else replay.pause()
  }
  viewer.addEventListener('close', () => {
    if (preview === replay) {
      replay.pause()
      clip.currentTime = replay.currentTime
    }
    syncClip()
  })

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
    const current = getComputedStyle(stage).transform
    motion?.cancel()
    motion = stage.animate(
      [{ transform: current }, { transform: thumbnailTransform(), opacity: .3 }],
      { duration: 220, easing: 'cubic-bezier(.4,0,.2,1)' },
    )
    motion.onfinish = () => viewer.close()
  }

  async function loadImages(example: Element) {
    const scheme = getColorScheme()
    const images = Array.from(example.querySelectorAll('img'))
    example.classList.remove('loaded')
    for (const img of images) img.src = source(img, scheme)
    // Hold the width animation until both frames use the new palette.
    await Promise.allSettled(images.map(img => img.decode()))
    if (scheme === getColorScheme()) example.classList.add('loaded')
  }

  // Native lazy loading starts several screens ahead, competing with the boot bundles.
  const loadedExamples = new Set<Element>()
  const near = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue
      near.unobserve(entry.target)
      loadedExamples.add(entry.target)
      void loadImages(entry.target)
    }
  }, { rootMargin: '80px' })

  new MutationObserver(() => {
    for (const example of loadedExamples) void loadImages(example)
    if (clip.src) setRecording(clip)
    syncClip()
    if (!viewer.open) return
    palette = getColorScheme()
    if (preview === image) {
      showFrame()
    } else {
      const playing = !replay.paused
      setRecording(replay)
      if (playing) void replay.play().catch(() => { playback.textContent = 'Play' })
    }
  }).observe(document.documentElement, { attributeFilter: ['data-theme'] })

  for (const example of document.querySelectorAll<HTMLButtonElement>('.example')) {
    if (!example.contains(clip)) near.observe(example)
    example.addEventListener('click', () => {
      origin = example
      palette = getColorScheme()
      frames = Array.from(example.querySelectorAll('img'))
      index = frames.length === 2 && Number(getComputedStyle(frames[1]!).opacity) >= .5 ? 1 : 0
      const isReplay = example.contains(clip)
      preview = isReplay ? replay : image
      image.hidden = isReplay
      replay.hidden = playback.hidden = !isReplay
      if (isReplay) {
        swap.hidden = true
        setRecording(replay, clip.currentTime)
      } else {
        showFrame()
      }
      viewer.classList.remove('closing')
      viewer.showModal()
      syncClip()
      if (isReplay) void replay.play().catch(() => { playback.textContent = 'Play' })
      // On a phone the fitted preview is as small as the thumbnail. Start at the prompt's left edge.
      zoom(stage.clientWidth < 560 ? 2 : 1, true)
      stage.scrollTo(0, 0)
      motion = stage.animate(
        [{ transform: thumbnailTransform() }, { transform: 'none' }],
        { duration: 280, easing: 'cubic-bezier(.2,.75,.2,1)' },
      )
    })
  }
  swap.onclick = () => {
    if (frames.length === 2) index = 1 - index
    else palette = palette === 'dark' ? 'light' : 'dark'
    showFrame()
    preview.animate([{ opacity: .45 }, { opacity: 1 }], { duration: 180 })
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
