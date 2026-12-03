import test from 'node:test';
import assert from 'node:assert/strict';
import { createMultiplayer, createSocial } from '../sdk/multiplayer.js';
import { runtimeConfig } from '../cli/workspace.mjs';
const context = {
  matchId: 'm',
  ticket: 't',
  role: 0,
  wsUrl: 'wss://example.org/ws/m',
};
test('lobby keeps private membership separate from share URL, refreshes and rematches', async () => {
  const seen = [];
  const mp = createMultiplayer({
    game: 'pong',
    inviteBase: 'https://example.org/play/pong',
    pollMs: 1,
    request: async (body) => {
      seen.push(body);
      if (body.action === 'cancel') return { status: 'cancelled' };
      return {
        status: body.action === 'create' ? 'waiting' : 'matched',
        code: body.action === 'rematch' ? 'NEXT' : 'ROOM',
        member: 'private',
        context,
      };
    },
  });
  await mp.createRoom((code) => assert.equal(code, 'ROOM'));
  assert.equal(mp.inviteURL(), 'https://example.org/play/pong?room=ROOM');
  assert.deepEqual(await mp.refreshContext(), context);
  await mp.rematch();
  assert.match(mp.inviteURL(), /NEXT$/);
  await mp.cancel();
  assert.deepEqual(
    seen.map((x) => x.action),
    ['create', 'poll', 'poll', 'rematch', 'cancel'],
  );
  assert.equal(seen[1].member, 'private');
  assert.throws(() => mp.inviteURL());
});
test('cancel interrupts polling and an unavailable social host exposes no actions', async () => {
  const mp = createMultiplayer({
    game: 'pong',
    pollMs: 1,
    request: async () => ({ status: 'waiting', code: 'X', member: 'Y' }),
  });
  await assert.rejects(
    mp.findMatch(() => mp.cancel()),
    { name: 'AbortError' },
  );
  const social = createSocial();
  assert.deepEqual(await social.capabilities(), []);
  social.registerSocial(async (action, data) => [action, data]);
  assert.deepEqual(await social.openProfile('25'), [
    'openProfile',
    { playerId: '25' },
  ]);
});
test('external runtime receives public lobby configuration only', () => {
  const c = runtimeConfig(
    {
      slug: 'pong',
      multiplayer: {
        origin: 'https://example.org',
        component: 'private.wasm',
        bots: true,
      },
    },
    'portal',
  );
  assert.equal(c.multiplayer.bots, true);
  assert.equal(c.multiplayer.component, undefined);
});
