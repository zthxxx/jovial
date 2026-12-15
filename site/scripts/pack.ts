// The web disk reader uses 1 MiB chunks and ranks boot reads by their 16 KiB block offsets.
// https://github.com/zthxxx/zshireki/blob/3edccd8c5941da0093ff0304e0c22722c1bd6b52/site/image/pack.ts
import { mkdir, readdir, rename, rm } from 'node:fs/promises'
import { join } from 'node:path'

import { CHUNK_SIZE, BOOT_BLOCK_SIZE, type PackedImage, type BootBundle, type DiskManifest } from '../src/runtime/manifest.ts'

export async function packImage(image: string, outDir: string, dir: string): Promise<PackedImage> {
  const file = Bun.file(image)
  const size = file.size
  const chunkDir = join(outDir, dir)
  await mkdir(chunkDir, { recursive: true })

  const chunks: Record<string, string> = {}
  const written = new Map<string, number>()
  let nonZeroChunks = 0
  let rawBytes = 0

  for (let index = 0; index * CHUNK_SIZE < size; index++) {
    const start = index * CHUNK_SIZE
    const raw = new Uint8Array(await file.slice(start, Math.min(size, start + CHUNK_SIZE)).arrayBuffer())
    if (isZero(raw))
      continue
    nonZeroChunks++
    rawBytes += raw.length

    const name = `${dir}/${new Bun.CryptoHasher('sha256').update(raw).digest('hex').slice(0, 16)}.gz`
    chunks[index] = name
    if (written.has(name))
      continue
    const target = Bun.file(join(outDir, name))
    if (await target.exists()) {
      written.set(name, target.size)
      continue
    }
    const gzip = Bun.gzipSync(raw, { level: 9 })
    await Bun.write(target, gzip)
    written.set(name, gzip.length)
  }

  for (const entry of await readdir(chunkDir)) {
    if (!written.has(`${dir}/${entry}`))
      await rm(join(chunkDir, entry), { recursive: true })
  }

  return {
    size,
    chunkSize: CHUNK_SIZE,
    encoding: 'gzip',
    chunks,
    stats: {
      nonZeroChunks,
      uniqueChunks: written.size,
      rawBytes,
      compressedBytes: [...written.values()].reduce((sum, bytes) => sum + bytes, 0),
    },
  }
}

export async function writeBootBundle(
  outDir: string,
  image: PackedImage,
  reads: Array<[number, number]>,
  dir = 'boot',
  blockSize = BOOT_BLOCK_SIZE,
): Promise<BootBundle> {
  if (image.chunkSize % blockSize !== 0)
    throw new Error(`boot block size ${blockSize} does not divide chunk size ${image.chunkSize}`)

  const blocks = new Set<number>()
  for (const [offset, length] of reads) {
    const end = Math.min(image.size, offset + length)
    for (let block = Math.floor(offset / blockSize); block * blockSize < end; block++)
      blocks.add(block)
  }

  const sorted = [...blocks].sort((a, b) => a - b)
  const runs: Array<[number, number]> = []
  for (const block of sorted) {
    const last = runs.at(-1)
    if (last && last[0] + last[1] === block)
      last[1]++
    else
      runs.push([block, 1])
  }

  const chunks = new Map<number, Uint8Array>()
  const readChunk = async (index: number): Promise<Uint8Array> => {
    let bytes = chunks.get(index)
    if (!bytes) {
      const file = image.chunks[index]
      bytes = file ? Bun.gunzipSync(await Bun.file(join(outDir, file)).bytes()) : new Uint8Array(image.chunkSize)
      chunks.set(index, bytes)
    }
    return bytes
  }

  const raw = new Uint8Array(sorted.length * blockSize)
  for (const [rank, block] of sorted.entries()) {
    const start = block * blockSize
    const index = Math.floor(start / image.chunkSize)
    const within = start - index * image.chunkSize
    raw.set((await readChunk(index)).subarray(within, within + blockSize), rank * blockSize)
  }

  const bootDir = join(outDir, dir)
  await mkdir(bootDir, { recursive: true })
  const file = `${dir}/${new Bun.CryptoHasher('sha256').update(raw).digest('hex').slice(0, 16)}.gz`
  if (!(await Bun.file(join(outDir, file)).exists()))
    await Bun.write(join(outDir, file), Bun.gzipSync(raw, { level: 9 }))

  for (const entry of await readdir(bootDir)) {
    if (`${dir}/${entry}` !== file)
      await rm(join(bootDir, entry), { recursive: true })
  }
  return { file, blockSize, runs }
}

export async function writeManifest(outDir: string, manifest: DiskManifest): Promise<void> {
  const manifestPath = join(outDir, 'manifest.json')
  await Bun.write(`${manifestPath}.tmp`, `${JSON.stringify(manifest, null, 2)}\n`)
  await rename(`${manifestPath}.tmp`, manifestPath)
}

const ZEROS = Buffer.alloc(CHUNK_SIZE)

function isZero(bytes: Uint8Array): boolean {
  return Buffer.from(bytes.buffer, bytes.byteOffset, bytes.length).equals(ZEROS.subarray(0, bytes.length))
}
