// 録画ページ（crazygames-video.mjs が Chrome で開く）。送り方は shared/tools/recording-page.ts。
import { recordPage, type RecordingJob } from '@shared/tools/recording-page';
import { i18n } from '../src/i18n';
import { render } from '../src/game/render';
import { Run } from './crazygames-video-run';

interface Job extends RecordingJob {
  seed: number;
  /** ゲーム画面（480×640）の左と上に描き足す広さと、画面の高さ（論理座標）。 */
  screen: { pad: number; top: number; bottom: number };
}

recordPage<Job>((job) => {
  i18n.setLang('en', 'en');
  const run = new Run(job.seed);
  const g = run.game;
  const { pad, top, bottom } = job.screen;
  const scale = job.height / (640 + top + bottom);
  return {
    get frame() {
      return run.frame;
    },
    step: () => run.step(),
    draw: (ctx) => {
      ctx.setTransform(scale, 0, 0, scale, pad * scale, top * scale);
      render(ctx, g);
    },
    watch: () => {
      const from = run.log.length;
      const start = { stage: g.stageIndex + 1, phase: g.phase };
      return () => ({ ...start, endPhase: g.phase, score: g.score, guided: run.log.slice(from).map((l) => l.who).join(' ') });
    }
  };
});
