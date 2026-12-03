import { makeAdapter } from '@dg/adapter';
import type { Adapter, GameEvent } from './protocol';
import { id, optional, session } from './protocol';

const channel = 'dg-host-v1';
export function bindPortalFrame(frame: HTMLIFrameElement, config: DGConfig) {
  const adapter: Adapter = makeAdapter(config);
  let port: MessagePort | undefined;
  const opening = adapter
    .init({ pause: () => {}, mute: () => {} })
    .catch(() => {});
  const launchId = id();
  const sessionId = session();
  // Count navigation even if the game bundle fails before its first frame.
  let cancelled = false;
  void opening.then(() => {
    if (!cancelled)
      adapter.event({
        eventId: id(),
        kind: 'game_opened',
        at: new Date().toISOString(),
        game: config.slug,
        build: config.build,
        launchId,
        sessionId,
        mode: 'default',
        rulesVersion: config.rulesVersion,
      });
  });
  function connect(e: MessageEvent) {
    if (
      e.origin !== location.origin ||
      e.source !== frame.contentWindow ||
      e.data?.channel !== channel ||
      e.data?.game !== config.slug
    )
      return;
    const client = e.ports[0];
    if (!client) return;
    port?.close();
    port = client;
    client.onmessage = async ({ data }) => {
      const { method, args, seq } = data || {};
      try {
        await opening;
        let result;
        if (method === 'event') {
          const event: GameEvent = args;
          if (
            event.game !== config.slug ||
            event.rulesVersion !== config.rulesVersion ||
            event.build !== config.build
          )
            throw Error('game mismatch');
          if (event.kind !== 'game_opened')
            adapter.event({ ...event, launchId, sessionId });
        } else if (method === 'queued') result = true;
        else if (method === 'load') result = await adapter.load();
        else if (method === 'save') result = await adapter.save(args);
        else if (method === 'active') adapter.active(args === true);
        else throw Error('unknown method');
        if (seq) client.postMessage({ seq, result });
      } catch {
        if (seq) client.postMessage({ seq, error: true });
      }
    };
    client.start();
    client.postMessage({ connected: true });
  }
  window.addEventListener('message', connect);
  return () => {
    cancelled = true;
    window.removeEventListener('message', connect);
    // Drain the final game message queued by the exit gesture before closing the port.
    setTimeout(() => {
      port?.close();
      adapter.dispose?.();
    }, 100);
  };
}

export function childAdapter(config: DGConfig): Adapter {
  let port: MessagePort | undefined,
    seq = 0;
  const pending = new Map<number, (value: unknown) => void>();
  function call(method: string, args?: unknown, timeoutMs = 8000) {
    if (!port) return Promise.resolve(null);
    const n = ++seq;
    return new Promise<any>((resolve, reject) => {
      const timeout = setTimeout(() => {
        pending.delete(n);
        reject(Error('Host timeout'));
      }, timeoutMs);
      pending.set(n, (reply: any) => {
        clearTimeout(timeout);
        reply.error ? reject(Error('Host unavailable')) : resolve(reply.result);
      });
      port!.postMessage({ seq: n, method, args });
    });
  }
  return {
    init() {
      return new Promise<void>((resolve) => {
        const deadline = setTimeout(() => {
          port?.close();
          port = undefined;
          resolve();
        }, 3000);
        const pair = new MessageChannel();
        port = pair.port1;
        port.onmessage = ({ data }) => {
          if (data.connected) {
            clearTimeout(deadline);
            resolve();
            return;
          }
          pending.get(data.seq)?.(data);
          pending.delete(data.seq);
        };
        parent.postMessage({ channel, game: config.slug }, location.origin, [
          pair.port2,
        ]);
      });
    },
    event(e) {
      port?.postMessage({ method: 'event', args: e });
    },
    active(value) {
      port?.postMessage({ method: 'active', args: value });
    },
    // FIFO on this MessagePort guarantees that the host queued earlier game events.
    whenExitQueued: () => call('queued', undefined, 300).then(() => {}, () => {}),
    load: () => call('load'),
    save: (score) => call('save', score),
    dispose() {
      optional(() => port?.close());
    },
  };
}
