export const configStart = '# BEGIN Jovial configuration'
export const configEnd = '# END Jovial configuration'
const editor = 'https://jovial.zthxxx.me/#customization'
const readme = 'https://github.com/zthxxx/jovial/blob/master/README.md'

function block(position: 'before' | 'after', settings: string) {
  return [
    configStart,
    '# Add this block to ~/.zshrc immediately ' + position + ' loading Jovial.',
    '# Edit online at ' + editor,
    position === 'before'
      ? '# Set the mode here to skip automatic background detection.'
      : '# Start a new Zsh session to see your changes.',
    settings,
    configEnd,
  ].join('\n')
}

export function formatConfig({ before, after }: { before: string, after: string }) {
  const blocks = []
  if (before) blocks.push(block('before', before))
  if (after || !before) blocks.push(block('after', after || '# Jovial is using its default settings.'))
  return blocks.join('\n\n')
}

export function agentRequest(code: string) {
  const prompt = 'Please read ' + readme + ' and apply the Jovial theme settings below to my `~/.zshrc` at the indicated locations, preserve my other settings, and verify the prompt in a fresh Zsh session.'
  return [prompt, '', '```zsh', code, '```'].join('\n')
}
