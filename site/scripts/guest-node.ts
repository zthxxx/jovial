import { $ } from 'bun'

// unkernel@0.3.0-261211-8c60aa6 package.json engines.node, plus the browser-equivalent JSPI API.
// https://github.com/pithings/unkernel/blob/8c60aa6/package.json
export async function guestNode(): Promise<string> {
  const node = process.env.JOVIAL_NODE ?? Bun.which('node')
  const probe = `const [major, minor] = process.versions.node.split('.').map(Number);
    process.exit((major > 24 || (major === 24 && minor >= 20)) && typeof WebAssembly.Suspending === 'function' ? 0 : 1)`
  if (!node || (await $`${node} -e ${probe}`.quiet().nothrow()).exitCode !== 0)
    throw new Error('Node.js >=24.20 with JSPI is required. Set JOVIAL_NODE to its executable.')
  return node
}
