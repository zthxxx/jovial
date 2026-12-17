#!/usr/bin/env bun
import { $ } from 'bun'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'

const root = mkdtempSync('/tmp/jovial-forks-')
const tools: Record<string, { marker: string, command: string, stub: string, version: string }> = {
  bun: { marker: 'bun.lock', command: 'bun', stub: 'echo 1.3.0', version: '1.3.0' },
  java: { marker: 'pom.xml', command: 'java', stub: 'echo \'openjdk version "21.0.2"\' >&2', version: '21.0.2' },
  rust: { marker: 'Cargo.toml', command: 'rustc', stub: 'echo "rustc 1.90.0 (test)"', version: '1.90.0' },
  terraform: {
    marker: 'main.tf', command: 'terraform', version: '1.14.0',
    stub: '[ "$CHECKPOINT_DISABLE" = 1 ] && [ "$1" = version ] && echo "Terraform v1.14.0"',
  },
}
for (const dir of ['home', 'plain/a/b/c', 'node', 'python', 'git', 'bin', 'terraform/.terraform', ...Object.keys(tools)]) {
  mkdirSync(root + '/' + dir, { recursive: true })
}
// Only count processes the prompt starts. Real runtimes can spawn their own
// processes or threads, which strace -f would also count against this budget.
for (const [dir, tool] of Object.entries(tools)) {
  writeFileSync(`${root}/${dir}/${tool.marker}`, '')
  writeFileSync(`${root}/bin/${tool.command}`, `#!/bin/sh\n${tool.stub}\n`, { mode: 0o755 })
}
writeFileSync(root + '/bun/package.json', '{}')
writeFileSync(root + '/bin/node', '#!/bin/sh\necho v24.0.0\n', { mode: 0o755 })
writeFileSync(root + '/terraform/.terraform/environment', 'staging')
writeFileSync(root + '/node/package.json', '{}')
writeFileSync(root + '/python/requirements.txt', '')
await $`git init -qb main ${root}/git`
writeFileSync(root + '/git/untracked', '')

// Zsh 5.9 runs $(...) in a subshell even for builtins. Trace process creation
// instead of counting execve. Keep the PTY, timeout and fixtures outside strace.
// The builtin kill -0 $$ marks phase boundaries without creating a child.
const phases = ['theme', 'plugin', 'first', 'expand', 'next', 'redraw', 'cd']
const script = root + '/probe.zsh'
const trace = root + '/trace'
writeFileSync(script, `
  COLUMNS=100 LINES=24
  [[ $SCENARIO != inline ]] || zstyle ':jovial:theme' builtin-query yes
  [[ $SCENARIO != builtin ]] || path=()
  kill -0 $$
  source /repo/jovial.zsh-theme || exit 1
  kill -0 $$
  source /repo/jovial.plugin.zsh || exit 1
  kill -0 $$
  case $SCENARIO in
    disabled) JOVIAL_DEV_ENV_DETECT_FUNCS=() ;;
    subset) JOVIAL_DEV_ENV_DETECT_FUNCS=(@jov.prompt-python-version @jov.prompt-node-version) ;;
    missing) (( ! \${+commands[node]} )) || exit 3 ;;
    no-*) path=() ;;
    custom-env)
      my-version() { print -r -- 'unexpected probe' }
      my-environment() { REPLY=local }
      JOVIAL_DEV_ENV_DETECT_FUNCS+=(my-version)
      JOVIAL_DEV_ENV_MARKERS[my-version]='example.lock example.toml'
      JOVIAL_TOOL_ENV_FUNCS[my-version]=my-environment
      ;;
    hidden-*|git-arrow)
      JOVIAL_PROMPT_ORDER=(path user)
      JOVIAL_PROMPT_PRIORITY=(path user)
      if [[ $SCENARIO == hidden-git ]]; then
        JOVIAL_SYMBOL[arrow.git-clean]='>'
        JOVIAL_SYMBOL[arrow.git-dirty]='>'
      fi
      ;;
    git-branch)
      JOVIAL_SYMBOL[arrow.git-clean]='>'
      JOVIAL_SYMBOL[arrow.git-dirty]='>'
      JOVIAL_SYMBOL[git.clean]=''
      JOVIAL_SYMBOL[git.dirty]=''
      ;;
    git-ignore) DISABLE_UNTRACKED_FILES_DIRTY=true ;;
  esac
  if [[ $SCENARIO == hidden-tools ]]; then
    VIRTUAL_ENV="$PWD/.venv"
    JOVIAL_DEV_ENV_DETECT_FUNCS=(@jov.prompt-terraform-version @jov.prompt-python-version)
  fi
  for round in 1 2; do
    @jov.prompt-prepare
    # Count worker children against the prompt that dispatched them.
    @jov.first-paint-window $(( EPOCHREALTIME + 2 ))
    (( ! \${#jovial_async_jobs} )) || exit 2
    kill -0 $$
    print -P -- "$PROMPT"
    kill -0 $$
  done
  case $SCENARIO in
    auto|osc|builtin|inline) [[ $JOVIAL_THEME_MODE == light ]] || exit 4 ;;
    python) [[ \${jovial_parts[dev-env]} == *Python* ]] || exit 5 ;;
    git) [[ \${jovial_parts[git-info]} == *main* && $jovial_is_git_dirty == true ]] || exit 6 ;;
    git-branch|git-ignore) [[ \${jovial_parts[git-info]} == *main* && $jovial_is_git_dirty == false ]] || exit 7 ;;
    git-arrow) [[ $jovial_is_git_dirty == true ]] || exit 8 ;;
    missing) [[ \${jovial_parts[dev-env]} == *'need Nodejs'* ]] || exit 9 ;;
  esac
  cd "$HOME"
  kill -0 $$
`)

