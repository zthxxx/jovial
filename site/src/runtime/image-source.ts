import { BACKGROUND_CONCURRENCY, ImageFiles, imageChunkFiles } from './disk.ts'
import { MANIFEST_FORMAT, type DiskManifest } from './manifest.ts'

export interface ImageSource {
  manifest: DiskManifest
  files: ImageFiles
  downloadRest(): Promise<void>
}

declare const __UNKERNEL_VERSION__: string
declare const __MANIFEST_PATH__: string
export const priority = import.meta.env.PROD ? 'low' : 'auto'
export const manifestUrl = new URL(import.meta.env.BASE_URL + __MANIFEST_PATH__, location.href)

// The kernel worker requests individual disk blocks. Fetch on the page so preload
// responses, foreground reads and idle downloads all share one copy of each file.
// https://github.com/zthxxx/zshireki/blob/3edccd8/site/src/runtime/image-source.ts
export async function openImageSource(
  signal: AbortSignal,
  progress: (loaded: number, total: number, done: boolean) => void,
): Promise<ImageSource> {
  const response = await fetch(manifestUrl, { signal, priority })
  if (!response.ok) throw new Error(`Cannot load the terminal image (HTTP ${response.status}).`)
  const manifest: DiskManifest = await response.json()
  if (manifest.format !== MANIFEST_FORMAT || manifest.unkernel !== __UNKERNEL_VERSION__) {
    throw new Error('The terminal image has changed. Reload the page to get the new version.')
  }

  const bundles = new Set([manifest, manifest.distro].flatMap(image => image.bootBundle ? [image.bootBundle.file] : []))
  const totals = new Map<string, number>()
  let loaded = 0
  const files = new ImageFiles(async (file, reason) => {
    signal.throwIfAborted()
    const download = new AbortController()
    const watchdog = () => setTimeout(() => download.abort(new Error('Disk download stalled.')), 60_000)
    let timeout = watchdog()
    try {
      const part = await fetch(new URL(file, manifestUrl), {
        signal: AbortSignal.any([signal, download.signal]),
        priority: reason === 'need' ? 'auto' : priority,
      })
      if (!part.ok || !part.body) throw new Error(`Cannot load ${file} (HTTP ${part.status}).`)
      const counted = bundles.has(file)
      if (counted) totals.set(file, part.headers.has('content-encoding') ? 0 : Number(part.headers.get('content-length')))
      const bytes = part.body.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({
        transform(chunk, controller) {
          clearTimeout(timeout)
          timeout = watchdog()
          if (counted) {
            loaded += chunk.byteLength
            const sizes = [...totals.values()]
            const total = sizes.length === bundles.size && sizes.every(Boolean) ? sizes.reduce((a, b) => a + b, 0) : 0
            progress(loaded, total, false)
          }
          controller.enqueue(chunk)
        },
      }))
      return new Uint8Array(await new Response(bytes).arrayBuffer())
    } finally {
      clearTimeout(timeout)
    }
  })
  // Kick off the two bundles while the worker script is still loading.
  for (const file of bundles) {
    void files.published(file, 'low').catch(() => {})
  }
  return {
    manifest,
    files,
    downloadRest: () => files.downloadAll(imageChunkFiles(manifest), BACKGROUND_CONCURRENCY),
  }
}
