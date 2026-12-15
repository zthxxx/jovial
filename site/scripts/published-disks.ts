import type { DiskBase } from 'unkernel/node'
import type { DiskManifest, PackedImage } from '../src/runtime/manifest.ts'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { gunzipSync } from 'node:zlib'
import { BaseDisk, CowDisk } from 'unkernel/node'

// Trace the same published chunks an offline guest reads, including sparse zero-filled ranges.
// https://github.com/zthxxx/zshireki/blob/3edccd8c5941da0093ff0304e0c22722c1bd6b52/site/image/vm/trace-boot.ts
class TracedImage implements DiskBase {
  readonly size: number
  readonly identity: string
  readonly order: number[] = []
  readonly reads: Array<[number, number]> = []
  readonly #directory: string
  readonly #image: PackedImage
  readonly #loaded = new Map<number, Uint8Array>()

  constructor(directory: string, image: PackedImage, identity: string) {
    this.#directory = directory
    this.#image = image
    this.size = image.size
    this.identity = identity
  }

  async read(offset: number, length: number): Promise<Uint8Array> {
    this.reads.push([offset, length])
    const { chunkSize, chunks } = this.#image
    const out = new Uint8Array(length)
    for (let at = offset; at < offset + length;) {
      const index = Math.floor(at / chunkSize)
      if (chunks[index] && !this.order.includes(index))
        this.order.push(index)
      const start = at - index * chunkSize
      const count = Math.min(chunkSize - start, offset + length - at)
      out.set((await this.#chunk(index)).subarray(start, start + count), at - offset)
      at += count
    }
    return out
  }

  async #chunk(index: number): Promise<Uint8Array> {
    let bytes = this.#loaded.get(index)
    if (!bytes) {
      const file = this.#image.chunks[index]
      bytes = file
        ? new Uint8Array(gunzipSync(await readFile(join(this.#directory, file))))
        : new Uint8Array(this.#image.chunkSize)
      this.#loaded.set(index, bytes)
    }
    return bytes
  }
}

export async function publishedDisks(site: string, trace = false) {
  const dir = join(site, 'public/runtime')
  const manifestPath = join(trace ? join(site, '.cache') : dir, 'manifest.json')
  const manifest: DiskManifest = JSON.parse(await readFile(manifestPath, 'utf8'))
  const data = new TracedImage(dir, manifest, `jovial:${manifest.inputHash}`)
  const distro = new TracedImage(dir, manifest.distro, `distro:${manifest.distro.sha256}`)
  return {
    disks: [new CowDisk(data)],
    distro: new BaseDisk(distro),
    trace: () => ({
      data: { boot: data.order, reads: data.reads },
      distro: { boot: distro.order, reads: distro.reads },
    }),
  }
}
