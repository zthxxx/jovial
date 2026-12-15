#!/usr/bin/env bun
import { $ } from 'bun';
import { MANIFEST_FORMAT, type DiskManifest } from '../src/runtime/manifest.ts';
import { packImage, writeBootBundle, writeManifest } from './pack.ts';
import { guestNode } from './guest-node.ts';
import { openSync, closeSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createShellConfigs, instrumentShellConfig } from './shell-config.ts';

const site = resolve(import.meta.dir, '..');
const root = resolve(site, '..');
const cache = join(site, '.cache');
const input = join(cache, 'input');
const output = join(site, 'public/runtime');
const lock = JSON.parse(await readFile(join(site, 'image/sources.json'), 'utf8'));
const sha256 = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex');

// Probe the aarch64 package index as in slides terminal-glance/image/build.ts. APK still verifies package signatures.
// https://github.com/zthxxx/slides/blob/14b7ddcccac33fccea2e6c1f74cb17853eb138e6/present/terminal-glance/image/build.ts#L122
// https://mirrors.alpinelinux.org/
const alpineMirrors = [
  'https://dl-cdn.alpinelinux.org',
  'https://mirror.sjtu.edu.cn',
  'https://mirrors.tuna.tsinghua.edu.cn',
  'https://mirrors.aliyun.com',
  'https://mirrors.ustc.edu.cn',
];

async function selectAlpineMirror(): Promise<string> {
  if (process.env.ALPINE_MIRROR) return process.env.ALPINE_MIRROR.replace(/\/+$/, '');
  const stop = new AbortController();
  const signal = AbortSignal.any([stop.signal, AbortSignal.timeout(10_000)]);
  try {
    return await Promise.any(alpineMirrors.map(async (mirror) => {
      const index = await fetch(`${mirror}/alpine/v3.24/main/aarch64/APKINDEX.tar.gz`, { signal });
      if (!index.ok) throw new Error(`${mirror}: HTTP ${index.status}`);
      await index.arrayBuffer();
      return mirror;
    }));
  } catch {
    return alpineMirrors[0]!;
  } finally {
    stop.abort();
  }
}

await mkdir(join(cache, 'sources'), { recursive: true });
await mkdir(join(cache, 'logs'), { recursive: true });
await mkdir(output, { recursive: true });
await rm(input, { recursive: true, force: true });
await mkdir(join(input, 'sources'), { recursive: true });

const wasm = fileURLToPath(import.meta.resolve('unkernel/unkernel.wasm'));
const bytes = await readFile(wasm);
if (sha256(bytes) !== lock.unkernel.wasmSha256) throw new Error('The unkernel package does not match image/sources.json');
await Promise.all(['unkernel.wasm', 'jovial.cpio.gz'].map(name => rm(join(output, name), { force: true })));
const packageRoot = resolve(dirname(wasm), '..');
for (const license of ['LICENSE', 'LICENSE-MIT', 'THIRD-PARTY.md']) await cp(join(packageRoot, license), join(output, `unkernel-${license}`));
const fontPackage = dirname(fileURLToPath(import.meta.resolve('@fontsource-variable/jetbrains-mono/package.json')));
await cp(join(fontPackage, 'LICENSE'), join(output, 'font-LICENSE'));

await writeFile(join(output, 'NOTICE.txt'), `Jovial browser preview\n\nLinux kernel and SDK: unkernel ${lock.unkernel.version}\nSource and build scripts: https://github.com/pithings/unkernel/tree/v${lock.unkernel.version}\nKernel license: ./unkernel-LICENSE (GPL-2.0)\nSDK license: ./unkernel-LICENSE-MIT (MIT)\n\nGuest packages: Alpine Linux v3.24 aarch64, https://alpinelinux.org\nInstalled package versions: /etc/jovial-packages.txt inside the guest.\nPackage metadata and licenses: /lib/apk/db/installed inside the guest.\nPackage sources: https://gitlab.alpinelinux.org/alpine/aports/-/tree/3.24-stable\n\nZinit and plugin source revisions: ./manifest.json\nPlugin licenses are retained in /home/zthxxx/.local/share/zinit inside the guest.\nJovial source: https://github.com/zthxxx/jovial\n\nJetBrains Mono variable font (Fontsource package): ./font-LICENSE\nFont source: https://github.com/JetBrains/JetBrainsMono\nHack Nerd Font Mono source and license: ../fonts/NOTICE.txt\n`);

