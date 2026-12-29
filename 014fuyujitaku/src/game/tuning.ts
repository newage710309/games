// 数値は全部ここに置く。難しさは `npm run bot` で確かめながら変える。

export interface NutSpec {
  /** 当たり判定の半径（どれも円）。 */
  readonly r: number;
  /** できたときの点。 */
  readonly points: number;
}

/** 木の実。段階 1〜8 をそのまま添字にする（0 は使わない）。 */
export const NUTS: readonly NutSpec[] = [
  { r: 0, points: 0 },
  { r: 15, points: 0 }, // ナナカマド
  { r: 21, points: 10 }, // どんぐり
  { r: 29, points: 20 }, // コクワ
  { r: 39, points: 40 }, // くるみ
  { r: 50, points: 80 }, // くり
  { r: 63, points: 160 }, // ほおずき
  { r: 78, points: 320 }, // ハスカップ
  { r: 96, points: 640 } // ふゆごもりの実
];
/** いちばん大きな実（ふゆごもりの実）の段階。 */
export const TOP_LEVEL = 8;

// --- 次の実 -------------------------------------------------------------------
/** ふくろの中身。空になったら新しいふくろにする。 */
export const BAG: readonly number[] = [1, 1, 1, 1, 2, 2, 2, 3, 3, 4];
/** 最初の 3 個。重ねるだけで「くっつく → 育つ → もう一度くっつく」が分かる。 */
export const OPENING: readonly number[] = [1, 1, 2];

// --- 物理 ---------------------------------------------------------------------
/** 計算の刻み（秒）。描画の速さに関係なく、いつもこの刻みで進める。 */
export const STEP = 1 / 120;
/** 1 回の描画で進める時間の上限（秒）。 */
export const MAX_FRAME = 0.1;
/** 重力（px/秒²）。 */
export const GRAVITY = 1500;
/** 空気の抵抗（/秒）。横の動きだけに効く。 */
export const AIR_DRAG = 0.4;
/** 摩擦：重なりの何割まで、横にずれる動きを打ち消すか。 */
export const FRICTION = 0.2;
/** 押し出しで生じる速さの上限（px/秒）。ないと、大きな実ができた瞬間に周りの実が飛んでいく。 */
export const PUSH_SPEED = 160;
/** 速さの上限（px/秒）。 */
export const MAX_SPEED = 1400;
/** 重なりを直す回数。 */
export const ITERATIONS = 8;

// --- くっつき -----------------------------------------------------------------
/** すき間がこれ以下ならくっつく（px）。 */
export const MERGE_GAP = 1.5;
/** できてから（落としてから）くっつかない時間（秒）。 */
export const MERGE_REST = 0.1;
/** ふくらみ始めの大きさ（半径の割合）と、元の大きさになるまでの時間（秒）。 */
export const GROW_FROM = 0.7;
export const GROW_TIME = 0.12;

// --- 得点 ---------------------------------------------------------------------
/** この秒数以内に次のくっつきが起これば、連鎖が続く。 */
export const CHAIN_WINDOW = 1;
export const CHAIN_MAX = 5;
/** なかまが出てきたときの点（倍率なし）。 */
export const FRIEND_POINTS = 1000;
/** リスのお礼：その実の点の何倍か。 */
export const VISIT_RATE = 3;
/** こぐまのお礼：もらった実 1 つごとの点（ナナカマドは実の点が 0 なので、倍率にはしない）。 */
export const BEAR_GIFT = 30;
/** 何点で 1 日ぶんか。 */
export const POINTS_PER_DAY = 200;
export const GOAL_DAYS = 120;

// --- 落とす -------------------------------------------------------------------
/** 落としてから、次を落とせるまで（秒）。 */
export const DROP_COOLDOWN = 0.5;
/** キーで動かす速さ（px/秒）。 */
export const KEY_SPEED = 260;

// --- ふゆごもりの実 -------------------------------------------------------------
/** できてから割れるまで（秒）。 */
export const HATCH_TIME = 0.8;

// --- 北風と、リス・こぐまのおねだり（落とした数で決まる） -----------------------------------------------
export const CYCLE = 30;
export const WIND_NOTICE_AT = 13;
export const WIND_AT = 15;
export const VISIT_NOTICE_AT = 27;
export const VISIT_AT = 30;
/** 落としてから、できごとが始まるまで（秒）。 */
export const EVENT_DELAY = 0.9;
/** 北風の強さ（px/秒²）・長さ（秒）・やんだあと落とせない時間（秒）。 */
export const WIND_ACCEL = 900;
export const WIND_TIME = 1.2;
export const WIND_CALM = 0.6;
/** 実がお客さんに届くまで（秒）。 */
export const VISIT_TAKE_TIME = 0.5;
/**
 * ほしがる段階。大きな実は決して取らない。
 * こぐまはぜんぶ持っていって場所が空くので、小さい実だけにする（大きい実だと、やさしくなりすぎる）。
 */
export const VISIT_LEVELS = { risu: [2, 3, 4], kuma: [1, 2] } as const;
/** ほしがれる実がすばこにないときの段階（コクワ・ナナカマド）。 */
export const VISIT_DEFAULT = { risu: 3, kuma: 1 } as const;

// --- あふれ -------------------------------------------------------------------
/** 線の上に続けてこれだけいたら、おしまい（秒）。 */
export const OVERFLOW_TIME = 2;
/** 落としてから（できてから）、判定を始めるまで（秒）。 */
export const OVERFLOW_GRACE = 1;
/** これをこえたら「あふれそう！」と知らせる（秒）。 */
export const OVERFLOW_WARN = 0.5;

// --- 終わり方 ------------------------------------------------------------------
/** ひと息つく時間（入力を受けつけない）。 */
export const ENDING_TIME = 0.8;
