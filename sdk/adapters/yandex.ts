import type { Adapter, Hooks } from '../protocol';
import { bounded, callbackAd, recordKey, productFields } from './external';
export function makeAdapter(config: DGConfig): Adapter {
  let api: any, player: any, hooks: Hooks;
  const globals = window as any,
    key = recordKey(config);
  const pause = () => hooks.pause(true),
    resume = () => hooks.pause(false);
  return {
    async init(listeners) {
      hooks = listeners;
      api = await bounded(globals.YaGames.init());
      api.on?.('game_api_pause', pause);
      api.on?.('game_api_resume', resume);
    },
    active(value) {
      const g = api?.features?.GameplayAPI;
      if (value) g?.start();
      else g?.stop();
    },
    event(e) {
      if (e.kind === 'game_ready') api?.features?.LoadingAPI?.ready();
      if (config.metricaId)
        globals.ym?.(config.metricaId, 'reachGoal', e.kind, productFields(e));
    },
    language: () => api?.environment?.i18n?.lang,
    inputMode: () => api?.deviceInfo?.isMobile?.() || api?.deviceInfo?.isTablet?.() ? 'touch' : 'pointer',
    async loadData(name) { player ||= await api?.getPlayer(); return (await player?.getData([name]))?.[name] ?? null; },
    async saveData(name, value) { player ||= await api?.getPlayer(); await player?.setData({ [name]: value }); },
    async load() {
      player ||= await api?.getPlayer();
      return (await player?.getData([key]))?.[key] || null;
    },
    async save(score) {
      player ||= await api?.getPlayer();
      await player?.setData({ [key]: score });
    },
    async rank(value) {
      if (
        config.enableLeaderboard !== false &&
        config.leaderboard &&
        (await api?.isAvailableMethod('leaderboards.setScore'))
      )
        await api.leaderboards.setScore(config.leaderboard, value);
    },
    canShowLeaders: () => !!api?.leaderboards?.getEntries,
    async leaders() {
      const data = await api.leaderboards.getEntries(config.leaderboard, {
        quantityTop: 10,
        includeUser: false,
      });
      return data.entries.map((entry: any) => ({
        name: entry.player.publicName || 'Игрок',
        score: entry.score,
      }));
    },
    canReward: () =>
      config.enableAds !== false && !!api?.adv?.showRewardedVideo,
    async ad(reward) {
      if (config.enableAds === false || !api?.adv) return false;
      return callbackAd((done) => {
        let granted = false;
        if (reward)
          api.adv.showRewardedVideo({
            callbacks: {
              onRewarded: () => {
                granted = true;
              },
              onClose: () => done(granted),
              onError: () => done(false),
            },
          });
        else
          api.adv.showFullscreenAdv({
            callbacks: {
              onClose: () => done(false),
              onError: () => done(false),
              onOffline: () => done(false),
            },
          });
      });
    },
    dispose() {
      api?.off?.('game_api_pause', pause);
      api?.off?.('game_api_resume', resume);
    },
  };
}
