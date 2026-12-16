#!/usr/bin/env bun
import { $ } from 'bun'
import assert from 'node:assert/strict'
import {
  chmodSync, existsSync, lstatSync, mkdtempSync, readdirSync, readFileSync, symlinkSync, writeFileSync,
} from 'node:fs'

// Route both the installer and plugin managers to a snapshot of this checkout.
// Containers run without network access and the checkout is read-only.
const tmp = mkdtempSync('/tmp/jovial-')
const repo = `${tmp}/theme`
const gitconfig = `${tmp}/gitconfig`
await $`git init -qb master ${repo}`
await $`cp jovial.zsh-theme jovial.plugin.zsh ${repo}`
await $`git -C ${repo} add .`
await $`git -C ${repo} -c user.name=Test -c user.email=test@example.org commit -qm fixture`
for (const suffix of ['', '.git']) {
  await $`git config --file ${gitconfig} --add url.file://${repo}.insteadOf https://github.com/zthxxx/jovial${suffix}`
}

const zinit = 'source "$HOME/.zinit/zinit.zsh"'
const antigen = 'source ~/.antigen/antigen.zsh'
const omz = 'source "$ZSH/oh-my-zsh.sh"'
const existing = `# Keep this comment and alias
alias my_cmd='echo hello'
print -r -- loaded > "$HOME/started"
`

function account(name: string) {
  const home = mkdtempSync(`${tmp}/${name}-`)
  const dir = name === 'zdotdir' ? mkdtempSync(`${home}/zsh config-`) : home
  const env = {
    ...process.env,
    HOME: home, USER: 'tester', SHELL: '/usr/bin/zsh', TERM: 'xterm-256color',
    GIT_CONFIG_GLOBAL: gitconfig,
    ...(dir !== home && { ZDOTDIR: dir }),
    ...(name === 'cloneFailure' && { JOVIAL_REPO: `${tmp}/missing` }),
  }
  const rc = `${dir}/.zshrc`
  const backups = () => readdirSync(dir).filter(f => f.startsWith('.zshrc.jovial.bak.'))
  const read = () => readFileSync(rc, 'utf8')
  const install = () => $`timeout 15 bash -s < /repo/installer.sh`.cwd(home).env(env).quiet().nothrow()
  return { home, dir, env, rc, backups, read, install }
}

for (const [name, config] of Object.entries({
  fresh: '',
  plain: existing.trimEnd(),
  zoxide: existing + 'goto_foo() {\n  zi foo\n}\n',
  zdotdir: existing,
  omzTemplate: readFileSync('/opt/omz/templates/zshrc.zsh-template', 'utf8'),
  omz: existing + `export ZSH="$HOME/.oh-my-zsh"
ZSH_THEME="robbyrussell" # my theme
plugins=(
  git
  extract
)
${omz}
`,
  custom: existing + `export ZSH="$HOME/.oh-my-zsh"
ZSH_CUSTOM="$HOME/my custom"
plugins=(git)
${omz}
`,
  zinit: existing + zinit + '\n',
  antigen: existing + antigen + '\nantigen apply\n',
  replace: existing + antigen + '\nantigen theme a\nantigen apply\n',
})) {
  const { home, dir, env, rc, backups, read, install } = account(name)
  const usesOmz = config.includes('oh-my-zsh.sh')
  const hasAlias = config.includes('alias my_cmd=')
  if (config) writeFileSync(rc, config, { mode: 0o640 })
  if (usesOmz) await $`cp -R /opt/omz ${home}/.oh-my-zsh`
  if (config.includes(zinit)) await $`cp -R /opt/zinit ${home}/.zinit`
  if (config.includes(antigen)) {
    await $`mkdir ${home}/.antigen`
    await $`cp /opt/antigen.zsh ${home}/.antigen/`
  }
  console.log(`Installing into ${name}`)
  const first = await install()
  assert.equal(first.exitCode, 0, first.stderr.toString())
  const installed = read()
  if (config) {
    if (hasAlias) assert.ok(installed.includes(existing.trimEnd()))
    assert.equal(lstatSync(rc).mode & 0o777, 0o640)
    assert.equal(backups().length, 1)
    assert.equal(readFileSync(`${dir}/${backups()[0]}`, 'utf8'), config)
  }
  if (home !== dir) assert.ok(!existsSync(`${home}/.zshrc`))
  const second = await install()
  assert.equal(second.exitCode, 0, second.stderr.toString())
  assert.equal(read(), installed)
  assert.equal(backups().length, config ? 1 : 0)
  assert.ok(!existsSync(`${home}/started`), 'Installer executed user startup code')

  const verify = [
    '[[ -n $JOVIAL_VERSION && $PROMPT == *jovial* ]]',
    hasAlias && '[[ $(my_cmd) == hello ]]',
    (usesOmz || config.includes(zinit) || config.includes(antigen)) && '[[ -n $JOVIAL_PLUGIN_VERSION ]]',
    usesOmz && '[[ $ZSH_THEME == jovial && ${plugins[(I)git]} -gt 0 ]]',
  ].filter(Boolean).join(' && ')
  // Managers may cache or compile the startup configuration between sessions.
  for (let start = 0; start < 2; start++) {
    const session = await $`timeout 15 zsh -ic ${verify}`.env(env).cwd(home).quiet().nothrow()
    assert.equal(session.exitCode, 0, `${installed}\n${session.stderr}\n${session.stdout}`)
  }
}

