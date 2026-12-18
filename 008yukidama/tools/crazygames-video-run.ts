// 申請用動画の自動操作。種を決めた通しプレイを 1/60 秒ずつ進める。何度やっても同じ動きになる。
import { Bot, SKILLS } from '../src/game/bot';
import { Game, seededRandom } from '../src/game/game';

export const FPS = 60;

export class Run {
  readonly game = new Game({ play: () => {}, muted: true, toggleMute: () => {} } as ConstructorParameters<typeof Game>[0]);
  private readonly bot: Bot;
  frame = 0;

  constructor(seed: number, skill = '名人') {
    this.game.setRandom(seededRandom(seed));
    this.bot = new Bot(this.game, SKILLS[skill]!, seededRandom(seed + 1));
    this.game.start();
  }

  step(): void {
    const g = this.game;
    this.bot.step(1 / FPS);
    g.update(1 / FPS);
    this.frame++;
    if (g.phase === 'stageClear' || g.phase === 'demo' || g.phase === 'ending') g.tap(null, null);
  }
}
