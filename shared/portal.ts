/** 配信先のページの中（iframe）で遊ぶときの調整。 */
export function setupPortalPage(): void {
  // 矢印キー・スペース・ホイールがページを動かさないようにする
  window.addEventListener('wheel', (e) => e.preventDefault(), { passive: false });
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', ' '].includes(e.key)) e.preventDefault();
  });
  // ゲームが pointerdown を止めるので、クリックしても iframe にフォーカスが移らず、キーが効かない
  window.addEventListener('pointerdown', () => window.focus(), true);
}
