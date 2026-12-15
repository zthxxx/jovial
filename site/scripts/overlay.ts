// unkernel@0.3.0-261211-8c60aa6 FileDisk does not implement discard. The build needs
// fstrim to clear deleted APK data before it hashes the published chunks.
// https://github.com/zthxxx/zshireki/blob/3edccd8c5941da0093ff0304e0c22722c1bd6b52/site/image/vm/provision.ts
import { FileDisk, F_DISCARD, F_FLUSH, F_WRITE_ZEROES, type BlockDevice } from 'unkernel/node'

const SLAB = 1 << 20

/** Turns guest discard/fstrim calls into explicit zeros so packImage skips free space. */
export class ZeroingDisk implements BlockDevice {
  readonly size: number
  readonly flags: number
  readonly persistent = true
  readonly #file: FileDisk

  constructor(file: FileDisk) {
    this.#file = file
    this.size = file.size
    this.flags = F_FLUSH | F_DISCARD | F_WRITE_ZEROES
  }

  get flushSeq(): number { return this.#file.flushSeq }
  whenFlushed(after: number): Promise<void> { return this.#file.whenFlushed(after) }
  read(off: number, views: Uint8Array[]): void { this.#file.read(off, views) }
  write(off: number, views: Uint8Array[]): void { this.#file.write(off, views) }
  flush(): void { this.#file.flush() }
  discard(off: number, len: number): void { this.#zero(off, len) }
  writeZeroes(off: number, len: number): void { this.#zero(off, len) }

  #zero(off: number, len: number): void {
    const zeros = new Uint8Array(SLAB)
    for (let at = off; at < off + len; at += SLAB) {
      const slab = new Uint8Array(Math.min(SLAB, off + len - at))
      this.#file.read(at, [slab])
      if (slab.some(byte => byte !== 0))
        this.#file.write(at, [zeros.subarray(0, slab.length)])
    }
  }

  close(): void { this.#file.close() }
}
