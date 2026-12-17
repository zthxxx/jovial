import { decodeShare, encodeShare } from './share.ts'
import { normalizeOrders } from './order.ts'
import type { Values } from './options.ts'

export function setupLinks(current: () => Values, load: (values: Values, first: boolean) => void) {
  const button = document.querySelector<HTMLButtonElement>('#share-options')!
  const label = button.querySelector('span')!
  const notice = document.getElementById('share-notice')!
  const section = document.getElementById('customization')!
  let reset: ReturnType<typeof setTimeout>

  function message(text: string) {
    notice.textContent = text
    notice.hidden = !text
  }

  button.onclick = async () => {
    message('')
    clearTimeout(reset)
    const link = encodeShare(current()).then(hash => location.origin + location.pathname + hash)
    try {
      // WebKit requires clipboard access during the click, before compression completes.
      if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
        const text = link.then(url => new Blob([url], { type: 'text/plain' }))
        await navigator.clipboard.write([new ClipboardItem({ 'text/plain': text })])
      } else {
        await navigator.clipboard.writeText(await link)
      }
      label.textContent = 'Copied!'
      reset = setTimeout(() => { label.textContent = 'Share' }, 1800)
    } catch {
      const url = await link.catch(() => '')
      if (!url) {
        message('Could not create a link. You can still copy the .zshrc settings.')
        return
      }
      message('Copy this link to share your settings.')
      const field = document.createElement('input')
      field.readOnly = true
      field.setAttribute('aria-label', 'Share link')
      field.value = url
      notice.append(field)
      field.select()
    }
  }

  async function open(first: boolean) {
    const hash = location.hash
    if (!hash.startsWith('#customization/')) return
    const before = current()
    try {
      const values = await decodeShare(hash)
      if (hash !== location.hash || !values) return
      message('')
      load(normalizeOrders(values), first && current() === before)
    } catch {
      if (hash !== location.hash) return
      message('This share link is incomplete or unsupported. Your settings are unchanged.')
    }
    section.scrollIntoView({ block: 'start' })
  }
  window.addEventListener('hashchange', () => { void open(false) })
  void open(true)
}
