import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'
test('second tab needs an explicit transfer and fences the previous owner', async () => {
  const browser = await chromium.launch({ channel: 'chrome' })
  try {
    const context = await browser.newContext()
    const source = await readFile(
      new URL('../sdk/tab-lease.mjs', import.meta.url),
      'utf8',
    )
    await context.route('https://game.test/**', (r) =>
      r.fulfill({
        contentType: 'text/html',
        body:
          '<script type="module">' +
          source +
          ';window.acquireTab=acquireTab</script>',
      }),
    )
    const [a, b] = await Promise.all([context.newPage(), context.newPage()])
    for (const p of [a, b]) await p.goto('https://game.test/')
    await a.evaluate(async () => {
      window.lease = await acquireTab('test', {
        onYield: () => (window.saved = true),
      })
    })
    assert.equal(await b.evaluate(async () => await acquireTab('test')), null)
    assert(
      await b.evaluate(async () => {
        window.lease = await acquireTab('test', { takeover: true })
        return lease.owns()
      }),
    )
    assert(await a.evaluate(() => window.saved && !lease.owns()))
    await b.evaluate(() => lease.release())
    assert(await a.evaluate(async () => (await acquireTab('test')).owns()))
  } finally {
    await browser.close()
  }
})
