import { expect, test } from 'bun:test'

test('the website and README give agents and shell users the same installation instructions', async () => {
  const html = await Bun.file(new URL('../index.html', import.meta.url)).text()
  const readme = await Bun.file(new URL('../../README.md', import.meta.url)).text()
  const instructions = html.split('<section id="install"')[1]!.split('</section>')[0]!
  const docs = readme.split('## Install\n')[1]!.split('### Upgrade')[0]!
  const request = instructions.match(/<p id="agent-prompt">(.+?)<\/p>/)![1]!
  expect(docs).toContain('> ' + request)
  const commands = Array.from(instructions.matchAll(/<pre><code>([^<]+)<\/code><\/pre>/g), match => match[1])
  const examples = Array.from(docs.matchAll(/`{3}(?:bash|zsh)\n([\s\S]*?)\n`{3}/g), match => match[1])
  expect(commands).toHaveLength(5)
  expect(commands).toEqual(examples)
})
