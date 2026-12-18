import type { Host, SuspendReason } from './platform/types';

interface Hooks {
  /** 最初の理由で止まるとき。 */
  onSuspend(): void;
  /** 理由が全部なくなったとき。 */
  onResume(): void;
  onMute(muted: boolean): void;
}

/** 複数の理由（タブ非表示・SDK・広告）が重なっても、止める・再開するを一度ずつにする。 */
export class Suspender implements Host {
  private readonly reasons = new Set<SuspendReason>();

  constructor(private readonly hooks: Hooks) {}

  get suspended(): boolean {
    return this.reasons.size > 0;
  }
  suspend(reason: SuspendReason): void {
    const was = this.suspended;
    this.reasons.add(reason);
    if (!was) this.hooks.onSuspend();
  }
  resume(reason: SuspendReason): void {
    if (this.reasons.delete(reason) && !this.suspended) this.hooks.onResume();
  }
  setPlatformMuted(muted: boolean): void {
    this.hooks.onMute(muted);
  }
}
