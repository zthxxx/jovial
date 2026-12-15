// Adapted from zshireki@3edccd8 (MIT), https://github.com/zthxxx/zshireki/tree/3edccd8/site/src/runtime
import type { DiskBase } from 'unkernel/web'
import { BaseDisk, CowDisk } from 'unkernel/web'
import type { DiskManifest, PackedImage } from './manifest.ts'

export const BOOT_PREFETCH_CONCURRENCY = 6
export const BACKGROUND_CONCURRENCY = 2

const CACHED_CHUNKS = 32
const PREFETCH_CHUNKS = 2

export type ChunkLoader = (file: string, priority?: 'low') => Promise<Uint8Array>
export type FetchReason = 'need' | 'ahead' | 'background'
export type FileFetcher = (file: string, reason: FetchReason) => Promise<Uint8Array<ArrayBuffer>>

export class ChunkedDiskBase implements DiskBase {
  readonly size: number
  readonly identity: string
  readonly #chunkSize: number
  readonly #chunks: Record<string, string>
  readonly #load: ChunkLoader
  readonly #cache = new Map<number, Promise<Uint8Array>>()
  readonly #queued = new Map<number, () => void>()
  readonly #unread = new Set<number>()
  readonly #manifest: PackedImage
  readonly #bundled = new Map<number, number>()
  #bundle: Promise<Uint8Array> | undefined

  constructor(manifest: PackedImage, load: ChunkLoader, identity = `chunked:${manifest.size}`) {
    this.size = manifest.size
    this.identity = identity
    this.#chunkSize = manifest.chunkSize
    this.#chunks = manifest.chunks
    this.#load = load
    this.#manifest = manifest
    let rank = 0
    for (const [first, count] of manifest.bootBundle?.runs ?? []) {
      for (let block = first; block < first + count; block++)
        this.#bundled.set(block, rank++ * manifest.bootBundle!.blockSize)
    }
  }

  async prefetchBoot(concurrency: number): Promise<void> {
    if (this.#bundled.size) {
      try {
        await this.#loadBundle()
        return
      }
      catch {
        // Fallback to chunk fetches if the boot bundle failed.
      }
    }
    await this.prefetch(this.#manifest.boot ?? [], concurrency)
  }

  async prefetch(indices: readonly number[], concurrency: number): Promise<void> {
    const queue: number[] = []
    for (const index of new Set(indices)) {
      const file = this.#chunks[index]
      if (!file || this.#cache.has(index))
        continue
      let start!: () => void
      const started = new Promise<void>(resolve => start = resolve)
      this.#queued.set(index, () => {
        this.#queued.delete(index)
        start()
      })
      this.#unread.add(index)
      this.#remember(index, started.then(() => this.#load(file, 'low')))
      queue.push(index)
    }

    let next = 0
    const lane = async (): Promise<void> => {
      while (next < queue.length) {
        const index = queue[next++]!
        this.#queued.get(index)?.()
        await this.#cache.get(index)?.catch(() => {})
      }
    }
    await Promise.all(Array.from({ length: Math.max(1, concurrency) }, lane))
  }

