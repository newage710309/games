// 腕前の違うボットを走らせて、点・落とした数・120 日に届いた回数を表にする。
// npm run bot  （回数を変えるとき：npm run bot -- 300。30 回だと、まん中の値はかなりぶれる。
//               さらに別の種で走らせるとき：npm run bot -- 300 1001）
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { playOnce, SKILLS, type BotResult, type Skill } from '../src/game/bot';

interface Job {
  readonly skill: Skill;
  readonly events: boolean;
  readonly seed: number;
}

/** 手分けして遊ぶ。結果は jobs と同じ順。 */
async function playAll(jobs: Job[]): Promise<BotResult[]> {
  const workers = Math.max(1, Math.min(8, availableParallelism() - 2));
  const results: BotResult[] = [];
  const share = (k: number): number[] => jobs.map((_, i) => i).filter((i) => i % workers === k);
  await Promise.all(
    Array.from({ length: workers }, (_, k) => {
      const mine = share(k);
      return new Promise<void>((resolve, reject) => {
        const worker = new Worker(__filename, { workerData: mine.map((i) => jobs[i]) });
        worker.on('message', (r: BotResult[]) => r.forEach((x, n) => (results[mine[n]!] = x)));
        worker.on('error', reject);
        worker.on('exit', () => resolve());
      });
    })
  );
  return results;
}

const median = (a: number[]): number => {
  const s = [...a].sort((x, y) => x - y);
  const m = s.length >> 1;
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
};
const num = (n: number): string => Math.round(n).toLocaleString('en-US');
const score = (r: BotResult[]): number => median(r.map((x) => x.score));
const goals = (r: BotResult[]): number => r.filter((x) => x.reachedGoal).length;
const mark = (ok: boolean): string => (ok ? '○' : '×');

function row(name: string, r: BotResult[]): void {
  const scores = r.map((x) => x.score);
  const minutes = median(r.map((x) => x.seconds)) / 60;
  const early = r.filter((x) => x.drops < 30).length;
  console.log(
    `| ${name} | ${num(score(r))} | ${num(Math.min(...scores))}〜${num(Math.max(...scores))} | ${num(median(r.map((x) => x.drops)))} 個 | ${goals(r)} / ${r.length} | ${minutes.toFixed(1)} 分 | ${early} |`
  );
}

async function main(): Promise<void> {
  const runs = Number(process.argv[2] ?? 30);
  const firstSeed = Number(process.argv[3] ?? 1);
  const groups: { name: string; skill: Skill; events: boolean }[] = [
    { name: SKILLS.random.name, skill: 'random', events: true },
    { name: SKILLS.normal.name, skill: 'normal', events: true },
    { name: SKILLS.good.name, skill: 'good', events: true },
    { name: 'ふつう（北風とおねだりなし）', skill: 'normal', events: false }
  ];
  const all = await playAll(groups.flatMap(({ skill, events }) => Array.from({ length: runs }, (_, i) => ({ skill, events, seed: firstSeed + i }))));
  const [random, normal, good, calm] = groups.map((_, g) => all.slice(g * runs, (g + 1) * runs)) as [BotResult[], BotResult[], BotResult[], BotResult[]];

  console.log(`各ボット ${runs} 回ずつ`);
  console.log('| ボット | 点（まん中の値） | 点の幅 | 落とした数（まん中の値） | 120 日に届いた | 時間（まん中の値） | 30 個より前に終わった |');
  console.log('|---|---|---|---|---|---|---|');
  [random, normal, good, calm].forEach((r, g) => row(groups[g]!.name, r));

  const reach = goals(normal) / runs;
  const ratio = score(good) / score(normal);
  const change = score(calm) / score(normal) - 1;
  console.log('');
  console.log(`${mark(reach >= 0.23 && reach <= 0.43)} ふつうが 120 日に届くのは 3 回に 1 回くらい：${Math.round(reach * 100)}%`);
  console.log(`${mark(ratio >= 2)} 上手の点は、ふつうの 2 倍以上：${ratio.toFixed(2)} 倍`);
  console.log(`${mark(Math.abs(change) < 0.3)} 北風とおねだりをなくしても、ふつうの点の変わりは 3 割未満：${change >= 0 ? '+' : ''}${Math.round(change * 100)}%`);
}

if (isMainThread) void main();
else parentPort!.postMessage((workerData as Job[]).map((j) => playOnce(j.skill, j.seed, j.events)));
