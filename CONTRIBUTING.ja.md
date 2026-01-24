# TaskExecutor への貢献

TaskExecutor への貢献に興味を持っていただきありがとうございます！このドキュメントでは、貢献のためのガイドラインと手順を説明します。

## 開発環境のセットアップ

### 前提条件

- [Visual Studio Code](https://code.visualstudio.com/) 1.96.0 以降
- [Docker](https://www.docker.com/)（Dev Container 用）

### はじめに（推奨：Dev Container）

開発環境のセットアップには、VS Code Dev Container を使用するのが最も簡単です。

1. **リポジトリをクローン**

   ```bash
   git clone https://github.com/k-iijima/TaskExecutor.git
   ```

2. **VS Code で開く**

   ```bash
   code TaskExecutor
   ```

3. **コンテナで再度開く**
   - `F1` を押して「Dev Containers: Reopen in Container」を選択
   - コンテナのビルドと初期化が完了するまで待機
   - すべての依存関係が自動的にインストールされます

4. **拡張機能をデバッグ**
   - `F5` を押して拡張機能開発ホストを起動
   - 新しい VS Code ウィンドウで拡張機能が読み込まれます

### 手動セットアップ（Dev Container なし）

Dev Container を使用しない場合：

1. [Node.js](https://nodejs.org/) 22.x 以降をインストール
2. [pnpm](https://pnpm.io/) 10.x 以降をインストール
3. 依存関係をインストール：`pnpm install`
4. ビルド：`pnpm run compile`

## ビルドコマンド

| コマンド                      | 説明                                             |
| ----------------------------- | ------------------------------------------------ |
| `pnpm run compile`            | 拡張機能をビルド（型チェック + Lint + バンドル） |
| `pnpm run watch`              | 開発用ウォッチモード                             |
| `pnpm run package`            | 本番ビルド（圧縮）                               |
| `pnpm run check-types`        | TypeScript 型チェックのみ                        |
| `pnpm run lint`               | ESLint を実行                                    |
| `pnpm run lint:fix`           | ESLint を自動修正付きで実行                      |
| `pnpm run format`             | Prettier でコードをフォーマット                  |
| `pnpm run format:check`       | コードフォーマットをチェック                     |
| `pnpm run quality`            | すべての品質チェックを実行                       |
| `pnpm run quality:fix`        | フォーマットと Lint の問題を修正                 |
| `pnpm run test:xvfb`          | テストを実行（Dev Container 内）                 |
| `pnpm run test:coverage:xvfb` | カバレッジ付きでテストを実行（Dev Container 内） |

## プロジェクト構成

```
TaskExecutor/
├── .devcontainer/       # Dev Container 設定
│   ├── devcontainer.json
│   ├── Dockerfile
│   └── post-create.sh
├── .github/
│   ├── copilot-instructions.md  # AI エージェントガイドライン
│   └── workflows/               # GitHub Actions CI/CD
├── .husky/              # Git フック
│   ├── pre-commit       # フォーマット、Lint、型チェック
│   ├── commit-msg       # コミットメッセージ検証
│   └── pre-push         # プッシュ前チェック
├── .vscode/
│   └── tasks.json       # VS Code タスク
├── dist/                # コンパイル出力（生成される）
├── images/
│   └── icon.png         # 拡張機能アイコン
├── src/
│   ├── extension.ts        # 拡張機能エントリーポイント
│   ├── commands.ts         # コマンドハンドラ
│   ├── constants.ts        # 定数とインターフェース
│   ├── utils.ts            # ユーティリティ関数
│   ├── taskTreeProvider.ts # ツリービュープロバイダー
│   └── test/               # テストファイル
├── package.json         # 拡張機能マニフェスト
├── package.nls.json     # 英語ローカライズ
├── package.nls.ja.json  # 日本語ローカライズ
├── tsconfig.json        # TypeScript 設定
├── eslint.config.mjs    # ESLint 設定
├── commitlint.config.js # コミットメッセージルール
├── .prettierrc.json     # Prettier 設定
└── esbuild.js           # ビルドスクリプト
```

## コードスタイル

- すべてのソースファイルは TypeScript を使用
- ESLint と Prettier の設定に従う
- コードコメントは英語で記述
- 関数は小さく焦点を絞る
- パブリック API には JSDoc コメントを追加

## Git ワークフロー

### ブランチ命名規則

```
<type>/<short-description>
```

| タイプ     | 用途               | 例                          |
| ---------- | ------------------ | --------------------------- |
| `feature`  | 新機能の開発       | `feature/add-task-filter`   |
| `fix`      | バグ修正           | `fix/tree-refresh-issue`    |
| `hotfix`   | 緊急の本番バグ修正 | `hotfix/critical-crash`     |
| `refactor` | リファクタリング   | `refactor/optimize-cache`   |
| `docs`     | ドキュメントの更新 | `docs/update-readme`        |
| `test`     | テストの追加・修正 | `test/add-utils-tests`      |
| `chore`    | メンテナンスタスク | `chore/update-dependencies` |
| `release`  | リリース準備       | `release/v1.2.0`            |

### コミットメッセージ規則（Conventional Commits）

```
<type>(<scope>): <subject>

[optional body]

[optional footer(s)]
```

**タイプ:** `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `revert`

**スコープ:** `commands`, `tree`, `utils`, `config`, `test`, `deps`

**例:**

```bash
feat(tree): add task grouping feature
fix(commands): resolve task execution error
docs: update installation instructions
chore(deps): update typescript to 5.9.3
```

### 自動品質ゲート

Git フックがコードを自動的に検証します：

- **pre-commit**: ステージされたファイルに対して Prettier、ESLint、型チェックを実行
- **commit-msg**: commitlint を使用してコミットメッセージ形式を検証
- **pre-push**: プッシュ前に型チェックと Lint を実行

## テスト

Dev Container 内でテストを実行：

```bash
pnpm run test:xvfb
```

カバレッジ付きでテストを実行：

```bash
pnpm run test:coverage:xvfb
```

テストは `src/test/` にあり、VS Code テストフレームワークを使用しています。

## プルリクエストのプロセス

1. リポジトリをフォーク
2. フィーチャーブランチを作成（`git checkout -b feature/amazing-feature`）
3. 変更を加える
4. すべての品質チェックが通ることを確認（`pnpm run quality`）
5. Conventional Commits 形式に従って変更をコミット
6. ブランチにプッシュ（`git push origin feature/amazing-feature`）
7. プルリクエストを開く

## リリース

リリースは GitHub Actions で自動化されています：

1. `package.json` のバージョンを更新
2. `CHANGELOG.md` を更新
3. 変更をコミット：`git commit -m "chore(release): prepare v1.0.0"`
4. タグを作成：`git tag v1.0.0`
5. タグをプッシュ：`git push origin v1.0.0`

CI が自動的に以下を実行：

- 拡張機能をビルドしてテスト
- VSIX ファイル付きで GitHub Release を作成
- （オプション）VS Code Marketplace に公開

## ライセンス

貢献することにより、あなたの貢献が MIT ライセンスの下でライセンスされることに同意したものとみなされます。
