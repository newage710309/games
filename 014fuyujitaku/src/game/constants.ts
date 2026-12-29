// 画面の大きさ・配置。ゲームの座標は常に 480×640（縦長）で、表示倍率は main.ts で掛ける。

export const WIDTH = 480;
export const HEIGHT = 640;

/** 上の帯（ポーズ・点・日数・ハイスコア）の高さ。ここで指をはなすと「やめる」。 */
export const TOP_BAR_H = 52;

/** すばこの内側。top はあふれる線（すばこの口）。 */
export const BOX = { left: 60, right: 420, top: 232, bottom: 592 } as const;

/** さくらちゃんが持つ実の中心の高さ。 */
export const HOLD_Y = 172;

/** おねだりに来るお客さん（リス・こぐま）の足元（右の壁の上）。 */
export const VISITOR = { x: 446, y: 230 } as const;
