import './showcase.css'

export function setupShowcase() {
  const viewer = document.querySelector<HTMLDialogElement>('#viewer')!
  const stage = viewer.querySelector<HTMLElement>('.viewer-stage')!
  const preview = stage.querySelector('img')!
  const swap = viewer.querySelector<HTMLButtonElement>('#switch-frame')!
  const plus = viewer.querySelector<HTMLButtonElement>('#zoom-in')!
  const minus = viewer.querySelector<HTMLButtonElement>('#zoom-out')!
  let frames: HTMLImageElement[] = []
  let index = 0
  let scale = 1

  function zoom(next: number) {
    const center = (stage.scrollLeft + stage.clientWidth / 2) / scale
    scale = Math.max(1, Math.min(3, next))
    preview.style.width = `${scale * 100}%`
    stage.scrollLeft = center * scale - stage.clientWidth / 2
    minus.disabled = scale === 1
    plus.disabled = scale === 3
  }

  function showFrame() {
    const frame = frames[index]!
    preview.src = frame.dataset.src!
    preview.alt = frame.alt
  }

  // Native lazy loading starts several screens ahead, competing with the boot bundles.
  const near = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue
      near.unobserve(entry.target)
      for (const img of entry.target.querySelectorAll('img')) {
        img.src = img.dataset.src!
      }
    }
  }, { rootMargin: '80px' })
  for (const example of document.querySelectorAll<HTMLButtonElement>('.example')) {
    near.observe(example)
    example.addEventListener('click', () => {
      frames = Array.from(example.querySelectorAll('img'))
      index = frames.length === 2 && Number(getComputedStyle(frames[1]!).opacity) >= .5 ? 1 : 0
      swap.hidden = frames.length === 1
      showFrame()
      viewer.showModal()
      zoom(1)
      stage.scrollTop = 0
    })
  }
  swap.onclick = () => { index = 1 - index; showFrame() }
  plus.onclick = () => zoom(scale + .5)
  minus.onclick = () => zoom(scale - .5)
  viewer.querySelector<HTMLButtonElement>('#close-viewer')!.onclick = () => viewer.close()
  viewer.addEventListener('click', event => {
    if (event.target === viewer || event.target === preview) viewer.close()
  })
  viewer.addEventListener('keydown', event => {
    if (event.key === '+' || event.key === '=') zoom(scale + .5)
    else if (event.key === '-') zoom(scale - .5)
  })
}
