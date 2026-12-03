/// <reference path="./global.d.ts" />
export function createSocial(options?: {
  parentOrigin?: string;
  timeout?: number;
}): DGSocial;
export function createMultiplayer(options: {
  game: string;
  latencyProfile?: 'realtime' | 'timed' | 'turn';
  bots?: boolean;
  firstSeatLabels?: [string, string];
  maxSeats?: number;
  spectators?: boolean;
  origin?: string;
  inviteBase?: string;
  social?: DGSocial;
  request?: (body: unknown) => Promise<unknown>;
}): DGMultiplayer;
