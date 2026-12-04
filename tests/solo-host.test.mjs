import test from 'node:test'
import assert from 'node:assert/strict'
import {createSoloHost} from '../sdk/solo-host.mjs'

test('replacement, validated handshake, single return, restored focus and teardown', () => {
  const listeners = new Set(), frames = new Set(), sent = []
  let focused = 0, returns = 0
  const doc = {
    activeElement: {focus: () => focused++},
    defaultView: {
      addEventListener: (_, fn) => listeners.add(fn),
      removeEventListener: (_, fn) => listeners.delete(fn)
    },
    createElement() {
      return {
        contentWindow: {postMessage: (...args) => sent.push(args)},
        remove() { frames.delete(this) },
        focus() {}
      }
    }
  }
  const host = createSoloHost({ownerDocument:doc, append: frame => frames.add(frame)}, {onReturn: () => returns++})
  const game = {url:'https://example.org/play', slug:'demo', title:'Demo'}
  host.open(game)
  const old = [...frames][0].contentWindow
  host.open(game)
  assert.equal(frames.size, 1)
  assert.equal(listeners.size, 1)
  const source = [...frames][0].contentWindow, origin = 'https://example.org'
  const data = {type:'dg:solo-ready', version:1, slug:game.slug}
  const send = overrides => listeners.forEach(fn => fn({source, origin, data, ...overrides}))
  send({source:old})
  send({origin:'https://other.example'})
  send({data:{...data, slug:'other'}})
  send({data:{...data, version:2}})
  assert.deepEqual(sent, [])
  send({})
  assert.deepEqual(sent, [[{...data, type:'dg:solo-host'}, origin]])
  send({data:{...data, type:'dg:solo-return'}})
  assert.equal(returns, 1)
  assert.equal(focused, 1)
  assert.equal(host.close(), false)
  host.open(game)
  host.dispose()
  assert.equal(frames.size + listeners.size, 0)
  assert.equal(focused, 1)
})
