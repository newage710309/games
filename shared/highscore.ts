// ハイスコアの読み書き。読み込みが終わる前や失敗したときに、今ある記録を小さい点で上書きしない。
import { warn, within } from './platform/base';
import type { Platform } from './platform/types';

const parse = (raw: string | null): number => {
  const n = raw === null ? 0 : Number.parseInt(raw, 10);
  return Number.isSafeInteger(n) && n > 0 ? n : 0;
};

/** これより長くかかったら、先にゲームを始める（読めた時点で反映する）。 */
const LOAD_WAIT = 4000;

export class HighScoreStore {
  /** 配信先に保存されている記録。まだ読めていなければ null。 */
  private stored: number | null = null;
  private queue: Promise<void> = Promise.resolve();

  constructor(
    private readonly platform: Platform,
    private readonly onLoad: (score: number) => void
  ) {}

  private async read(): Promise<number> {
    if (this.stored === null) {
      this.stored = parse(await this.platform.loadData());
      this.onLoad(this.stored);
    }
    return this.stored;
  }

  private enqueue(what: string, work: () => Promise<void>): Promise<void> {
    this.queue = this.queue.then(work).catch((e: unknown) => warn(what, e));
    return this.queue;
  }

  async load(): Promise<void> {
    const work = this.enqueue('セーブを読めません', async () => void (await this.read()));
    await within(LOAD_WAIT, work);
  }

  /** 失敗しても例外にはしない（記録は残り、次に保存するときにまた試す）。 */
  save(score: number): Promise<void> {
    return this.enqueue('セーブできません', async () => {
      if (score <= (await this.read())) return;
      await this.platform.saveData(String(score));
      this.stored = score;
      this.platform.sendScore(score);
    });
  }
}
