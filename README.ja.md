# opencode-desktop-prompt-enhancer

[English](README.md) | [简体中文](README.zh.md) | [日本語](README.ja.md) | [한국어](README.ko.md) | [Español](README.es.md) | [Français](README.fr.md)

OpenCode **Desktop** の GUI プラグイン（実験的チャネル）と、サーバー側のランタイムガードです。セッションの composer にある下書きを**現在のモデル**でより明確で実行可能なプロンプトに書き換えます。スタイルは 2 つ（4 セクションの指示と、ガイド付き 5 セクションの指示）で、エージェントが推論言語の選択を繰り返すことも防ぎます。

## できること

- **Enhance** — `/enhance` コマンド、または composer 上部の **Enhance** ピル。現在の下書きをプレーンテキストとして読み（`@text` のメンションは読み取り、添付ファイルは読み取りません）、composer の現在のモデルで書き換え、結果を**そのまま composer に書き戻します**。プレビューや確認ダイアログは表示しません。
- **Enhance 2（ガイド付き）** — `/enhance2` コマンド、または **Enhance 2** ピル。書き換え結果は 5 セクション — `## Goal`、`## Context`、`## Done Looks Like`、`## Avoid`、`## Check Your Work` — を使い、最後に対象エージェントが開始前に最大 5 つの確認質問をするよう求める行を置きます。
- **固定セクション出力** — クラシックスタイルは常に `## Goal`、`## Context`、`## Constraints`、`## Output Requirements` の順で出力されるため、後続のエージェントが解析しやすくなります。
- **Undo** — トーストの操作、**Undo** ピル、または `/enhance-undo` で書き換え前の下書きに戻せます。セッションごとに直近 1 回分を保持し、プラグインの再読み込み時に消えます。
- **セッションへの紐付けとセッション間の受け渡し** — 実行は開始したセッションに属します。モデルの実行中に別セッションへ移動した場合、結果はそのセッション用にメモリへ保留され、戻ったときに自動で composer へ書き込まれます。別セッションの下書きに書き込まれることはなく、Undo もセッションごとに保持されます。
- **セッションごとの実行状態** — 実行中のセッションだけがコマンドとピルを無効化され、他のセッションはそのまま使えます。
- **言語の制御** — 出力言語は既定で下書きに従います。`/enhance-lang auto|zh|en` で選択し、選択は保存されます。
- **モデルの準備待ち** — 初回使用時は composer のモデルカタログを少しの間待ち、「Model not found」が返った場合はサーバーのカタログが安定するまで数回再試行します。
- **サーバー側の推論言語ガード** — すべてのエージェントループ要求（プライマリエージェント、サブエージェント、ツール継続）に system レベルの指示を 1 つ追加します。既存の system パートは保持され、追加は冪等です。
- **具体的な失敗理由** — 失敗時はトーストに原因（例: `UnexpectedStatus: 502`）を表示します。接続レベルのエラーとゲートウェイのエラーは平易な言葉で示し、生のエラーは詳細として残します。
- **自動送信はしない** — プロンプトは composer に残り、確認と送信は利用者が行います。

## 動作要件

- OpenCode Desktop **2.2.6** — デスクトップランタイムが `@opencode/plugin/gui` を提供します。型は 2.2.6 で検証済みです。
- サーバー側ガードは `@opencode/plugin` **2.3.0** を使用します。
- `dist/server.js` と `dist/gui-experimental.cjs` は、Desktop CLI **2.4.3** で読み込みをスモークテスト済みです。
- GUI プラグインチャネルは 2.2 系では依然 **experimental** であり、マイナーバージョン間で変わる可能性があります。ローカルのバージョンに合わせてビルドとマウントを行ってください。

## インストール

### 方法 1 — GitHub からインストール（推奨、ビルド済みバンドル同梱）

```sh
opencode plugin add github:leotse28/opencode-desktop-prompt-enhancer
```

または**グローバル**の `~/.config/opencode/opencode.json` に追記します（Desktop はこのファイルのみを読みます）。

```jsonc
{
  "$schema": "https://opencode.ai/config.json",
  "plugins": ["github:leotse28/opencode-desktop-prompt-enhancer"]
}
```

> 一部の古い OpenCode V2 ビルドは `github:` 指定の扱いが不安定です。インストールに失敗する場合は方法 2 を使用してください。

### 方法 2 — ソースからビルド

```sh
git clone https://github.com/leotse28/opencode-desktop-prompt-enhancer.git
cd opencode-desktop-prompt-enhancer
npm install       # ビルド依存関係
npm run typecheck # 型チェック
npm run build     # dist/server.js と dist/gui-experimental.cjs を生成
# ソース変更後: npm run dev（vite build --watch）
```

次に、クローンしたディレクトリの**絶対パス**をグローバルの `~/.config/opencode/opencode.json` の `plugins` 配列に追加します。

```jsonc
{ "plugins": ["C:/Users/BY/OpencodeProjects/opencode-desktop-prompt-enhancer"] }
```

相対パスは設定ファイルのディレクトリを基準に解決され、絶対パスはそのまま使用されます。コマンドが表示されない場合は Desktop を再起動するか、Settings > Extensions > Plugins で読み込み状態、トグル、Reload を確認してください。

## 使い方

