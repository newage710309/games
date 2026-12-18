// 録画ページ（crazygames-video.mjs が Chrome で開く）。ゲームを 1 コマずつ進めて描き、PNG でサーバーへ送る。
import { i18n } from '../src/i18n';
import { HEIGHT, WIDTH } from '../src/game/constants';
import { render } from '../src/game/render';
import { Run } from './crazygames-video-run';

interface Job {
  seed: number;
  skill: string;
  width: number;
  height: number;
  clips: { from: number; frames: number }[];
}

const send = async (path: string, body: BodyInit): Promise<void> => {
  const res = await fetch(path, { method: 'POST', body });
  if (!res.ok) throw new Error(`${path}: ${res.status}`);
};

async function main(): Promise<void> {
  const job = (await (await fetch('/job')).json()) as Job;
  i18n.setLang('en', 'en');
  const canvas = document.createElement('canvas');
  canvas.width = job.width;
  canvas.height = job.height;
  const ctx = canvas.getContext('2d', { alpha: false })!;

  // 画面に描いた文字をすべて控える（日本語が混ざっていないかの検査用）
  const texts = new Set<string>();
  const fillText = ctx.fillText.bind(ctx);
  ctx.fillText = (s: string, x: number, y: number) => {
    texts.add(s);
    fillText(s, x, y);
  };

  const run = new Run(job.seed, job.skill);
  const log: object[] = [];
  for (const clip of job.clips) {
    while (run.frame < clip.from) run.step();
    const g = run.game;
    const chips = g.chips;
    const start = { stage: g.stageIndex + 1, cm: Math.floor(g.cm) };
    for (let i = 0; i < clip.frames; i++) {
      run.step();
      ctx.setTransform(job.width / WIDTH, 0, 0, job.height / HEIGHT, 0, 0);
      render(ctx, g);
      const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, 'image/png'));
      await send('/frame', blob!);
    }
    log.push({ ...start, endCm: Math.floor(g.cm), hits: g.chips - chips, phase: g.phase, stars: g.stars });
  }
  await send('/done', JSON.stringify({ texts: [...texts], clips: log }));
}

main().catch((e) => send('/error', String((e as Error).stack ?? e)));
