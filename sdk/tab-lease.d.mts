export function acquireTab(
  name: string,
  options?: { takeover?: boolean; onYield?: () => void | Promise<void> },
): Promise<{ id: string; owns(): boolean; release(): void } | null>
