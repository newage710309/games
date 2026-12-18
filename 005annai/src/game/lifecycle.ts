// 場面の移り変わりを、配信先への知らせに直す。
import type { Platform } from '@shared/platform/types';
import type { Game, Phase } from './game';

export class Lifecycle {
  private phase: Phase = 'title';
  private playing = false;

  constructor(private readonly platform: Pick<Platform, 'gameplayStart' | 'gameplayStop' | 'level' | 'adBreak'>) {}

  /** 毎フレームと、止まる直前に呼ぶ。変わったときだけ知らせる。 */
  sync(game: Pick<Game, 'phase' | 'stageIndex'>): void {
    const from = this.phase;
    const to = game.phase;
    if (from === to) return;
    this.phase = to;
    const level = game.stageIndex + 1;

    // お客さんを案内できるのは playing だけ（ready の「よーい」のあいだは、スワイプを受けつけない）
    const playing = to === 'playing';
    if (playing !== this.playing) {
      this.playing = playing;
      if (playing) this.platform.gameplayStart();
      else this.platform.gameplayStop();
    }

    if (to === 'paused') this.platform.level('paused', level);
    else if (from === 'paused' && to !== 'title') this.platform.level('resumed', level);
    else if (to === 'ready') this.platform.level('started', level);
    else if (to === 'stageClear') this.platform.level('completed', level);
    else if (to === 'miss') this.platform.level('failed', level);
    else if (to === 'demo') this.platform.adBreak('level_completed');
    else if (to === 'title' && (from === 'result' || from === 'gameover')) this.platform.adBreak('game_over');
  }
}