for (const source of lock.sources) {
  const name = source.repository.replace('/', '---');
  const archive = join(cache, 'sources', `${name}.tgz`);
  let compressed = await readFile(archive).catch(() => undefined);
  if (!compressed || sha256(compressed) !== source.sha256) {
    console.log(`Downloading ${source.repository}@${source.revision}`);
    const response = await fetch(`https://codeload.github.com/${source.repository}/tar.gz/${source.revision}`);
    if (!response.ok) throw new Error(`${response.status}: ${source.repository}`);
    compressed = Buffer.from(await response.arrayBuffer());
    if (sha256(compressed) !== source.sha256) throw new Error(`Source checksum mismatch: ${source.repository}`);
    await writeFile(archive, compressed);
  }
  const target = join(input, 'sources', source.repository.endsWith('/zinit') ? 'zinit' : name);
  await mkdir(target, { recursive: true });
  await $`tar -xzf ${archive} --strip-components=1 -C ${target}`.quiet();
}

await mkdir(join(input, 'theme'), { recursive: true });
for (const name of ['jovial.plugin.zsh', 'jovial.zsh-theme', 'LICENSE']) await cp(join(root, name), join(input, 'theme', name));
const example = await readFile(join(root, 'examples/zinit.zshrc'), 'utf8');
// The image's completion cache is prepared after every plugin is registered.
const shells = createShellConfigs(example);
await writeFile(join(input, 'zshrc'), shells.lean);
for (const [mode, config] of Object.entries(shells)) {
  await writeFile(join(input, `zshrc-${mode}`), instrumentShellConfig(config));
}
const sourceRevision = (await $`git -C ${root} rev-parse HEAD`.text()).trim();

const node = await guestNode();
const mirror = await selectAlpineMirror();
const worker = join(site, 'scripts/image-worker.ts');
async function runWorker(mode: 'build' | 'trace', argument: string) {
  const log = join(cache, 'logs', mode === 'build' ? 'image-build.log' : `image-trace-${argument}.log`);
  const fd = openSync(log, 'w');
  try {
    const child = Bun.spawn([node, worker, mode, argument], { cwd: site, stdout: fd, stderr: fd });
    if (await child.exited !== 0) {
      const output = await readFile(log, 'utf8');
      throw new Error(`Image ${mode} failed. See ${log}\n${output.slice(-2000)}`);
    }
  } finally {
    closeSync(fd);
  }
}
console.log(`Provisioning the Alpine guest from ${mirror}. Full output in site/.cache/logs/image-build.log`);
await runWorker('build', mirror);
const { distro, tools } = JSON.parse(await readFile(join(cache, 'provision.json'), 'utf8'));
console.log('Packing the data and Alpine disks');
const data = await packImage(join(cache, 'kwdata.img'), output, 'chunks');
const manifest: DiskManifest = {
  format: MANIFEST_FORMAT, label: 'kwdata',
  sourceRevision, builtAt: new Date().toISOString(), unkernel: lock.unkernel.version,
  inputHash: sha256(Buffer.from(JSON.stringify(data.chunks))),
  ...data,
  distro: { name: distro.name, image: distro.image, sha256: distro.sha256,
    ...await packImage(distro.path, output, 'distro/chunks') },
  tools, plugins: [...lock.sources, { repository: 'zthxxx/jovial', revision: sourceRevision }],
  defaults: { hostname: 'unkernel', user: 'zthxxx', cwd: '/home/zthxxx/Project', shell: '/usr/local/bin/jovial-shell' },
  shell: { mode: 'lean', highlighting: true, suggestions: false, completionCache: 'prebuilt' },
  projects: [{ name: 'node-demo', branch: 'feat/greeting' }, { name: 'python-demo', branch: 'main', venv: 'venv' }, { name: 'git-demo', branch: 'feat/preview' }],
};
await writeFile(join(cache, 'manifest.json'), JSON.stringify(manifest));
// ext4 metadata reads can differ across the desktop, mobile and single-CPU kernels.
type Trace = { boot: number[]; reads: [number, number][] };
const traces: { data: Trace; distro: Trace }[] = [];
for (const cpus of [1, 2, 4]) {
  await runWorker('trace', String(cpus));
  traces.push(JSON.parse(await readFile(join(cache, 'boot-trace.json'), 'utf8')));
}
for (const [image, key, directory] of [[manifest, 'data', 'boot'], [manifest.distro, 'distro', 'distro/boot']] as const) {
  image.boot = [...new Set(traces.flatMap(trace => trace[key].boot))];
  image.bootBundle = await writeBootBundle(output, image, traces.flatMap(trace => trace[key].reads), directory);
  console.log(`${directory}: ${Bun.file(join(output, image.bootBundle.file)).size} bytes at boot, ${image.stats.compressedBytes} bytes in ${image.stats.uniqueChunks} chunks`);
}
await writeManifest(output, manifest);
