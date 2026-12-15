// Adapted from zshireki@3edccd8 (MIT), https://github.com/zthxxx/zshireki/tree/3edccd8/site/src/runtime
// Registers public/coi-sw.js on static hosts that do not send COOP/COEP headers (e.g. GitHub Pages)
// so unkernel can unlock SharedArrayBuffer and boot 4-CPU SMP in a Web Worker.
// Localhost origins are excluded so local dev/preview servers never pollute shared loopback ports;
// Vite dev and preview send COOP/COEP directly via response headers.
(() => {
  if (typeof WebAssembly !== 'object' || typeof WebAssembly.Suspending !== 'function' || typeof WebAssembly.promising !== 'function')
    return

  const key = 'jovial:isolation-reload'
  if (window.crossOriginIsolated) {
    try {
      sessionStorage.removeItem(key)
    }
    catch {}
    return
  }

  const host = location.hostname
  if (host === 'localhost' || host === '127.0.0.1' || host === '[::1]')
    return
  if (!('serviceWorker' in navigator))
    return

  const base = __BASE__
  const script = new URL(`${base}coi-sw.js`, location.href).href
  const scope = new URL(base, location.href).href
  let mayReload = false
  try {
    mayReload = sessionStorage.getItem(key) === null
  }
  catch {}

  const reloadOnce = () => {
    try {
      sessionStorage.setItem(key, String(Date.now()))
    }
    catch {
      return
    }
    location.reload()
  }

  navigator.serviceWorker.register(script, { scope, updateViaCache: 'none' })
    .then((registration) => {
      if (!mayReload)
        return
      const worker = registration.installing || registration.waiting || registration.active
      if (!worker)
        return
      if (worker.state === 'activated')
        return reloadOnce()
      worker.addEventListener('statechange', () => {
        if (worker.state === 'activated')
          reloadOnce()
      })
    })
    .catch(() => {})
})()
