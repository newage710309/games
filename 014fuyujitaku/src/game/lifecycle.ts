// 場面の移り変わりを、配信先への知らせに直す。面がないので、level の知らせは使わない。
import type { Platform } from '@shared/platform/types';
import type { Game, Phase } from './game';

export class Lifecycle {
  private phase: Phase = 'title';

  constructor(private readonly platform: Pick<Platform, 'gameplayStart' | 'gameplayStop' | 'adBreak'>) {}

  /** 毎フレームと、止まる直前に呼ぶ。変わったときだけ知らせる。 */
  sync(game: Pick<Game, 'phase'>): void {
    const from = this.phase;
    const to = game.phase;
    if (from === to) return;
    this.phase = to;
    if (to === 'playing') this.platform.gameplayStart();
    else if (from === 'playing') this.platform.gameplayStop();
    // 広告は、結果からタイトルへもどるときだけ（「もういちど」は、すぐ始める）
    if (from === 'result' && to === 'title') this.platform.adBreak('game_over');
  }
}
