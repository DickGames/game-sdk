import type { Adapter } from '../protocol';
import { bounded, callbackAd, recordKey } from './external';
async function encryptScore(value: number, encodedKey: string) {
  const bytes = Uint8Array.from(atob(encodedKey), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey(
    'raw',
    bytes,
    { name: 'AES-GCM' },
    false,
    ['encrypt'],
  );
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    new TextEncoder().encode(String(value)),
  );
  return btoa(String.fromCharCode(...iv, ...new Uint8Array(encrypted)));
}
export function makeAdapter(config: DGConfig): Adapter {
  const sdk = (window as any).CrazyGames?.SDK,
    key = recordKey(config);
  let initialized = false,
    settings: ((v: { muteAudio: boolean }) => void) | undefined;
  return {
    async init(hooks) {
      if (!document.body && document.readyState === 'loading') {
        await new Promise<void>((resolve) =>
          document.addEventListener('DOMContentLoaded', () => resolve(), {
            once: true,
          }),
        );
      }
      await bounded(sdk.init());
      initialized = true;
      settings = (v) => hooks.mute(!!v.muteAudio);
      sdk.game.addSettingsChangeListener?.(settings);
      settings(sdk.game.settings || {});
      sdk.game.loadingStart?.();
    },
    event(e) {
      if (initialized && e.kind === 'game_ready') sdk.game.loadingStop?.();
    },
    active(v) {
      if (initialized) {
        if (v) sdk.game.gameplayStart();
        else sdk.game.gameplayStop();
      }
    },
    async loadData(name) { const value = await sdk.data.getItem(name); return value == null ? null : JSON.parse(value); },
    async saveData(name, value) { await sdk.data.setItem(name, JSON.stringify(value)); },
    async load() {
      return initialized
        ? JSON.parse((await sdk.data.getItem(key)) || 'null')
        : null;
    },
    async save(score) {
      if (initialized) await sdk.data.setItem(key, JSON.stringify(score));
    },
    async rank(value) {
      if (
        initialized &&
        config.enableLeaderboard &&
        config.leaderboardEncryptionKey &&
        sdk.user?.submitScore
      )
        await sdk.user.submitScore({
          score: value,
          encryptedScore: await encryptScore(
            value,
            config.leaderboardEncryptionKey,
          ),
        });
    },
    canReward: () =>
      initialized && config.enableAds === true && !!sdk?.ad?.requestAd,
    async ad(reward) {
      if (!initialized || config.enableAds !== true) return false;
      return callbackAd((done) =>
        sdk.ad.requestAd(reward ? 'rewarded' : 'midgame', {
          adFinished: () => done(reward),
          adError: () => done(false),
        }),
      );
    },
    dispose() {
      if (settings) sdk.game.removeSettingsChangeListener?.(settings);
    },
  };
}