const cases: Record<string, string> = {
  preset: 'plain', auto: 'plain', osc: 'plain', inline: 'plain', builtin: 'plain', home: 'home', nested: 'plain/a/b/c',
  subset: 'plain/a/b/c', disabled: 'python', 'hidden-dev': 'python', 'hidden-git': 'git',
  missing: 'node', python: 'python', git: 'git', 'git-branch': 'git', 'git-arrow': 'git', 'git-ignore': 'git',
  'hidden-tools': 'terraform', 'custom-env': 'plain',
}
for (const tool of Object.keys(tools)) {
  cases[tool] = tool
  cases['no-' + tool] = tool
}
const violations: string[] = []
console.log('forks'.padEnd(13) + phases.map(label => label.padStart(8)).join(''))
for (const [scenario, dir] of Object.entries(cases)) {
  const query = ['osc', 'builtin', 'inline'].includes(scenario)
  const command = `strace -f -qq -z -e trace=process,kill -o ${trace} zsh -dfi ${script}`
  const run = Bun.spawn(['timeout', '10', 'script', '-qfec', command, '/dev/null'], {
    cwd: root + '/' + dir,
    env: {
      PATH: tools[dir] ? root + '/bin:/usr/bin:/bin' : '/usr/bin:/bin',
      HOME: root + '/home', LANG: 'C.UTF-8', TERM: 'xterm-256color', SCENARIO: scenario,
      JOVIAL_THEME_MODE: query || scenario === 'auto' ? '' : 'dark',
      COLORFGBG: scenario === 'auto' ? '0;15' : '',
      JOVIAL_THEME_DETECT_TIMEOUT: '1',
    },
    stdin: 'pipe',
    stdout: 'pipe',
    stderr: 'inherit',
  })
  let output = ''
  let answered = false
  const decoder = new TextDecoder()
  for await (const chunk of run.stdout) {
    output += decoder.decode(chunk, { stream: true })
    if (!answered && output.includes('\x1b[c')) {
      run.stdin.write('\x1b]11;rgb:fafa/fafa/fafa\x07\x1b[?1;2c')
      run.stdin.flush()
      answered = true
    }
  }
  assert.equal(await run.exited, 0, scenario + ': ' + output)
  const rendered = Bun.stripANSI(output).split('╭─').slice(1)
  assert.equal(rendered.length, 2, scenario + ': expected two prompts')
  assert.equal(answered, query, scenario + ': unexpected OSC query behavior')
  for (const prompt of rendered) {
    const expectText = (text: string) => assert.ok(prompt.includes(text), scenario + ': ' + prompt)
    if (scenario === 'custom-env') expectText('(local)')
    if (scenario === 'hidden-tools') expectText('(staging, .venv)')
    if (scenario === 'terraform') expectText('(staging)')
    if (scenario.startsWith('no-')) expectText('need ')
    if (tools[scenario]) expectText(tools[scenario].version)
  }
  const log = readFileSync(trace, 'utf8')
  const pid = log.trimStart().split(/\s+/, 1)[0]
  const parts = log.split(new RegExp('^\\s*' + pid + '\\s+kill\\(' + pid + ', 0', 'm'))
  assert.equal(parts.length, phases.length + 2, scenario + ': missing phase markers')
  const counts = phases.map((phase, i) => {
    const forks = parts[i + 1]!.match(/\b(?:clone3?|v?fork)\(/g)?.length ?? 0
    // Git runs directly in a pipe. Active runtimes use a worker and a version command.
    // Early OSC detection uses two stty calls to save/set mode and one to restore it.
    let limit = 0
    if (scenario === 'osc' && phase === 'theme') limit = 2
    if (scenario === 'osc' && phase === 'first') limit = 1
    if (['first', 'next'].includes(phase)) {
      if (scenario === 'python' || tools[scenario]) limit = 2
      if (['git', 'git-arrow', 'git-ignore'].includes(scenario)) limit = 1
    }
    if (forks > limit) violations.push(`${scenario} / ${phase}: ${forks} fork(s), expected at most ${limit}`)
    return String(forks).padStart(8)
  })
  console.log(scenario.padEnd(13) + counts.join(''))
}
assert.deepEqual(violations, [])
