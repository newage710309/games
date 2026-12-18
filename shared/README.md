# 多言語化と配信先（CrazyGames・YouTube Playables・Playgama）対応

1 つのソースから、自社サイト版と配信先ごとの ZIP を作る。対応ずみの作品は **005annai** と **008yukidama**。
SDK の仕様は 2026-12-18 に公式資料で確認した。提出の前に見直すこと。

```powershell
node build.mjs 008yukidama                    # 全部作る（型検査と配布物の検査もする）
node build.mjs 008yukidama crazygames-basic   # 1 つだけ
node test.mjs 008yukidama                     # 通知の順番・セーブ・辞書のテスト
node shared/tools/serve.mjs 008yukidama       # http://localhost:5200/ で配布物を確認（サブパス・iframe）
```

| 配信先 | 出力 | 初回の言語 | SDK |
|---|---|---|---|
| website | `<作品>/dist/`（`npm run build` と同じ。公開の手順は今までどおり） | 日本語 | なし |
| crazygames-basic | `release/<作品>-crazygames-basic.zip` | 英語 | なし |
| crazygames-sdk | `release/<作品>-crazygames-sdk.zip` | 英語 | HTML5 SDK v3 |
| youtube | `release/<作品>-youtube.zip` | YouTube の言語（なければ英語） | Playables SDK v1 |
| playgama | `release/<作品>-playgama.zip` | Bridge の言語（なければ英語） | Bridge v2 |

CrazyGames の 2 つは同じ作品の代わりどうし。提出するのは片方だけ。

## しくみ

- `shared/platform/<配信先>.ts`：SDK に触るのはここだけ。ゲームは `@platform` を読み、ビルドのときに中身が切りかわる（ほかの配信先の SDK は入らない）。
- `shared/tools/targets.mjs`：SDK の URL、入っていてはいけない文字列、サイズの上限。
- `index.html`：`<!-- @website -->` 〜 `<!-- /@website -->` は自社サイト版にだけ残る（ナビ・解析・OGP）。`%t:キー%` は辞書の文になる。
- 止まる理由（タブ非表示・SDK・広告）は `Suspender` がまとめる。復帰しても、手動のポーズと消音は解除しない。

- `shared/tools/crazygames-video.mjs`・`recording-build.mjs`・`recording-page.ts`：CrazyGames 申請用の動画の共通部品（書き出しと検査・画面の形の差しかえ・録画ページ）。使い方は 005 と 008 の README。

配信先ごとの決まりで、動きを変えているところ：

| | 言語の切り替え | 全体の消音 | Esc | セーブ | 広告 |
|---|---|---|---|---|---|
| website | あり | あり | ポーズ | localStorage | なし |
| CrazyGames | あり | あり（SDK の muteAudio が優先） | 使わない | localStorage | 呼ばない（Basic Launch では禁止） |
| YouTube | なし | なし（YouTube の消音に従う） | ポーズ | SDK だけ | なし |
| Playgama | なし | あり（Bridge の音声設定が優先） | 使わない | Bridge だけ | 面クリア後とタイトルへ戻るとき（必須） |

## 次の作品を対応させる手順

1. **辞書**：`src/i18n/ja.json`・`en.json`・`index.ts` を作り、画面の文字を `t('キー', { 変数 })` にする。キーと変数の食いちがいはビルドで止まる。`docTitle`・`docDescription`・`canvasLabel` も入れる。言語を増やすときは `<言語>.json` を足して `index.ts` に登録する。
2. **状態の通知**：`src/platform.ts`（`websiteSaveKey` には今の保存キー）と `src/game/lifecycle.ts` を作り、`main.ts` の起動・停止・保存を 008 に合わせる。「操作できる状態」がどの場面かは、作品ごとに決める。
3. **ビルド設定**：`vite.config.ts`・`tsconfig.json`・`.gitignore`・`index.html`・`.portal` の CSS を 008 に合わせる。
4. **確認**：`test/` を作る。全部の場面を日英で見る（看板など狭いところは、005 の `text()` のように最大の幅を渡して自動で縮める）。iframe の中で、クリックしたあとにキーが効くことを確かめる（`shared/portal.ts`）。

### 作品ごとの課題

「文の行数」は日本語の文字列がある行のおおよその数（デザイン確認用とボットを除く）。対応ずみの 005・008 は載せていない。

| 作品 | 文の行数 | 気をつけるところ |
|---|---|---|
| 001daioudan | 23 | 保存キーが `kaeruchan.highscore.v1`。画面の大きさがほかと違う |
| 002block | 39 | 難しさごとに別の保存キー。`HighScoreStore` は 1 つの点しか扱えないので広げる |
| 003yukidaruma | 49 | とくになし |
| 004tsumamigui | 68 | とくになし |
| 006rushhour | 74 | とくになし |
| 007oshikura | 80 | 文字数から幅を決めている箇所がある（英語では実際の幅で決める） |
| 009mochitsuki | 96 | 同上 |
| 010enagadango | 115 | 同上。面ごとの星も保存している |
| 011shutter | 142 | 同上。図鑑とアルバムも保存している。新聞の画面は英語の組み方を考える |
| 012kyushoku | 117 | 点と消音の設定を保存している。献立の英語名を決める |
| 013parkgolf | 140 | 点・自己ベスト・スタンプ（旧形式からの引き継ぎあり）を保存している。1 文字ずつ描く箇所がある |

YouTube と Playgama は、セーブを全部まとめて 1 つの文字列にして `loadData` / `saveData` に渡す必要がある（localStorage は禁止）。
どの作品も、音は Web Audio の合成音だけで BGM がない。

## 提出の前に残っていること

- **Playgama**：合成音だけのゲームは受けつけない決まり（BGM と効果音を ogg か mp3 で同梱する）。今の ZIP はこの条件を満たしていないので、音源ができるまで提出できない。
- **Playgama**：Bridge は公式の手順どおり CDN から読んでいる。「外部の素材を読まない」という決まりに当たるかは、提出のときに確かめる。だめなら `playgama-bridge.js` を同梱する。
- **YouTube**：手元では SDK が動かないので、アカウントの承認後に公式の Test Suite で確かめる。
- **CrazyGames**：公式のプレビューで、SDK の通知と muteAudio を確かめる。
- スマホの実機（iOS・Android）で、音・ドラッグ・縦横の切り替えを確かめる。
- 開発者以外の人が最初から最後まで遊ぶ。英語の文を、英語がわかる人が見る。
- Full Launch に進むときは、広告・Data モジュール・ユーザー連携の要件を見直す。
