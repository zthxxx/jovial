import kernelUrl from 'unkernel/unkernel.wasm?url'
import { checkSupport, isMobile, loadKernelModule, moduleIsMemory64, webCpuBlocker, type BootProgress, type Pty } from 'unkernel/web'
import { manifestUrl, openImageSource, priority } from './runtime/image-source.ts'
import { KernelWorkerHost } from './runtime/kernel-worker-host.ts'

// unkernel@0.3.0-261211-8c60aa6 dist/_chunks/index.d.mts: Pty and BootProgress.
export interface Session {
  output: ReadableStream<Uint8Array>
  exited: Pty['ended']
  write(data: string): Promise<void>
  resize(cols: number, rows: number): void
  close(): Promise<void>
}

export interface SessionOptions {
  cols: number
  rows: number
  signal?: AbortSignal
  file?: string
  args?: string[]
  cwd?: string
}

export interface EnvironmentOptions {
  signal: AbortSignal
  onProgress(progress: EnvironmentProgress): void
}

export type EnvironmentProgress = BootProgress | { stage: 'pty' }

export interface Environment {
  warmDisk(): void
  openSession(options: SessionOptions): Promise<Session>
  close(): Promise<void>
}

export type StartOptions = SessionOptions & EnvironmentOptions

export const shellQuote = (value: string) => "'" + value.replaceAll("'", "'\\''") + "'"

declare const __KERNEL_WASM_BYTES__: number
// unkernel@0.3.0 LoadOptions.smp patches the bytes before compiling, so the two modules differ.
// https://github.com/pithings/unkernel/blob/8c60aa6/js/core/kpatch.ts
const kernels = new Map<boolean, WebAssembly.Module>()

async function loadKernel(smp: boolean, { signal, onProgress }: EnvironmentOptions) {
  const cached = kernels.get(smp)
  const total = __KERNEL_WASM_BYTES__
  const report = (loaded: number, done: boolean) =>
    onProgress({ stage: 'download', what: 'kernel', url: kernelUrl, loaded, total, done })
  if (cached) {
    report(total, true)
    return cached
  }
  report(0, false)
  const response = await fetch(kernelUrl, { signal, priority })
  if (!response.ok) throw new Error(`Cannot download Linux (HTTP ${response.status}).`)
  const started = performance.now()
  onProgress({ stage: 'compile' })
  const module = await loadKernelModule(response, {
    signal, smp, onProgress: ({ loaded, done }) => report(loaded, done),
  })
  signal.throwIfAborted()
  kernels.set(smp, module)
  onProgress({ stage: 'compiled', ms: performance.now() - started, memory64: moduleIsMemory64(module) })
  return module
}

export async function bootEnvironment(options: EnvironmentOptions): Promise<Environment> {
  const support = await checkSupport()
  if (!support.ok) throw new Error('Use a browser with WebAssembly JSPI support to try the live shell.')
  const controller = new AbortController()
  const signal = AbortSignal.any([options.signal, controller.signal])
  signal.throwIfAborted()
  const cpus = crossOriginIsolated && !webCpuBlocker({ worker: true }) ? (isMobile() ? 2 : 4) : 1
  let host: KernelWorkerHost | undefined
  const close = async () => {
    controller.abort()
    host?.terminate()
  }
  options.signal.addEventListener('abort', close, { once: true })
  let diskBytes = 0
  const diskProgress = (loaded: number, total: number, done: boolean) => {
    diskBytes = loaded
    options.onProgress({ stage: 'download', what: 'initrd', url: manifestUrl.href, loaded, total, done })
  }
  diskProgress(0, 0, false)
  const prepareDisks = async () => {
    const source = await openImageSource(signal, diskProgress)
    signal.throwIfAborted()
    host = new KernelWorkerHost(source, () => controller.abort())
    await host.bootData
    diskProgress(diskBytes, diskBytes, true)
    return { source, host }
  }
  try {
    const [module, disks] = await Promise.all([
      loadKernel(cpus > 1, { ...options, signal }), prepareDisks(),
    ])
    signal.throwIfAborted()
    options.onProgress({ stage: 'instantiate' })
    await disks.host.boot(module, 768, cpus)
    options.onProgress({ stage: 'start', cmdline: '' })
    let warming = false
    return {
      close,
      warmDisk() {
        if (warming || signal.aborted) return
        warming = true
        const warm = () => { if (!signal.aborted) void disks.source.downloadRest() }
        if (typeof requestIdleCallback === 'function') requestIdleCallback(warm, { timeout: 1500 })
        else setTimeout(warm, 150)
      },
      async openSession(sessionOptions) {
        const sessionSignal = sessionOptions.signal ? AbortSignal.any([signal, sessionOptions.signal]) : signal
        sessionSignal.throwIfAborted()
        // A login shell changes directory before starting Zsh.
        const { cols, rows, cwd } = sessionOptions
        const file = sessionOptions.file ?? (cwd ? '/bin/su' : '/usr/local/bin/jovial-shell')
        const args = sessionOptions.args ?? (cwd ? ['-l', 'zthxxx', '-c', `cd -- ${shellQuote(cwd)} && exec /bin/zsh -i`] : [])
        const pty = await disks.host.vm.spawn(file, args, {
          cols, rows, user: 'root', term: 'xterm-256color', signal: sessionSignal,
        })
        if (sessionSignal.aborted) {
          await pty.close()
          sessionSignal.throwIfAborted()
        }
        options.onProgress({ stage: 'pty' })
        const abort = () => { void pty.close().catch(() => {}) }
        sessionSignal.addEventListener('abort', abort, { once: true })
        const detach = () => sessionSignal.removeEventListener('abort', abort)
        void pty.ended.then(detach, detach)
        return {
          output: pty.output,
          exited: pty.ended,
          write: data => pty.write(data),
          resize: (cols, rows) => pty.resize(cols, rows),
          async close() {
            detach()
            if (!sessionSignal.aborted) await pty.close()
          },
        }
      },
    }
  } catch (error) {
    await close()
    throw error
  }
}

// The local performance page owns one VM per measurement.
export async function startSession(options: StartOptions): Promise<Session> {
  const environment = await bootEnvironment(options)
  try {
    const session = await environment.openSession(options)
    return { ...session, close: () => environment.close() }
  } catch (error) {
    await environment.close()
    throw error
  }
}
