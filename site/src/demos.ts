export interface CommandPreset {
  name: string
  command: string
}

export interface TerminalPreset {
  key: 'project' | 'python' | 'node' | 'git'
  name: string
  path: string
  label: string
  commands: readonly CommandPreset[]
}

export const presets: Record<TerminalPreset['key'], TerminalPreset> = {
  project: {
    key: 'project', name: 'Project', path: '/home/zthxxx/Project', label: '~/Project',
    commands: [
      { name: 'List projects', command: 'ls -la ~/Project' },
      { name: 'Run Python', command: 'cd ~/Project/python-demo && python3 hello.py' },
      { name: 'Run Node.js', command: 'cd ~/Project/node-demo && node index.js' },
      { name: 'Check Git status', command: 'cd ~/Project/git-demo && git status --short' },
    ],
  },
  python: {
    key: 'python', name: 'Python', path: '/home/zthxxx/Project/python-demo', label: '~/Project/python-demo',
    commands: [
      { name: 'Run Python', command: 'python hello.py' },
      { name: 'Activate venv', command: 'source venv/bin/activate' },
      { name: 'Git status', command: 'git status --short' },
      { name: 'Read the example', command: 'cat hello.py' },
    ],
  },
  node: {
    key: 'node', name: 'Node.js', path: '/home/zthxxx/Project/node-demo', label: '~/Project/node-demo',
    commands: [
      { name: 'Run Node.js', command: 'node index.js' },
      { name: 'Project settings', command: 'cat package.json' },
      { name: 'Git status', command: 'git status --short' },
      { name: 'Read the example', command: 'cat index.js' },
    ],
  },
  git: {
    key: 'git', name: 'Git', path: '/home/zthxxx/Project/git-demo', label: '~/Project/git-demo',
    commands: [
      { name: 'Git status', command: 'git status --short' },
      { name: 'Show changes', command: 'git --no-pager diff' },
      { name: 'Commit history', command: 'git --no-pager log --oneline -5' },
      { name: 'Branches', command: 'git --no-pager branch' },
    ],
  },
}

export const defaultPresets = [presets.project, presets.python, presets.node, presets.git]
