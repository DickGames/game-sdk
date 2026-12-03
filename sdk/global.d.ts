type DGScore = Record<string, number>;
interface DGConfig {
  slug: string;
  build: string;
  rulesVersion: string;
  target: string;
  score: { field: string; order: 'asc' | 'desc' }[];
  leaderboard?: string;
  enableLeaderboard?: boolean;
  enableAds?: boolean;
  metricaId?: number;
  leaderboardEncryptionKey?: string;
  apiOrigin?: string;
}
interface DickGamesSDK {
  readonly best: DGScore | null;
  readonly target: string;
  ready(): void;
  startRun(mode?: 'normal' | 'training'): void;
  pause(reason: string): void;
  resume(reason: string): void;
  finish(score: DGScore, reason: string, metrics?: DGScore): boolean;
  abandon(reason: string): void;
  whenExitQueued?(): Promise<void>;
  setAssisted(): void;
  importBest(score: DGScore): void;
  onBest(fn: (score: DGScore) => void): () => void;
  onPlatformPause(fn: (paused: boolean) => void): () => void;
  onMute(fn: (muted: boolean) => void): () => void;
  canReward(): boolean;
  rewarded(): Promise<boolean>;
  interstitial(): Promise<void>;
  stepper(
    stepSeconds: number,
    maxDeltaSeconds: number,
  ): {
    reset(): void;
    advance(seconds: number, step: () => boolean | void): number;
  };
  dispose(): void;
}
interface Window {
  DickGames?: DickGamesSDK;
  DG_CONFIG?: DGConfig;
}
