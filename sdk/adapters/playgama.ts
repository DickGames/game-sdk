import type { Adapter, Hooks } from '../protocol';
import { bounded, callbackAd, recordKey, productFields } from './external';
export function makeAdapter(config: DGConfig): Adapter {
  const bridge = (window as any).bridge,
    key = recordKey(config);
  let initialized = false,
    hooks: Hooks;
  const onPause = (v: boolean) => { console.info('[Playgama pause]', v); hooks.pause(v); },
    onAudio = (v: boolean) => {
      console.info('[Playgama audio]', v);
      hooks.mute(!v);
    };
  return {
    async init(callbacks) {
      hooks = callbacks;
      await bounded(bridge.initialize());
      initialized = true;
      bridge.platform.on('pause_state_changed', onPause);
      bridge.platform.on('audio_state_changed', onAudio);
      hooks.pause(!!bridge.platform.isPaused);
      hooks.mute(bridge.platform.isAudioEnabled === false);
    },
    event(e) {
      if (!initialized) return;
      if (e.kind === 'game_ready') bridge.platform.sendMessage('game_ready');
      else bridge.analytics.send(e.kind, productFields(e));
    },
    active(playing) {
      if (initialized)
        bridge.platform.sendMessage(
          playing ? 'gameplay_started' : 'gameplay_stopped',
        );
    },
    language: () => bridge.platform.language,
    inputMode: () => bridge.device.type === 'mobile' || bridge.device.type === 'tablet' ? 'touch' : 'pointer',
    progress: (percent) => { if (initialized) bridge.setGameLoadingProgress(percent); },
    async loadData(name) { return bridge.storage.get(name); },
    async saveData(name, value) { await bridge.storage.set(name, value); },
    async load() {
      return initialized ? await bridge.storage.get(key) : null;
    },
    async save(score) {
      if (initialized) await bridge.storage.set(key, score);
    },
    async rank(value) {
      if (
        initialized &&
        config.enableLeaderboard !== false &&
        config.leaderboard &&
        bridge.leaderboards.type !== 'not_available'
      )
        await bridge.leaderboards.setScore(config.leaderboard, value);
    },
    canShowLeaders: () =>
      initialized &&
      ['native_popup', 'in_game'].includes(bridge.leaderboards.type),
    async leaders() {
      if (bridge.leaderboards.type === 'native') return null;
      if (bridge.leaderboards.type === 'native_popup') {
        await bridge.leaderboards.showNativePopup(config.leaderboard);
        return null;
      }
      const entries = await bridge.leaderboards.getEntries(config.leaderboard);
      return entries
        .slice(0, 10)
        .map((v: any) => ({
          name: v.playerName || v.name || 'Игрок',
          score: v.score,
        }));
    },
    creditBeforeResume: true,
    canReward: () =>
      initialized &&
      config.enableAds !== false &&
      bridge.advertisement.isRewardedSupported,
    async ad(reward) {
      if (!initialized || config.enableAds === false) return false;
      const ads = bridge.advertisement;
      if (!(reward ? ads.isRewardedSupported : ads.isInterstitialSupported))
        return false;
      const event = reward
        ? 'rewarded_state_changed'
        : 'interstitial_state_changed';
      let listener: (v: string) => void;
      return callbackAd(
        (done) => {
          listener = (state) => {
            console.info('[Playgama ad]', event, state);
            // The platform owns pause and mute until the overlay closes.
            // Credit a confirmed reward even if close or resume arrives late.
            if (reward && state === 'rewarded') done(true);
            if (state === 'closed' || state === 'failed') done(false);
          };
          ads.on(event, listener);
          if (reward) ads.showRewarded();
          else ads.showInterstitial();
        },
        () => ads.off(event, listener),
      );
    },
    dispose() {
      if (initialized) {
        bridge.platform.off('pause_state_changed', onPause);
        bridge.platform.off('audio_state_changed', onAudio);
      }
    },
  };
}
