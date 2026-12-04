// One mounted player per host. Register the handshake before navigation so a
// cached frame can answer immediately. The caller owns routing and UI.
export function createSoloHost(container, {onReady, onReturn, onPlaying} = {}) {
  const doc = container.ownerDocument
  const view = doc.defaultView
  let session

  function close(restoreFocus = true) {
    if (!session) return false
    const {frame, receive, trigger} = session
    session = undefined
    view.removeEventListener('message', receive)
    frame.remove()
    onPlaying?.(false)
    if (restoreFocus) trigger?.focus()
    return true
  }

  function open({url, slug, title, trigger = doc.activeElement}) {
    const address = new URL(url, doc.baseURI)
    if (!['http:', 'https:'].includes(address.protocol) || !slug) throw Error('Invalid game address or slug')
    const {origin} = address
    close(false)
    const frame = doc.createElement('iframe')
    frame.title = title
    frame.sandbox = 'allow-scripts allow-same-origin'
    frame.allow = 'autoplay; fullscreen'
    frame.allowFullscreen = true
    frame.referrerPolicy = 'no-referrer'

    function receive(event) {
      const peer = frame.contentWindow
      if (session?.frame !== frame || !peer || event.source !== peer || event.origin !== origin ||
          event.data?.version !== 1 || event.data.slug !== slug) return
      if (event.data.type === 'dg:solo-ready') {
        peer.postMessage({type:'dg:solo-host', version:1, slug}, origin)
        onReady?.()
      } else if (event.data.type === 'dg:solo-return') {
        close()
        onReturn?.()
      }
    }

    session = {frame, receive, trigger}
    view.addEventListener('message', receive)
    try {
      frame.src = address.href
      onPlaying?.(true)
      container.append(frame)
      frame.focus()
    } catch (error) {
      close()
      throw error
    }
  }

  return {open, close, dispose: () => close(false)}
}