| トリガー | 動作 |
|---|---|
| `/enhance` | 現在の下書きを書き換える（4 セクション） |
| **Enhance** ピル | `/enhance` と同じ。実行中はラベルが「Enhancing…」になる |
| `/enhance2` | ガイド付き 5 セクションのスタイルで現在の下書きを書き換える |
| **Enhance 2** ピル | `/enhance2` と同じ。実行中はラベルが「Enhancing…」になる |
| `/enhance-undo` | 直近の書き換え前の下書きに戻す |
| **Undo** ピル | `/enhance-undo` と同じ |
| `/enhance-lang auto\|zh\|en` | 書き換え後のプロンプトの言語を選び、保存する |
| トーストの「Undo」操作 | 置換成功後に元に戻す |

下書きが空の場合はエラーではなく案内を表示します。モデルを特定できない場合や、モデルが使用可能なテキストを返さない場合は、下書きを変更せずトーストで理由を説明します。

## 動作の境界（設計上のトレードオフ）

- **下書きをその場で置換し、送信はしない。** 判断は利用者に残ります。v0.3.1 以降は置換が完全自動で、Undo が安全網です。
- **現在ルーティングされているセッション**の composer のみを読み書きします。Home、下書きページ、サブエージェントセッションには composer がなく、その場合は推測せず事実として報告します。
- **セッション間の受け渡しはメモリ上のみ。** 保留した結果はセッション切り替えをまたげますが、プラグインの再読み込みやアプリの再起動では失われます。
- 書き換えはデスクトップ内蔵のステートレス生成エンドポイント（`experimental.generate.text`、引数 `{prompt, model}`）を `composer.model()` のモデルで呼び出します。このエンドポイントは **experimental** であり、設定済みのモデルとクォータに課金されます。
- 下書きと生成テキストはメモリ上でのみ扱われ、永続化されません。永続化される設定は言語の選択のみです。
- 未実装: 複数段階の Undo 履歴（直近 1 回のみ）、設定 UI、セッション切り替え時の自動実行（ホストに切り替えイベントの購読がないため、現状は「セッション間の受け渡し」であり「切り替え時の自動実行」ではありません）。

## バージョン履歴

| バージョン | 主な内容 |
|---|---|
| v0.5.0 | Enhance 2 のガイド付きスタイル。`/enhance-lang`。モデルカタログの待機と「Model not found」の再試行。Undo をセッションごとに保持。接続・ゲートウェイの失敗を平易な言葉で表示。書き込み確認 |
| v0.4.0 | サーバー側言語ガード: `context` フックがプライマリエージェント、サブエージェント、ツール継続に system レベルの言語解決指示を追加 |
| v0.3.1 | 完全自動置換: プレビューダイアログを削除し、結果をそのまま composer に書き込み |
| v0.3.0 | セッション間の受け渡し: 実行中に移動しても結果を保留し、戻ったときに書き戻し |
| v0.2.1 | 追加指示を削除。失敗トーストに具体的な理由を表示。セッション紐付けで誤配信を防止。4 セクションの構造化出力 |
| v0.2.0 | Undo、追加指示、言語制御、空の下書きへの案内 |
| v0.1.0 | 初回リリース: `/enhance` コマンドと Enhance ボタン、直接置換 |

## 設計記録（ADR-lite）

- 背景と選択肢: サーバープラグインが RPC で書き換えエンドポイントを公開する方法と、GUI がステートレス生成エンドポイントを直接呼ぶ方法。言語ループの防止は説明文のみに置く方法と、ランタイムフックに置く方法があります。
- 選択: プロンプトの書き換えは GUI が担当し、サーバーの `context` フックがエージェントのプロンプトを置き換えずに言語解決ガードを追加します。
- 結果: GUI は引き続き `experimental.generate.text` を直接呼びます。サーバーフックは既存の system パートを保持し冪等です。ソース変更には再ビルドが必要です。GUI API は experimental でバージョンに強く依存します。

## アンインストール

`opencode.json` の `plugins` 配列から該当項目を削除し、ディレクトリを削除します。

## 状態（正直な記載）

- 2026-12-05 時点で、3 つのコアテストスクリプトがビルド済み `dist/` に対して合格しています: `test-build-prompt.cjs`（32 アサーション）、`test-language-guard.cjs`（7 アサーション）、`test-undo-action.cjs`（4 アサーション）。合計 43 アサーション、失敗 0 です。
- 現在のツリーは実行状態をセッションごとに分離し、Undo もセッションごとに保持し、純粋な判定を `undoAction`、`networkCause`、`statusOf`、`gatewayCause`、`responseText` に分けています。いずれも上記のアサーションで確認しています。
- Desktop CLI 2.4.3 のログで `dist/server.js` と `dist/gui-experimental.cjs` の両方が読み込まれることを確認しています。注入されるガードについて、実際のリクエストを捕捉した検証は行っていません。
- Desktop 内での実際の描画、トースト、モデル呼び出し、セッション間の受け渡しは**機械テストしていません**。GUI 自動化の手段がないため、手動での受け入れ確認が必要です。
- テストワークスペース `PromptEnhacerProject/` は `.gitignore` に含まれるため、新しくクローンした環境にはテストスクリプトがなく、追加するまで `npm test` は実行できません。
- ガードは防御的な措置です。ランタイムマーカーを出す独立したローカルプラグイン `think-language-temperature` は変更しません。
- ローカルプラグインを読み込む前に、お使いの Desktop ビルドがサードパーティ製 GUI プラグインを拒否しないことを確認してください（Settings > Extensions > Plugins）。