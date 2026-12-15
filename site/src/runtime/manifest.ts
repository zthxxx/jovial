export const MANIFEST_FORMAT = 'jovial/disk@1'
export const CHUNK_SIZE = 1 << 20
export const BOOT_BLOCK_SIZE = 16 << 10

export interface BootBundle {
  file: string
  blockSize: number
  runs: Array<[number, number]>
}

export interface PackedImage {
  size: number
  chunkSize: number
  encoding: 'gzip'
  chunks: Record<string, string>
  boot?: number[]
  bootBundle?: BootBundle
  stats: {
    nonZeroChunks: number
    uniqueChunks: number
    rawBytes: number
    compressedBytes: number
  }
}

export interface DistroImage extends PackedImage {
  name: string
  image: string
  sha256: string
}

export interface DiskManifest extends PackedImage {
  format: typeof MANIFEST_FORMAT
  label: 'kwdata'
  sourceRevision: string
  builtAt: string
  tools: Record<string, string>
  plugins: { repository: string, revision: string, sha256?: string }[]
  defaults: { hostname: string, user: string, cwd: string, shell: string }
  shell: { mode: string, highlighting: boolean, suggestions: boolean, completionCache: string }
  projects: { name: string, branch: string, venv?: string }[]
  unkernel: string
  inputHash: string
  distro: DistroImage
}
