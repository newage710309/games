// 配信先（自社サイト・CrazyGames・YouTube Playables・Playgama）とゲーム本体のあいだの約束。
// ゲームは Platform だけを呼ぶ。SDK のグローバル変数は、このフォルダのアダプターの中だけで触る。

/** 止める理由。理由が全部なくなるまで再開しない（手動ポーズ・消音とは別もの）。 */
export type SuspendReason = 'hidden' | 'sdk' | 'ad';

/** 配信先からゲームへの知らせ。 */
export interface Host {
  suspend(reason: SuspendReason): void;
  resume(reason: SuspendReason): void;
  /** 配信先の消音。ゲーム内の消音設定は変えない。 */
  setPlatformMuted(muted: boolean): void;
}

export type LevelEvent = 'started' | 'completed' | 'failed' | 'paused' | 'resumed';

export interface Platform {
  readonly id: 'website' | 'crazygames-basic' | 'crazygames-sdk' | 'youtube' | 'playgama';
  /** 自社サイト以外。自社ナビなどを出さず、画面いっぱいに表示する。 */
  readonly portal: boolean;
  readonly defaultLang: string;
  /** ゲーム内に言語の切り替えを出してよいか（YouTube・Playgama は SDK の言語に従う決まり）。 */
  readonly languageSwitch: boolean;
  /** ゲーム内に全体の消音を出してよいか（YouTube は自分の消音ボタンを使う決まり）。 */
  readonly muteControl: boolean;
  /** Esc キーをポーズに使ってよいか。 */
  readonly escapeKey: boolean;

  /** 起動時に一度。失敗しても例外にせず、時間切れでも必ず終わる。 */
  init(host: Host): Promise<void>;
  /** 最初に使う言語。決まっていなければ null（defaultLang になる）。 */
  language(): Promise<string | null>;
  saveLanguage(lang: string): void;
  /** 読み込み中の画面を実際に描いたとき。 */
  firstFrameReady(): void;
  /** タイトルが操作できるようになったとき。 */
  gameReady(): void;
  /** 操作できる状態に入った（再開も含む）／離れた。 */
  gameplayStart(): void;
  gameplayStop(): void;
  level(event: LevelEvent, level: number): void;
  /** 保存データ。無ければ null。読めなかったら例外。 */
  loadData(): Promise<string | null>;
  /** 保存できなかったら例外。 */
  saveData(data: string): Promise<void>;
  /** 自己ベストを配信先へ知らせる。 */
  sendScore(score: number): void;
  /** 区切りのよいところ。広告を出す配信先だけが使う。 */
  adBreak(placement: string): void;
}

export interface PlatformOptions {
  /** 作品の ID（保存キーの頭につく）。 */
  gameId: string;
  /** 自社サイトの保存キー。公開ずみのセーブを引き継ぐため、作品ごとに今までのキーを渡す。 */
  websiteSaveKey: string;
}
