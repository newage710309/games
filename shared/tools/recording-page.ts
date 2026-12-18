// 録画ページの共通部品（crazygames-video.mjs が Chrome で開く）。1 コマずつ進めて描き、PNG でサーバーへ送る。

export interface RecordingJob {
  width: number;
  height: number;
  clips: { from: number; frames: number }[];
}

/** 作品ごとの中身。 */
export interface Recording {
  /** 今のコマ番号。 */
  readonly frame: number;
  /** 1 コマ（1/60 秒）進める。 */
  step(): void;
  draw(ctx: CanvasRenderingContext2D): void;
  /** 場面の記録（報告用）。場面の始めに呼び、返した関数を終わりに呼ぶ。 */
  watch(): () => object;
}

const send = async (path: string, body: BodyInit): Promise<void> => {
  const res = await fetch(path, { method: 'POST', body });
  if (!res.ok) throw new Error(`${path}: ${res.status}`);
};

async function record<J extends RecordingJob>(open: (job: J) => Recording): Promise<void> {
  const job = (await (await fetch('/job')).json()) as J;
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

  const run = open(job);
  const clips: object[] = [];
  for (const clip of job.clips) {
    while (run.frame < clip.from) run.step();
    const report = run.watch();
    for (let i = 0; i < clip.frames; i++) {
      run.step();
      run.draw(ctx);
      const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, 'image/png'));
      await send('/frame', blob!);
    }
    clips.push(report());
  }
  await send('/done', JSON.stringify({ texts: [...texts], clips }));
}

export function recordPage<J extends RecordingJob>(open: (job: J) => Recording): void {
  record(open).catch((e) => send('/error', String((e as Error).stack ?? e)));
}
