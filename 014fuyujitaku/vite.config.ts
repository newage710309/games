import { defineConfig } from 'vite';
// @ts-expect-error 型のない共通設定（shared/tools/vite.mjs）
import { gameConfig } from '../shared/tools/vite.mjs';

// 配信先は環境変数 GAME_TARGET で切りかえる（なければ自社サイト）
export default defineConfig(gameConfig(import.meta.dirname));
