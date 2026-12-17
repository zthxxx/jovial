// Adapted from zshireki@3edccd8 (MIT), https://github.com/zthxxx/zshireki/tree/3edccd8/site/vite.config.ts
import type { HtmlTagDescriptor, Plugin, ResolvedConfig } from 'vite'
import type { DiskManifest } from './src/runtime/manifest.ts'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { defineConfig } from 'vite'

const require = createRequire(import.meta.url)
const { version: unkernelVersion } = require('unkernel/package.json') as { version: string }
const kernelWasmBytes = statSync(require.resolve('unkernel/unkernel.wasm')).size
const manifestFile = new URL('./public/runtime/manifest.json', import.meta.url)
const manifest = existsSync(manifestFile)
  ? JSON.parse(readFileSync(manifestFile, 'utf8')) as DiskManifest
  : undefined
// A cached manifest can point to chunks removed by the next Pages deployment.
// Preload and fetch must share the same image-specific URL.
const manifestPath = 'runtime/manifest.json' + (manifest ? `?v=${manifest.inputHash}` : '')

const COI_HEADERS = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp',
} as const

const PRELOAD_FONTS = [
  { file: 'fonts/HackNerdFontMono-Regular.ttf', type: 'font/ttf' },
  { file: 'fonts/HackNerdFontMono-Bold.ttf', type: 'font/ttf' },
] as const

/**
 * Inlines src/runtime/isolate-page.js at the top of production index.html so GitHub Pages
 * registers public/coi-sw.js early. Local dev/preview servers send COOP/COEP headers directly.
 */
function isolatePage(): Plugin {
  let base = '/'
  return {
    name: 'jovial:isolate-page',
    apply: 'build',
    configResolved(resolved) {
      base = resolved.base
    },
    transformIndexHtml: {
      order: 'pre',
      handler() {
        const code = readFileSync(new URL('./src/runtime/isolate-page.js', import.meta.url), 'utf8')
          .replace(/^\s*\/\/.*\n/gm, '')
          .replaceAll('__BASE__', JSON.stringify(base))
        return [{ tag: 'script', children: code, injectTo: 'head-prepend' }]
      },
    },
  }
}

/**
 * Emits font preloads for first-paint stability and JSPI-guarded low-priority fetch preloads
 * for manifest.json, both boot bundles, and unkernel.wasm so unsupported browsers fetch nothing.
 */
function preloadAssets(): Plugin {
  let config: ResolvedConfig
  return {
    name: 'jovial:preload-assets',
    apply: 'build',
    configResolved(resolved) {
      config = resolved
    },
    transformIndexHtml: {
      order: 'post',
      handler(_, { bundle }) {
        const tags: HtmlTagDescriptor[] = []

        for (const font of PRELOAD_FONTS) {
          if (existsSync(path.join(config.publicDir, font.file))) {
            tags.push({
              tag: 'link',
              attrs: {
                rel: 'preload',
                as: 'font',
                type: font.type,
                href: config.base + font.file,
                crossorigin: 'anonymous',
              },
              injectTo: 'head',
            })
          }
        }

        const kernel = Object.values(bundle ?? {}).find(
          file => file.type === 'asset' && file.names.includes('unkernel.wasm'),
        )
        const linuxFiles = [
          ...manifest ? [manifestPath] : [],
          ...manifest?.bootBundle ? [`runtime/${manifest.bootBundle.file}`] : [],
          ...manifest?.distro?.bootBundle ? [`runtime/${manifest.distro.bootBundle.file}`] : [],
          ...kernel ? [kernel.fileName] : [],
        ]

        if (linuxFiles.length) {
          const urls = linuxFiles.map(file => config.base + file)
          tags.push({
            tag: 'script',
            children: `if (typeof WebAssembly === 'object' && typeof WebAssembly.Suspending === 'function' && typeof WebAssembly.promising === 'function') {
  for (const href of ${JSON.stringify(urls)}) {
    const link = document.createElement('link')
    link.rel = 'preload'
    link.as = 'fetch'
    link.crossOrigin = 'anonymous'
    link.fetchPriority = 'low'
    link.href = href
    document.head.append(link)
  }
}`,
            injectTo: 'head',
          })
        }

        return tags
      },
    },
  }
}

export default defineConfig({
  define: {
    __MANIFEST_PATH__: JSON.stringify(manifestPath),
    __UNKERNEL_VERSION__: JSON.stringify(unkernelVersion),
    __KERNEL_WASM_BYTES__: JSON.stringify(kernelWasmBytes),
  },
  optimizeDeps: {
    // unkernel@0.3.0 resolves WASM assets relative to its original module URL.
    exclude: ['unkernel'],
  },
  plugins: [isolatePage(), preloadAssets()],
  server: {
    headers: COI_HEADERS,
  },
  preview: {
    headers: COI_HEADERS,
  },
  worker: {
    format: 'es',
  },
  build: {
    target: 'esnext',
    cssCodeSplit: false,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'terminal', test: /[\\/]node_modules[\\/](?:@xterm|unkernel)[\\/]/, priority: 2 },
          ],
        },
      },
    },
  },
})
