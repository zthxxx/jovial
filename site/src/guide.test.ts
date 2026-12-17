import { expect, test } from 'bun:test'

test('the overview and homepage quote the README medians for the large Git repository', async () => {
  const html = await Bun.file(new URL('../index.html', import.meta.url)).text()
  const readme = await Bun.file(new URL('../../README.md', import.meta.url)).text()
  const rows = readme.split('## Benchmark\n')[1]!.split('\n')
    .filter(line => line.startsWith('| 100,000 tracked files |'))
    .map(line => line.replaceAll('**', '').split('|').map(cell => cell.trim()))
  const median = (operation: string) => rows.find(row => row[2] === operation)![3]!
  const prompt = median('New prompt')
  const badge = html.split('<a id="benchmark"')[1]!.split('</a>')[0]!

  expect(readme.split('## TOC')[0]).toContain(`**${prompt}**`)
  expect(html).toContain(`href="#benchmark">~${parseFloat(prompt).toFixed(1)}ms</a>`)
  expect(badge).toContain(`<strong>${prompt}</strong>`)
  expect(badge).toContain(`${median('Redraw')} to redraw`)
})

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
