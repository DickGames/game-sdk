// One interactive surface per origin and game. Web Locks arbitrate concurrent
// opens. A storage fence also protects a suspended tab after a forced takeover.
// Account-wide exclusivity still requires server-side fencing.
export async function acquireTab(
  name,
  { takeover = false, onYield = () => {} } = {},
) {
  const key = 'game.tab.' + name,
    id = crypto.randomUUID()
  const read = () => {
    try {
      return localStorage.getItem(key)
    } catch {
      return null
    }
  }
  const write = (value) => {
    try {
      localStorage.setItem(key, value)
    } catch {}
  }
  let active = false,
    unlock,
    channel
  const done = new Promise((resolve) => {
    unlock = resolve
  })
  function release() {
    if (!active) return
    active = false
    removeEventListener('storage', check)
    channel?.close()
    if (read() === id) write('')
    unlock()
  }
  function owns() {
    const current = read()
    return active && (!current || current === id)
  }
  async function yieldTab() {
    if (!active) return
    try {
      await onYield()
    } finally {
      release()
    }
  }
  function check() {
    if (active && !owns()) void yieldTab()
  }
  if (typeof BroadcastChannel !== 'undefined')
    channel = new BroadcastChannel(key)
  if (takeover) channel?.postMessage('yield')
  if (navigator.locks) {
    const request = (options) =>
      new Promise((resolve, reject) => {
        navigator.locks
          .request(key, options, (lock) => {
            resolve(!!lock)
            if (lock) return done
          })
          .catch((error) => {
            if (active) void yieldTab()
            reject(error)
          })
      })
    let acquired = await request({ ifAvailable: true })
    if (!acquired && takeover) {
      try {
        acquired = await request({ signal: AbortSignal.timeout(1600) })
      } catch (error) {
        if (error.name !== 'TimeoutError' && error.name !== 'AbortError')
          throw error
      }
      if (!acquired) acquired = await request({ steal: true })
    }
    if (!acquired) {
      channel?.close()
      return null
    }
  } else if (read() && !takeover) {
    channel?.close()
    return null
  }
  active = true
  write(id)
  addEventListener('storage', check)
  if (channel)
    channel.onmessage = (e) => {
      if (e.data === 'yield') void yieldTab()
    }
  return { id, owns, release }
}
