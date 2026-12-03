type DGScore = Record<string, number>;
interface DGMatchContext {
  matchId: string;
  role: number;
  ticket: string;
  wsUrl: string;
}
interface DGMultiplayer {
  playBot(): Promise<DGMatchContext>;
  connectMatch<T = unknown>(options: {
    context?: DGMatchContext;
    refreshContext?: () => Promise<DGMatchContext>;
    onContext?: (context: DGMatchContext) => void;
    onState: (view: T, message: unknown) => void;
    onStatus?: (status: string) => void;
    onFinished?: (result: unknown, message?: unknown) => void;
  }): {
    sendInput(payload: unknown): boolean;
    leave(): void;
    returnToClub(): void;
    dispose(): void;
  };
  openLobby(options?: {
    code?: string;
    rematch?: boolean;
    title?: string;
  }): Promise<DGMatchContext>;
  findMatch(wait?: (code: string) => void): Promise<DGMatchContext>;
  createRoom(wait?: (code: string) => void): Promise<DGMatchContext>;
  join(code: string, wait?: (code: string) => void): Promise<DGMatchContext>;
  rematch(wait?: (code: string) => void): Promise<DGMatchContext>;
  refreshContext(): Promise<DGMatchContext>;
  inviteURL(): string;
  shareInvite(): Promise<void>;
  cancel(): Promise<void>;
  dispose(): void;
}
type DGSocialAdapter = (action: string, payload: unknown) => Promise<unknown>;
interface DGSocial {
  registerSocial(adapter: DGSocialAdapter): void;
  invoke: DGSocialAdapter;
  capabilities(): Promise<string[]>;
  inviteFriend(payload: object): Promise<unknown>;
  openProfile(id: string): Promise<unknown>;
  addFriend(id: string): Promise<unknown>;
  openChat(id: string): Promise<unknown>;
  shareGame(payload: object): Promise<unknown>;
  dispose(): void;
}
interface DGConfig {
  multiplayer?: {
    hosting: string;
    bots?: boolean;
    origin?: string;
    inviteBase?: string;
  };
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
  readonly multiplayer: DGMultiplayer;
  readonly social: DGSocial;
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