for (const manager of ['zinit', 'antigen']) {
  console.log(`Checking examples/${manager}.zshrc is already configured`)
  const { rc, read, backups, install } = account(manager)
  const example = readFileSync(`examples/${manager}.zshrc`, 'utf8')
  writeFileSync(rc, example)
  const result = await install()
  assert.equal(result.exitCode, 0, result.stderr.toString())
  assert.equal(read(), example)
  assert.deepEqual(backups(), [])
}

for (const [name, config] of Object.entries({
  syntax: 'if true; then',
  prompt: 'PROMPT="custom %~"',
  unknown: 'source "$HOME/setup.zsh"',
  mixed: `${zinit}\n${antigen}\nantigen apply`,
  heredoc: `cat <<'EOF'\nZSH_THEME=robbyrussell\n${omz}\nEOF\n`,
  customDeclaration: `typeset -g ZSH_CUSTOM="$HOME/custom"\n${omz}`,
  quotedTilde: `ZSH_CUSTOM='~/.custom'\n${omz}`,
  shadowedTheme: `ZSH_CUSTOM="$HOME/custom"\n${omz}`,
  conditional: `if true; then\n${omz}\nfi`,
  conditionalPlugins: `if false; then\nplugins=(jovial)\nfi\n${omz}`,
  conditionalZinit: `if true; then\n${zinit}\nfi`,
  conditionalZinitTheme: 'source "$ZINIT_HOME/zinit.zsh"\nif false; then\n  zinit light zthxxx/jovial\nfi',
  conditionalAntigenBundle: `${antigen}\nif false; then\n  antigen bundle zthxxx/jovial\nfi\nantigen apply`,
  conflictingTheme: `ZSH_THEME=foo\n${antigen}\nantigen apply`,
  missingApply: antigen,
  dynamic: `ZSH="$(touch "$HOME/evaluated")"\n${omz}`,
  symlink: existing,
  readOnly: existing,
  cloneFailure: existing,
})) {
  console.log(`Checking refusal for ${name}`)
  const { rc, home, install, read } = account(name)
  if (name === 'symlink') symlinkSync('dotfiles', rc)
  if (name === 'shadowedTheme') {
    await $`mkdir ${home}/custom`
    writeFileSync(`${home}/custom/jovial.zsh-theme`, '# keep')
  }
  writeFileSync(rc, config)
  if (name === 'readOnly') chmodSync(rc, 0o400)
  const before = readdirSync(home, { recursive: true })
  const result = await install()
  assert.equal(result.exitCode, 1)
  assert.match(result.stderr.toString(), /manual installation/i)
  assert.match(result.stderr.toString(), /jovial\.zsh-theme/)
  assert.equal(read(), config)
  assert.equal(lstatSync(rc).isSymbolicLink(), name === 'symlink')
  assert.deepEqual(readdirSync(home, { recursive: true }), before)
  if (name === 'shadowedTheme') assert.equal(readFileSync(`${home}/custom/jovial.zsh-theme`, 'utf8'), '# keep')
}
