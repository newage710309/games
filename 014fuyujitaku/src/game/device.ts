const coarsePointer =
  typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(pointer: coarse)')
    : null;

/**
 * タッチ端末（スマホ・タブレット）かどうか。
 * 画面の案内文と効果音の音量をここで切り替える。
 */
export const isTouchDevice = (): boolean => coarsePointer?.matches ?? false;

const reducedMotion =
  typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : null;

/** 動きを減らす設定か。画面のゆれと点滅を止める。 */
export const prefersReducedMotion = (): boolean => reducedMotion?.matches ?? false;
