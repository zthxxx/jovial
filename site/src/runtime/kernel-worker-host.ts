import type { Pty, PtyEnd } from 'unkernel/web'
import type { ImageSource } from './image-source.ts'
import type { FromWorker, GuestOptions, ToWorker } from './kernel-worker-protocol.ts'

export type ShellPty = Pick<Pty, 'pid' | 'pts' | 'output' | 'ended' | 'write' | 'resize' | 'close'>
export type SpawnOptions = GuestOptions & { signal?: AbortSignal }
export interface LinuxVm {
  spawn(file: string, args: readonly string[], options: SpawnOptions): Promise<ShellPty>
}

interface Output {
  controller: ReadableStreamDefaultController<Uint8Array>
  pulled?: () => void
}

// One message per pull keeps the guest's PTY backpressure across browsers without transferable streams.
// https://github.com/zthxxx/zshireki/blob/3edccd8/site/src/runtime/kernel-worker-host.ts
export class KernelWorkerHost {
  private readonly worker = new Worker(new URL('./kernel-worker.ts', import.meta.url), {
    type: 'module',
    name: 'jovial-linux',
  })
  private readonly prepared = Promise.withResolvers<void>()
  private booting?: PromiseWithResolvers<number>
  private readonly spawning = new Map<number, PromiseWithResolvers<ShellPty>>()
  private readonly endings = new Map<number, PromiseWithResolvers<PtyEnd>>()
  private readonly outputs = new Map<number, Output>()
  private readonly writes = new Map<number, PromiseWithResolvers<void>>()
  private failure?: Error
  private nextId = 0
  readonly bootData = this.prepared.promise
  readonly vm: LinuxVm = { spawn: (file, args, options) => this.spawn(file, args, options) }

  constructor(private readonly source: ImageSource, private readonly onCrash?: (error: Error) => void) {
    this.worker.onmessage = ({ data }: MessageEvent<FromWorker>) => this.receive(data)
    this.worker.onerror = event => {
      event.preventDefault()
      this.stop(new Error(event.message || 'Linux worker failed.'))
    }
    this.worker.onmessageerror = () => this.stop(new Error('Cannot read a message from the Linux worker.'))
    this.post({ type: 'images', manifest: source.manifest })
  }

  async boot(kernel: WebAssembly.Module, memoryMiB: number, cpus: number): Promise<number> {
    if (this.failure) throw this.failure
    this.booting = Promise.withResolvers<number>()
    this.post({ type: 'boot', kernel, memoryMiB, cpus })
    return this.booting.promise
  }

  terminate() {
    this.stop(new DOMException('Linux worker terminated.', 'AbortError'), false)
  }

  private async spawn(file: string, args: readonly string[], { signal, ...options }: SpawnOptions) {
    if (this.failure) throw this.failure
    signal?.throwIfAborted()
    const id = this.nextId++
    const pending = Promise.withResolvers<ShellPty>()
    this.spawning.set(id, pending)
    const abort = () => {
      if (!this.spawning.delete(id)) return
      this.post({ type: 'close', id })
      pending.reject(signal?.reason)
    }
    signal?.addEventListener('abort', abort, { once: true })
    try {
      this.post({ type: 'spawn', id, file, args, options })
      return await pending.promise
    } finally {
      signal?.removeEventListener('abort', abort)
    }
  }

  private receive(message: FromWorker) {
    if (this.failure) return
    switch (message.type) {
      case 'load': {
        const { id, file, priority } = message
        void this.source.files.published(file, priority).then(
          bytes => {
            if (this.failure) return
            // Transferring the cached buffer would detach it on the page.
            const copy = bytes.slice()
            this.post({ type: 'file', id, bytes: copy }, [copy.buffer])
          },
          error => this.post({ type: 'fileError', id, message: String(error) }),
        )
        break
      }
      case 'bootData':
        this.prepared.resolve()
        break
      case 'booted':
        this.booting?.resolve(message.cpus)
        break
      case 'bootFailed':
        this.stop(new Error(message.message))
        break
      case 'spawned':
      case 'spawnFailed': {
        const pending = this.spawning.get(message.id)
        this.spawning.delete(message.id)
        if (message.type === 'spawned') pending?.resolve(this.pty(message.id, message.pid, message.pts))
        else pending?.reject(new Error(message.message))
        break
      }
      case 'written': {
        const pending = this.writes.get(message.seq)
        this.writes.delete(message.seq)
        if (message.error) pending?.reject(new Error(message.error))
        else pending?.resolve()
        break
      }
      case 'output': {
        const stream = this.outputs.get(message.id)
        stream?.controller.enqueue(message.chunk)
        stream?.pulled?.()
        break
      }
      case 'outputEnd':
        this.finishOutput(message.id, message.error ? new Error(message.error) : undefined)
        break
      case 'ended': {
        const pending = this.endings.get(message.id)
        this.endings.delete(message.id)
        if (message.error) this.finishOutput(message.id, new Error(message.error))
        pending?.resolve(message.end)
        break
      }
    }
  }

  private finishOutput(id: number, error?: Error) {
    const stream = this.outputs.get(id)
    if (!stream) return
    this.outputs.delete(id)
    if (error) stream.controller.error(error)
    else stream.controller.close()
    stream.pulled?.()
  }

  private pty(id: number, pid: number, pts: number): ShellPty {
    const end = Promise.withResolvers<PtyEnd>()
    this.endings.set(id, end)
    const output = new ReadableStream<Uint8Array>({
      start: controller => { this.outputs.set(id, { controller }) },
      pull: () => {
        const stream = this.outputs.get(id)
        if (!stream) return
        return new Promise<void>(done => {
          stream.pulled = done
          this.post({ type: 'pull', id })
        })
      },
      cancel: () => {
        this.outputs.get(id)?.pulled?.()
        this.outputs.delete(id)
        this.post({ type: 'cancel', id })
      },
    })
    let closed = false
    return {
      pid, pts, output, ended: end.promise,
      write: async data => {
        if (this.failure) throw this.failure
        if (closed || !this.endings.has(id)) throw new Error('The shell has exited.')
        const seq = this.nextId++
        const pending = Promise.withResolvers<void>()
        this.writes.set(seq, pending)
        this.post({ type: 'write', id, seq, data })
        return pending.promise
      },
      resize: (cols, rows) => this.post({ type: 'resize', id, cols, rows }),
      close: async () => {
        if (!closed) {
          closed = true
          this.finishOutput(id)
          this.post({ type: 'close', id })
        }
        await end.promise
      },
    }
  }

  private stop(error: Error, crashed = true) {
    if (this.failure) return
    this.failure = error
    this.worker.terminate()
    this.prepared.reject(error)
    this.booting?.reject(error)
    for (const id of this.outputs.keys()) this.finishOutput(id, error)
    for (const pending of this.spawning.values()) pending.reject(error)
    this.spawning.clear()
    for (const pending of this.writes.values()) pending.reject(error)
    this.writes.clear()
    for (const pending of this.endings.values()) pending.resolve({ type: 'lost' })
    this.endings.clear()
    if (crashed) this.onCrash?.(error)
  }

  private post(message: ToWorker, transfer: Transferable[] = []) {
    if (!this.failure) this.worker.postMessage(message, transfer)
  }
}
