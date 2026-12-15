#!/usr/bin/env bun
import { guestNode } from './guest-node.ts';
import { openSync, closeSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';

const site = resolve(import.meta.dir, '..');
const node = await guestNode();
await mkdir(join(site, '.cache/logs'), { recursive: true });
const log = Bun.file(join(site, '.cache/logs/image-verify.log'));
const fd = openSync(log.name!, 'w');
const child = Bun.spawn([node, join(site, 'scripts/image-worker.ts'), 'verify'], { cwd: site, stdout: fd, stderr: fd });
const exitCode = await child.exited;
closeSync(fd);
if (exitCode !== 0) throw new Error(`Guest verification failed (${exitCode}); see ${log.name}`);
console.log('Verified hostname, user, working directory, tools, demos, and jovial without network access.');
