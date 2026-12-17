export const configStart = '# BEGIN Jovial configuration'
export const configEnd = '# END Jovial configuration'
const editor = 'https://jovial.zthxxx.me/#customization'
const readme = 'https://github.com/zthxxx/jovial/blob/master/README.md'

export function formatConfig(settings: string) {
  return [
    configStart,
    '# Add this block to ~/.zshrc immediately after loading Jovial.',
    '# Edit online at ' + editor,
    '# Jovial detects the terminal background and picks the matching palette.',
    '',
    settings,
    configEnd,
  ].join('\n')
}

export function agentRequest(code: string) {
  const prompt = 'Please read ' + readme + ' and apply the Jovial theme settings below to my `~/.zshrc` after loading Jovial, keep background detection automatic, preserve my other settings, and verify the prompt in a fresh Zsh session.'
  return [prompt, '', '```zsh', code, '```'].join('\n')
}
