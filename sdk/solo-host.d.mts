export function createSoloHost(container: HTMLElement, callbacks?: {
  onReady?(): void;
  onReturn?(): void;
  onPlaying?(active: boolean): void;
}): {
  open(game: {url: URL | string; slug: string; title: string; trigger?: HTMLElement | null}): void;
  close(restoreFocus?: boolean): boolean;
  dispose(): boolean;
};
