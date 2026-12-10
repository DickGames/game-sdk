/// <reference path="./global.d.ts" />
export type EventKind =
  | 'game_opened'
  | 'game_ready'
  | 'run_started'
  | 'run_ended';
export interface GameEvent {
  eventId: string;
  kind: EventKind;
  at: string;
  game: string;
  build: string;
  launchId: string;
  sessionId: string;
  mode: string;
  rulesVersion: string;
  runId?: string;
  activeMs?: number;
  reason?: string;
  score?: DGScore;
  metrics?: DGScore;
}
export interface Hooks {
  mute(value: boolean): void;
  pause(value: boolean): void;
}
export interface Adapter {
  init(hooks: Hooks): Promise<void>;
  event(event: GameEvent): void;
  active(playing: boolean): void;
  whenExitQueued?(): Promise<void>;
  load(): Promise<DGScore | null>;
  save(score: DGScore): Promise<DGScore | void>;
  loadData?(key: string): Promise<unknown>;
  saveData?(key: string, value: unknown): Promise<void>;
  language?(): string | undefined;
  inputMode?(): 'touch' | 'pointer' | undefined;
  progress?(percent: number): void;
  canShowLeaders?(): boolean;
  leaders?(): Promise<{ name: string; score: number }[] | null>;
  rank?(score: number): Promise<void>;
  canReward?(): boolean;
  /** A verified reward may arrive while the platform still controls pause and audio. */
  creditBeforeResume?: boolean;
  ad?(reward: boolean): Promise<boolean>;
  dispose?(): void;
}
export function storageGet(key: string, session = false): string | null {
  try {
    return (session ? sessionStorage : localStorage).getItem(key);
  } catch {
    return null;
  }
}
export function storageSet(key: string, value: string, session = false) {
  try {
    (session ? sessionStorage : localStorage).setItem(key, value);
  } catch {
    /* Private storage is optional. */
  }
}
export function better(
  score: DGScore,
  best: DGScore | null,
  rules: DGConfig['score'],
) {
  if (
    !score ||
    !rules.length ||
    !rules.every(
      ({ field }) => Number.isSafeInteger(score[field]) && score[field] >= 0,
    )
  )
    return false;
  if (!best) return true;
  for (const { field, order } of rules) {
    if (score[field] !== best[field])
      return order === 'asc'
        ? score[field] < best[field]
        : score[field] > best[field];
  }
  return false;
}
export function stepper(step: number, maxDelta: number) {
  let debt = 0;
  return {
    reset() {
      debt = 0;
    },
    advance(seconds: number, tick: () => boolean | void) {
      debt += Math.max(0, Math.min(seconds, maxDelta));
      while (debt + 1e-10 >= step) {
        debt = Math.max(0, debt - step);
        if (tick() === false) {
          debt = 0;
          break;
        }
      }
      return debt / step;
    },
  };
}
export function optional(task: () => unknown) {
  try {
    void Promise.resolve(task()).catch(() => {});
  } catch {
    /* Gameplay remains local. */
  }
}
export function id() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = Array.from(bytes, (n) => n.toString(16).padStart(2, '0')).join(
    '',
  );
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20),
  ].join('-');
}
export function session() {
  let previous;
  try {
    previous = JSON.parse(storageGet('dg.visit.1', true) || 'null');
  } catch {}
  const value =
    previous && previous.last > Date.now() - 1_800_000 ? previous.id : id();
  storageSet(
    'dg.visit.1',
    JSON.stringify({ id: value, last: Date.now() }),
    true,
  );
  return value;
}
