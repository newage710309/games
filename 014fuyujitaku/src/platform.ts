// 配信先の窓口。'@platform' の中身は、ビルドのときに配信先で切りかわる（shared/tools/vite.mjs）。
import { createPlatform } from '@platform';

export const platform = createPlatform({
  gameId: 'sakura-fuyujitaku',
  websiteSaveKey: 'sakura-fuyujitaku.highscore.v1'
});
