#!/usr/bin/env bun
import { createHash } from 'node:crypto';
import { publishedDisks } from './published-disks.ts';
import { ZeroingDisk } from './overlay.ts';
import { readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
// unkernel@0.3.0-261211-8c60aa6: createKernel/exec and host mounts follow the pinned SDK contract.
// https://github.com/pithings/unkernel/blob/v0.3.0-261211-8c60aa6/js/core/instance.ts
import { bundledBoot, createImageFromKwsparse, createKernel, directBackend, fetchDistro, FileDisk, nodeFs, openDistroDisk, type KernelInstance } from 'unkernel/node';

const site = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const cache = join(site, '.cache');
const mode = process.argv[2];

async function command(vm: KernelInstance, script: string, timeout = 900_000): Promise<string> {
  console.log(`> ${script}`);
  const result = await vm.exec('/bin/sh', ['-eu', '-c', script], { user: 'root', signal: AbortSignal.timeout(timeout) });
  process.stdout.write(result.stdout);
  process.stderr.write(result.stderr);
  if (result.exitCode !== 0) throw new Error(`Guest command exited ${result.exitCode}`);
  return result.stdout;
}

async function build() {
  const path = await fetchDistro('alpine', { cacheDir: join(cache, 'unkernel') });
  const base = await openDistroDisk(path, { prefetch: false });
  const { distro: name, image } = base.info;
  base.close();
  if (name !== 'alpine' || !image) throw new Error('Expected the Alpine EROFS image');
  const distro = { name, image, path, sha256: createHash('sha256').update(await readFile(path)).digest('hex') };
  const kernel = await WebAssembly.compile(await readFile(fileURLToPath(import.meta.resolve('unkernel/unkernel.wasm'))));
  const { datadisk } = bundledBoot(kernel);
  if (!datadisk) throw new Error('Missing bundled kwdata disk template');
  const diskPath = join(cache, 'kwdata.img');
  await rm(diskPath, { force: true });
  await rm(`${diskPath}.kwsnap`, { force: true });
  await createImageFromKwsparse(diskPath, datadisk);
  const overlay = new ZeroingDisk(new FileDisk(diskPath));
  const vm = await createKernel({
    kernel, distro: path, disks: [overlay], net: directBackend(), memoryMiB: 1024,
    mounts: {
      '/mnt/input': { fs: nodeFs(join(cache, 'input')), readOnly: true },
      '/mnt/image': { fs: nodeFs(join(site, 'image')), readOnly: true },
    },
  });
  vm.onOutput(bytes => process.stderr.write(bytes));
  try {
    console.log('Installing Alpine packages and preparing the shell');
    const provision = await vm.spawn('/bin/sh', ['/mnt/image/provision.sh', process.argv[3] ?? ''], { pty: false, user: 'root' });
    const deadline = setTimeout(() => provision.kill('KILL'), 900_000);
    try {
      const [end] = await Promise.all([
        provision.ended,
        provision.stdout.pipeTo(new WritableStream<Uint8Array>({ write: bytes => { process.stdout.write(bytes); } })),
        provision.stderr.pipeTo(new WritableStream<Uint8Array>({ write: bytes => { process.stderr.write(bytes); } })),
        provision.stdin.close(),
      ]);
      if (end.type !== 'exit' || end.code !== 0) throw new Error(`Guest provisioning failed: ${JSON.stringify(end)}`);
    } finally {
      clearTimeout(deadline);
      await provision.close();
    }
    const tools: Record<string, unknown> = {};
    for (const [name, script] of Object.entries({
      node: 'node --version', python: 'python3 --version', zsh: 'zsh --version',
      git: 'git --version', curl: 'curl --version', tmux: 'tmux -V', zoxide: 'zoxide --version',
    })) tools[name] = (await command(vm, script)).trim().split('\n')[0];
    await writeFile(join(cache, 'provision.json'), JSON.stringify({ tools, distro }));
    void vm.spawn('/sbin/poweroff', [], { pty: false, user: 'root' }).catch(() => {});
    const exit = await vm.exited;
    if (exit.kind !== 'halt' || exit.code !== 0) throw new Error(`Disk shutdown failed: ${JSON.stringify(exit)}`);
  } finally {
    await vm.stop();
    overlay.close();
  }
}

async function bootOffline(trace: boolean, cpus = 1) {
  const { disks, distro, trace: readTrace } = await publishedDisks(site, trace);
  const start = performance.now();
  const vm = await createKernel({ distro, disks, cpus, memoryMiB: 768 });
  try {
    if (vm.stats().cpus !== cpus) throw new Error(`Expected ${cpus} CPUs, got ${vm.stats().cpus}`);
    const shell = await vm.spawn('/bin/su', ['-l', 'zthxxx', '-c', 'cd ~/Project && exec /bin/zsh -i'], {
      user: 'root', cols: 112, rows: 28,
    });
    const reader = shell.output.getReader();
    const deadline = setTimeout(() => { void shell.close(); }, 30_000);
    const decoder = new TextDecoder();
    let output = '';
    try {
      while (!output.includes('\x1b]777;jovial-ready\x07')) {
        const chunk = await reader.read();
        if (chunk.done) throw new Error(`Shell exited before the prompt: ${output.slice(-400)}`);
        const text = decoder.decode(chunk.value, { stream: true });
        output += text;
        if (text.includes('\x1b]11;?')) await shell.write('\x1b]11;rgb:2727/2929/3636\x1b\\');
        if (/\x1b\[0?c/.test(text)) await shell.write('\x1b[?1;2c');
        if (text.includes('\x1b[6n')) await shell.write('\x1b[1;1R');
      }
      if (!output.includes('~/Project')) throw new Error('Shell readiness arrived before the expected prompt');
      const ready = performance.now();
      await shell.write('x');
      let echo = '';
      while (!echo.replace(/\x1b\[[0-?]*[ -/]*[@-~]/g, '').includes('x')) {
        const chunk = await reader.read();
        if (chunk.done) throw new Error('Shell exited before first key echo');
        echo += decoder.decode(chunk.value, { stream: true });
      }
      const latency = performance.now() - ready;
      console.log(`JOVIAL_FIRST_PROMPT_READY cpus=${cpus} boot=${(ready - start).toFixed(1)}ms key=${latency.toFixed(1)}ms`);
      if (latency > 200) throw new Error('First key took over 200 ms to echo');
      if (trace) {
        await writeFile(join(cache, 'boot-trace.json'), JSON.stringify(readTrace()));
        return;
      }
    } finally {
      clearTimeout(deadline);
      reader.releaseLock();
      await shell.close();
    }
    await command(vm, 'test "$(hostname)" = unkernel; test "$(uname -m)" = aarch64; test ! -e /sys/class/net/eth0; node --version | grep "^v24\\."; python3 --version | grep "^Python 3\\.14\\."; for tool in curl zsh git tmux zoxide; do command -v "$tool"; done');
    await command(vm, "su -l zthxxx -c 'set -e; test \"$(id -un)\" = zthxxx; test \"$PWD\" = /home/zthxxx/Project; test -f node-demo/package.json; test -x python-demo/venv/bin/python; node node-demo/index.js; python-demo/venv/bin/python python-demo/hello.py'");
    await command(vm, "su -l zthxxx -c 'set -e; test -f git-demo/greeting.txt; test \"$(git -C git-demo branch --show-current)\" = feat/preview; git -C git-demo diff --name-only | grep -Fx greeting.txt'");
    const fshCheck = await readFile(join(site, 'image/check-fsh.zsh'), 'utf8');
    const pluginCheck = `${fshCheck}\nset -e; test -n "$JOVIAL_VERSION"; (( \${+functions[zinit]} )); (( ! \${+functions[_zsh_autosuggest_start]} )); (( \${+functions[gfco]} )); (( \${+aliases[g]} )); [[ \${_comps[ab]} = _ab ]]; print -r -- JOVIAL_OFFLINE_READY`;
    const shellQuote = (value: string) => "'" + value.replaceAll("'", "'\\''") + "'";
    const checked = await vm.exec('/bin/su', ['-l', 'zthxxx', '-c', `zsh -ic ${shellQuote(pluginCheck)}`], { user: 'root', signal: AbortSignal.timeout(120_000) });
    process.stdout.write(checked.stdout);
    process.stderr.write(checked.stderr);
    if (checked.exitCode !== 0 || !checked.stdout.includes('JOVIAL_OFFLINE_READY')) throw new Error('Cached plugins failed to load offline');
    const theme = await command(vm, 'cat /home/zthxxx/.zshrc');
    if (theme.includes('zthxxx/zsh-history-enquirer')) throw new Error('history-enquirer is present');
    console.log('JOVIAL_IMAGE_VERIFIED_OFFLINE');
  } finally {
    await vm.stop();
  }
}

if (mode === 'build') await build();
else if (mode === 'trace') await bootOffline(true, Number(process.argv[3]));
else if (mode === 'verify') await bootOffline(false);
else throw new Error('Expected build, trace or verify');
