import { defaultPresets, type TerminalPreset } from '../demos.ts'
import { shellQuote, type Environment } from '../runtime.ts'
import { TerminalTab } from '../terminal-tab.ts'
import { terminalTheme } from '../theme.ts'
import { generateConfig, type Values } from './options.ts'

// A private ZDOTDIR runs the same code that Copy code puts on the clipboard.
// Never send settings to a foreground command or change the main tabs' .zshrc.
function previewShell(preset: TerminalPreset, settings: Values) {
  const rc = [
    'rm -- "$ZDOTDIR/.zshrc" && rmdir -- "$ZDOTDIR"',
    'unset ZDOTDIR',
    'source "$HOME/.zshenv"',
    'source "$HOME/.local/share/zinit/plugins/zthxxx---jovial/jovial.zsh-theme"',
    generateConfig(settings),
    'source "$HOME/.config/jovial-preview.zsh"',
  ].join('\n')
  const launch = [
    'cd -- ' + shellQuote(preset.path),
    'ZDOTDIR=$(mktemp -d)',
    'print -r -- ' + shellQuote(rc) + ' > "$ZDOTDIR/.zshrc"',
    'export ZDOTDIR',
    'exec /bin/zsh -i',
  ].join(' && ')
  return { file: '/bin/su', args: ['-l', 'zthxxx', '-c', launch] }
}

export function setupPreview(restart: () => void) {
  const terminal = document.getElementById('custom-terminal')!
  const panels = document.querySelector<HTMLElement>('#custom-panels')!
  const state = document.querySelector<HTMLElement>('#custom-state')!
  const retry = document.querySelector<HTMLButtonElement>('#retry-preview')!
  const path = document.querySelector<HTMLSelectElement>('#preview-path')!
  for (const preset of defaultPresets) path.add(new Option(preset.label, preset.key))
  path.value = 'git'
  const compact = matchMedia('(max-width: 540px)')
  function updateLabels() {
    defaultPresets.forEach((preset, index) => {
      path.options[index]!.text = compact.matches ? preset.label.split('/').at(-1)! : preset.label
    })
  }
  updateLabels()
  compact.addEventListener('change', updateLabels)

  let environment: Promise<Environment> | undefined
  let settings: Values = {}
  let visible = false
  let pending = true
  let sequence = 0
  let failedBoot = false
  let edited = false
  let current: TerminalTab | undefined
  let staging: TerminalTab | undefined
  let timer: ReturnType<typeof setTimeout>

  function render() {
    if (!environment || !visible || !pending) return
    pending = false
    const preset = defaultPresets[path.selectedIndex]!
    const tab = new TerminalTab('custom-' + ++sequence, preset, environment, () => {
      if (staging !== tab && (current !== tab || staging || pending)) return
      if (tab.state === 'ready') {
        const old = current
        current = tab
        staging = undefined
        edited = false
        tab.panel.inert = false
        tab.panel.style.opacity = ''
        state.hidden = retry.hidden = true
        void old?.dispose()
      } else if (tab.state === 'exited' || tab.state === 'error') {
        state.textContent = tab.error || 'Preview shell closed'
        state.hidden = retry.hidden = false
        if (staging === tab) {
          staging = undefined
          void tab.dispose()
        }
      }
    }, previewShell(preset, settings))
    staging = tab
    if (settings.JOVIAL_THEME_MODE) terminal.dataset.theme = settings.JOVIAL_THEME_MODE
    else delete terminal.dataset.theme
    tab.term.options.theme = terminalTheme(terminal)
    tab.panel.removeAttribute('role')
    tab.panel.removeAttribute('aria-labelledby')
    tab.panel.inert = true
    tab.panel.style.opacity = '0'
    tab.term.onKey(() => { if (current === tab) edited = true })
    tab.panel.addEventListener('paste', () => { if (current === tab) edited = true })
    panels.append(tab.panel)
    tab.show(false)
  }

  function schedule() {
    clearTimeout(timer)
    void staging?.dispose()
    staging = undefined
    pending = true
    state.textContent = current ? 'Updating…' : 'Loading preview…'
    state.hidden = false
    retry.hidden = true
    timer = setTimeout(render, 150)
  }

  retry.onclick = () => failedBoot ? restart() : schedule()
  const tryGit = document.getElementById('try-git')!
  function updateShortcut() {
    tryGit.textContent = path.value === 'project' ? 'Try Git' : 'Back to Project'
  }
  updateShortcut()
  path.onchange = () => {
    updateShortcut()
    schedule()
  }
  tryGit.onclick = () => {
    path.value = path.value === 'project' ? 'git' : 'project'
    path.dispatchEvent(new Event('change'))
  }
  new IntersectionObserver(entries => {
    visible = entries.at(-1)!.isIntersecting
    if (visible) render()
    else if (staging) schedule()
  }, { rootMargin: '160px' }).observe(panels)
  new ResizeObserver(() => {
    if (!panels.clientWidth) return
    // Reflow can wrap a previous right prompt onto the next row. Start clean
    // on width changes unless the visitor has begun using this shell.
    const cols = current?.term.cols
    current?.resize()
    if (!edited && cols !== current?.term.cols) schedule()
    staging?.resize()
  }).observe(panels)

  return {
    connect(ready: Promise<Environment>) {
      environment = ready
      failedBoot = false
      void ready.catch(() => {
        if (environment === ready) failedBoot = true
      })
      schedule()
    },
    async disconnect() {
      clearTimeout(timer)
      environment = undefined
      const previous = [current, staging]
      current = staging = undefined
      await Promise.all(previous.map(tab => tab?.dispose()))
    },
    update(values: Values) {
      settings = values
      schedule()
    },
  }
}
