import type { PtyEnd, PtyOptions } from 'unkernel/web'
import type { DiskManifest } from './manifest.ts'

// unkernel@0.3.0-261211-8c60aa6, dist/_chunks/index.d.mts, PtyOptions and PtyEnd.
// A signal belongs to its thread. Closing a pending PTY aborts the worker's own signal.
export type GuestOptions = Pick<PtyOptions, 'cwd' | 'term' | 'timeout' | 'env'> & {
  cols: number
  rows: number
  user: string
}

export type ToWorker =
  | { type: 'images'; manifest: DiskManifest }
  | { type: 'boot'; kernel: WebAssembly.Module; memoryMiB: number; cpus: number }
  | { type: 'file'; id: number; bytes: Uint8Array<ArrayBuffer> }
  | { type: 'fileError'; id: number; message: string }
  | { type: 'spawn'; id: number; file: string; args: readonly string[]; options: GuestOptions }
  | { type: 'write'; id: number; seq: number; data: string | Uint8Array }
  | { type: 'resize'; id: number; cols: number; rows: number }
  | { type: 'pull' | 'cancel' | 'close'; id: number }

export type FromWorker =
  | { type: 'load'; id: number; file: string; priority?: 'low' }
  | { type: 'bootData' }
  | { type: 'booted'; cpus: number }
  | { type: 'bootFailed'; message: string }
  | { type: 'spawned'; id: number; pid: number; pts: number }
  | { type: 'spawnFailed'; id: number; message: string }
  | { type: 'output'; id: number; chunk: Uint8Array<ArrayBuffer> }
  | { type: 'outputEnd'; id: number; error?: string }
  | { type: 'written'; seq: number; error?: string }
  | { type: 'ended'; id: number; end: PtyEnd; error?: string }
