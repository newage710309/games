import { platform } from '../platform';
import { HEIGHT, WIDTH } from './constants';

export type Action = 'pause' | 'mute';

export interface InputHandlers {
  // 座標はゲームの画面のもの。キャンバスの外なら、はみ出した値のまま渡す。touch は、マウスではなく指（ペン）か。
  /** 指・マウスを押した。 */
  onDown(x: number, y: number, touch: boolean): void;
  /** 押したまま動かした（マウスは、押していなくても）。 */
  onMove(x: number, y: number, touch: boolean): void;
  onUp(x: number, y: number, touch: boolean): void;
  /** 押していたのが取り消された（通知や、ブラウザの割りこみ）。 */
  onCancel(): void;
  /** キーの向き（-1, 0, 1）。 */
  onAxis(dir: number): void;
  onConfirm(key: 'space' | 'enter'): void;
  onAction(action: Action): void;
  /** 何らかのユーザー操作があったとき（音声の解錠用）。 */
  onAnyInput(): void;
}

/**
 * 入力を Pointer Events とキーボードでまとめて扱う。
 * - 画面のどこでも（キャンバスの外の余白でも）操作できる。リンクとボタンの上で始めたタッチだけは使わない。
 * - 見るのは最初の 1 本の指だけ。
 */
export function attachInput(canvas: HTMLCanvasElement, handlers: InputHandlers): void {
  const at = (e: PointerEvent): [number, number, boolean] => {
    const r = canvas.getBoundingClientRect();
    return [
      ((e.clientX - r.left - canvas.clientLeft) * WIDTH) / canvas.clientWidth,
      ((e.clientY - r.top - canvas.clientTop) * HEIGHT) / canvas.clientHeight,
      e.pointerType !== 'mouse'
    ];
  };

  /** 追いかけている指（マウス）。 */
  let active: number | null = null;

  document.addEventListener('pointerdown', (e) => {
    if ((e.target as Element | null)?.closest('a, button') != null) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    handlers.onAnyInput();
    if (active !== null) return;
    active = e.pointerId;
    handlers.onDown(...at(e));
  });
  document.addEventListener('pointermove', (e) => {
    if (e.pointerId === active || (active === null && e.pointerType === 'mouse')) handlers.onMove(...at(e));
  });
  document.addEventListener('pointerup', (e) => {
    if (e.pointerId !== active) return;
    active = null;
    // iOS などでは、指をはなしたときにだけ音の再生が許される
    handlers.onAnyInput();
    handlers.onUp(...at(e));
  });
  const cancel = (): void => {
    if (active === null) return;
    active = null;
    handlers.onCancel();
  };
  document.addEventListener('pointercancel', (e) => {
    if (e.pointerId === active) cancel();
  });
  document.addEventListener('contextmenu', (e) => e.preventDefault());

  let left = false;
  let right = false;
  const sendAxis = (): void => handlers.onAxis((right ? 1 : 0) - (left ? 1 : 0));
  const sideOf = (e: KeyboardEvent): 'left' | 'right' | null => {
    if (e.key === 'ArrowLeft' || e.code === 'KeyA') return 'left';
    if (e.key === 'ArrowRight' || e.code === 'KeyD') return 'right';
    return null;
  };

  window.addEventListener('keydown', (e) => {
    // Ctrl+D などブラウザの操作は止めない
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const side = sideOf(e);
    const confirm = e.code === 'Space' ? 'space' : e.key === 'Enter' ? 'enter' : null;
    // 「ゲーム一覧」を選んで Enter を押したときは、リンクとして動かす
    if (confirm === 'enter' && (e.target as Element | null)?.closest?.('a') != null) return;
    const pause = e.code === 'KeyP' || (e.key === 'Escape' && platform.escapeKey);
    const mute = e.code === 'KeyM';
    if (side === null && confirm === null && !pause && !mute) return;
    // Esc はブラウザや配信先（全画面の解除など）の動きを止めない
    if (e.key !== 'Escape') e.preventDefault();
    handlers.onAnyInput();
    if (side !== null) {
      if (side === 'left') left = true;
      else right = true;
      sendAxis();
    } else if (e.repeat) return;
    else if (confirm !== null) handlers.onConfirm(confirm);
    else handlers.onAction(pause ? 'pause' : 'mute');
  });
  window.addEventListener('keyup', (e) => {
    const side = sideOf(e);
    if (side === null) return;
    if (side === 'left') left = false;
    else right = false;
    sendAxis();
  });
  // ほかのウィンドウへ移ったら、はなしたことにする（はなした知らせが来ないため）
  window.addEventListener('blur', () => {
    left = right = false;
    sendAxis();
    cancel();
  });
}
