/// <reference lib="webworker" />
import { createKernel, type KernelInstance, type Pty } from 'unkernel/web'
import { decodeChunk, openImageDisks } from './disk.ts'
import type { FromWorker, ToWorker } from './kernel-worker-protocol.ts'

// Custom block devices run inside the kernel worker. The page owns the shared download cache.
// https://github.com/zthxxx/zshireki/blob/3edccd8/site/src/runtime/kernel-worker.ts
const scope = self as unknown as DedicatedWorkerGlobalScope
const loads = new Map<number, PromiseWithResolvers<Uint8Array<ArrayBuffer>>>()
const spawning = new Map<number, AbortController>()
const ptys = new Map<number, Pty>()
const outputs = new Map<number, ReadableStreamDefaultReader<Uint8Array>>()
let nextLoad = 0
let disks: ReturnType<typeof openImageDisks>
let machine: KernelInstance

function post(message: FromWorker, transfer: Transferable[] = []) {
  scope.postMessage(message, transfer)
}

function describe(error: unknown) {
  return error instanceof Error ? error.message : String(error)
}

function bootFailed(error: unknown) {
  post({ type: 'bootFailed', message: describe(error) })
}

async function load(file: string, priority?: 'low') {
  const id = nextLoad++
  const pending = Promise.withResolvers<Uint8Array<ArrayBuffer>>()
  loads.set(id, pending)
  post({ type: 'load', id, file, priority })
  return decodeChunk(await pending.promise)
}

async function spawn({ id, file, args, options }: Extract<ToWorker, { type: 'spawn' }>) {
  const controller = new AbortController()
  spawning.set(id, controller)
  try {
    const pty = await machine.spawn(file, args, { ...options, signal: controller.signal })
    if (controller.signal.aborted) {
      await pty.close()
      return
    }
    ptys.set(id, pty)
    outputs.set(id, pty.output.getReader())
    post({ type: 'spawned', id, pid: pty.pid, pts: pty.pts })
    void pty.ended.then(
      end => post({ type: 'ended', id, end }),
      error => post({ type: 'ended', id, end: { type: 'lost' }, error: describe(error) }),
    ).finally(() => ptys.delete(id))
  } catch (error) {
    post({ type: 'spawnFailed', id, message: describe(error) })
  } finally {
    spawning.delete(id)
  }
}

async function pull(id: number) {
  const reader = outputs.get(id)
  try {
    const next = await reader?.read()
    if (next && !next.done) {
      const chunk = next.value.slice()
      post({ type: 'output', id, chunk }, [chunk.buffer])
      return
    }
    post({ type: 'outputEnd', id })
  } catch (error) {
    post({ type: 'outputEnd', id, error: describe(error) })
  }
  outputs.delete(id)
}

scope.onmessage = ({ data: message }: MessageEvent<ToWorker>) => {
  switch (message.type) {
    case 'images':
      disks = openImageDisks(message.manifest, load)
      void disks.bootData.then(() => post({ type: 'bootData' }), bootFailed)
      break
    case 'boot':
      void createKernel({
        kernel: message.kernel,
        distro: disks.distro,
        disks: [disks.disk],
        memoryMiB: message.memoryMiB,
        cpus: message.cpus,
      }).then(vm => {
        machine = vm
        post({ type: 'booted', cpus: vm.stats().cpus })
      }, bootFailed)
      break
    case 'file':
    case 'fileError': {
      const pending = loads.get(message.id)
      loads.delete(message.id)
      if (message.type === 'file') pending?.resolve(message.bytes)
      else pending?.reject(new Error(message.message))
      break
    }
    case 'spawn':
      void spawn(message)
      break
    case 'write': {
      const { id, seq, data } = message
      const pty = ptys.get(id)
      if (!pty) {
        post({ type: 'written', seq, error: 'The shell has exited.' })
        break
      }
      void pty.write(data).then(
        () => post({ type: 'written', seq }),
        error => post({ type: 'written', seq, error: describe(error) }),
      )
      break
    }
    case 'resize':
      ptys.get(message.id)?.resize(message.cols, message.rows)
      break
    case 'pull':
      void pull(message.id)
      break
    case 'close':
    case 'cancel': {
      const { id } = message
      if (message.type === 'close') {
        spawning.get(id)?.abort()
        void ptys.get(id)?.close().catch(error => {
          post({ type: 'ended', id, end: { type: 'lost' }, error: describe(error) })
        })
      }
      void outputs.get(id)?.cancel().catch(() => {})
      outputs.delete(id)
      break
    }
  }
}
