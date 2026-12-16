export function setupFilter(tabs: HTMLButtonElement[], panels: HTMLElement[]) {
  const search = document.querySelector<HTMLInputElement>('.filter-settings input')!
  const empty = document.getElementById('no-settings')!
  const previous = new WeakMap<HTMLDetailsElement, boolean>()
  function filter() {
    const query = search.value.trim().toLowerCase()
    for (const [i, panel] of panels.entries()) {
      for (const folder of panel.querySelectorAll<HTMLDetailsElement>('.panel-folder')) {
        const title = folder.querySelector('summary')!.textContent.toLowerCase()
        const rows = [...folder.querySelectorAll<HTMLElement>('[data-search]')]
        const matches = rows.filter(row => row.dataset.search!.toLowerCase().includes(query))
        for (const row of rows) row.hidden = matches.length ? !matches.includes(row) : !title.includes(query)
        folder.hidden = !folder.querySelector('[data-search]:not([hidden])')
        if (query) {
          if (!previous.has(folder)) previous.set(folder, folder.open)
          if (!folder.hidden) folder.open = true
        } else if (previous.has(folder)) {
          folder.open = previous.get(folder)!
          previous.delete(folder)
        }
      }
      tabs[i]!.disabled = !panel.querySelector('.panel-folder:not([hidden])')
    }
    const first = tabs.find(tab => !tab.disabled)
    empty.hidden = !!first
    if (first && !tabs.some(tab => !tab.disabled && tab.getAttribute('aria-selected') === 'true')) first.click()
  }
  search.oninput = () => {
    filter()
    for (const panel of panels) panel.scrollTop = 0
  }
  // Switching the color palette or advanced mode replaces property rows.
  new MutationObserver(records => {
    if (search.value && records.some(r => Array.from(r.addedNodes).some(node =>
      node instanceof HTMLElement && (node.matches('[data-search]') || node.querySelector('[data-search]'))))) filter()
  }).observe(document.getElementById('settings')!, { childList: true, subtree: true })
  return () => {
    search.value = ''
    filter()
  }
}
