import type { GameEvent } from '../protocol';
export function recordKey(config: DGConfig) {
  return 'dg_best_' + config.slug + '_' + config.rulesVersion;
}
export function productFields(e: GameEvent) {
  return {
    game: e.game,
    build: e.build,
    mode: e.mode,
    rules_version: e.rulesVersion,
    ...(e.reason ? { reason: e.reason, active_ms: e.activeMs } : {}),
    ...e.score,
    ...e.metrics,
  };
}
// Keep the game usable after a missing vendor callback. Ignore callbacks from expired requests.
export function callbackAd(
  start: (done: (granted: boolean) => void) => void,
  cleanup = () => {},
) {
  return new Promise<boolean>((resolve) => {
    let settled = false;
    const timer = setTimeout(() => done(false), 120000);
    function done(granted: boolean) {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      cleanup();
      resolve(granted);
    }
    try {
      start(done);
    } catch {
      done(false);
    }
  });
}
export function bounded<T>(promise: Promise<T>, ms = 5000): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error('Platform unavailable')), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      },
    );
  });
}
