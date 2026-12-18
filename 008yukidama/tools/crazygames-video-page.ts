// 録画ページ（crazygames-video.mjs が Chrome で開く）。送り方は shared/tools/recording-page.ts。
import { recordPage, type RecordingJob } from '@shared/tools/recording-page';
import { i18n } from '../src/i18n';
import { HEIGHT, WIDTH } from '../src/game/constants';
import { render } from '../src/game/render';
import { Run } from './crazygames-video-run';

interface Job extends RecordingJob {
  seed: number;
  skill: string;
}

recordPage<Job>((job) => {
  i18n.setLang('en', 'en');
  const run = new Run(job.seed, job.skill);
  const g = run.game;
  return {
    get frame() {
      return run.frame;
    },
    step: () => run.step(),
    draw: (ctx) => {
      ctx.setTransform(job.width / WIDTH, 0, 0, job.height / HEIGHT, 0, 0);
      render(ctx, g);
    },
    watch: () => {
      const chips = g.chips;
      const start = { stage: g.stageIndex + 1, cm: Math.floor(g.cm) };
      return () => ({ ...start, endCm: Math.floor(g.cm), hits: g.chips - chips, phase: g.phase, stars: g.stars });
    }
  };
});