  async read(offset: number, length: number): Promise<Uint8Array> {
    const bundled = this.#readBundle(offset, length)
    if (bundled) {
      try {
        return await bundled
      }
      catch {
        // Fallback to chunk reads if the boot bundle failed.
      }
    }
    const out = new Uint8Array(length)
    const first = Math.floor(offset / this.#chunkSize)
    const last = Math.floor((offset + length - 1) / this.#chunkSize)
    const reads: Promise<void>[] = []
    for (let index = first; index <= last; index++) {
      const chunk = this.#chunk(index)
      if (!chunk)
        continue
      const chunkStart = index * this.#chunkSize
      const start = Math.max(offset, chunkStart)
      const end = Math.min(offset + length, chunkStart + this.#chunkSize)
      reads.push(chunk.then(bytes => out.set(bytes.subarray(start - chunkStart, end - chunkStart), start - offset)))
    }
    await Promise.all(reads)
    return out
  }

  #chunk(index: number, prefetch = true): Promise<Uint8Array> | undefined {
    const file = this.#chunks[index]
    if (!file)
      return undefined

    const cached = this.#cache.get(index)
    if (cached) {
      this.#queued.get(index)?.()
      this.#unread.delete(index)
      this.#cache.delete(index)
      this.#cache.set(index, cached)
      return cached
    }

    const loading = this.#load(file)
    this.#remember(index, loading)
    if (prefetch) {
      for (let next = index + 1; next <= index + PREFETCH_CHUNKS; next++) {
        if (!this.#cache.has(next))
          this.#chunk(next, false)?.catch(() => {})
      }
    }
    return loading
  }

  #readBundle(offset: number, length: number): Promise<Uint8Array> | undefined {
    const blockSize = this.#manifest.bootBundle?.blockSize
    if (!blockSize || !this.#bundled.size || length <= 0)
      return undefined
    const first = Math.floor(offset / blockSize)
    const last = Math.floor((offset + length - 1) / blockSize)
    for (let block = first; block <= last; block++) {
      if (!this.#bundled.has(block))
        return undefined
    }
    return this.#loadBundle().then((bundle) => {
      const out = new Uint8Array(length)
      for (let block = first; block <= last; block++) {
        const start = Math.max(offset, block * blockSize)
        const end = Math.min(offset + length, (block + 1) * blockSize)
        const at = this.#bundled.get(block)! + start - block * blockSize
        out.set(bundle.subarray(at, at + end - start), start - offset)
      }
      return out
    })
  }

  #loadBundle(): Promise<Uint8Array> {
    const file = this.#manifest.bootBundle?.file
    if (!file)
      return Promise.reject(new Error('no boot bundle'))
    this.#bundle ??= this.#load(file, 'low').catch((error: unknown) => {
      this.#bundled.clear()
      throw error
    })
    return this.#bundle
  }

  #remember(index: number, loading: Promise<Uint8Array>): void {
    loading.catch(() => {
      if (this.#cache.get(index) !== loading)
        return
      this.#cache.delete(index)
      this.#unread.delete(index)
    })
    this.#cache.set(index, loading)
    for (const [oldest] of this.#cache) {
      if (this.#cache.size - this.#unread.size <= CACHED_CHUNKS)
        break
      if (!this.#unread.has(oldest))
        this.#cache.delete(oldest)
    }
  }
}

export async function decodeChunk(bytes: Uint8Array<ArrayBuffer>): Promise<Uint8Array> {
  if (bytes[0] !== 0x1F || bytes[1] !== 0x8B)
    return bytes
  const gunzipped = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
  return new Uint8Array(await new Response(gunzipped).arrayBuffer())
}

export class ImageFiles {
  readonly #fetch: FileFetcher
  readonly #files = new Map<string, Promise<Uint8Array<ArrayBuffer>>>()

  constructor(fetchFile: FileFetcher) {
    this.#fetch = fetchFile
  }

  published(file: string, priority?: 'low'): Promise<Uint8Array<ArrayBuffer>> {
    return this.#get(file, priority ? 'ahead' : 'need')
  }

  async downloadAll(files: readonly string[], concurrency: number): Promise<void> {
    const queue = [...new Set(files)]
    let next = 0
    const lane = async (): Promise<void> => {
      while (next < queue.length)
        await this.#get(queue[next++]!, 'background').catch(() => {})
    }
    await Promise.all(Array.from({ length: Math.max(1, concurrency) }, lane))
  }

  #get(file: string, reason: FetchReason): Promise<Uint8Array<ArrayBuffer>> {
    let fetching = this.#files.get(file)
    if (!fetching) {
      const started = this.#fetch(file, reason)
      started.catch(() => {
        if (this.#files.get(file) === started)
          this.#files.delete(file)
      })
      this.#files.set(file, started)
      fetching = started
    }
    return fetching
  }
}

export interface ImageDisks {
  disk: CowDisk
  distro: BaseDisk
  bootData: Promise<void>
}

export function openImageDisks(manifest: DiskManifest, load: ChunkLoader): ImageDisks {
  const data = new ChunkedDiskBase(manifest, load, `${manifest.format}:${manifest.inputHash}`)
  const distro = new ChunkedDiskBase(manifest.distro, load, `distro:${manifest.distro.sha256}`)
  const bootData = Promise.all([
    data.prefetchBoot(BOOT_PREFETCH_CONCURRENCY),
    distro.prefetchBoot(BOOT_PREFETCH_CONCURRENCY),
  ]).then(() => {}, () => {})
  return { disk: new CowDisk(data), distro: new BaseDisk(distro), bootData }
}

export function imageChunkFiles(manifest: DiskManifest): string[] {
  return [manifest.distro, manifest].flatMap(image =>
    Object.entries(image.chunks)
      .sort(([a], [b]) => Number(a) - Number(b))
      .map(([, file]) => file),
  )
}
