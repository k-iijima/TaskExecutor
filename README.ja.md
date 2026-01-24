# TaskExecutor

[![CI](https://github.com/k-iijima/TaskExecutor/actions/workflows/ci.yml/badge.svg)](https://github.com/k-iijima/TaskExecutor/actions/workflows/ci.yml)
[![Release](https://github.com/k-iijima/TaskExecutor/actions/workflows/release.yml/badge.svg)](https://github.com/k-iijima/TaskExecutor/actions/workflows/release.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![VS Code Engine](https://img.shields.io/badge/VS%20Code-%5E1.96.0-blue.svg)](https://code.visualstudio.com/)
[![Node.js](https://img.shields.io/badge/Node.js-20.x%20%7C%2022.x-green.svg)](https://nodejs.org/)

TaskExecutor は、ワークスペースに定義されたタスクをシンプルに一覧表示・整理・実行するための軽量な Visual Studio Code 拡張機能です。余計な機能を足さず、「これでいい」と思える必要十分な機能に絞り、タスク一覧表示・グループ表示・クイック実行によって、エディタから離れることなく快適にタスクを実行できます。

[English](README.md) | **日本語**

## 機能

### 📋 タスク一覧表示

- アクティビティバーの「Task Executor」アイコンからタスク一覧を確認できます
- ワークスペースのtasks.jsonや、他の拡張機能が提供するタスクをすべて表示

### ▶️ タスク実行

- 一覧からタスクをクリックして直接実行
- QuickPickからタスクを選択して実行（コマンドパレットから `TaskExecutor: Run Task from List`）
- 各タスクの横にある再生ボタンから実行

### 📁 グループ化表示

- Build、Test、Clean、Rebuildなどのグループ別にタスクを分類表示
- グループ表示とフラット表示を切り替え可能

### ⭐ お気に入り＆直近タスク

- よく使うタスクをお気に入りに登録（★）
- 最近実行したタスクにすぐアクセス（⏱）

### 🔀 ドラッグ＆ドロップ

- グループ内でタスクをドラッグ＆ドロップで並び替え
- タスクを別のグループに移動
- グループ自体の並び替え
- tasks.json編集時に自動バックアップ

## 使い方

1. アクティビティバーの **Task Executor** アイコンをクリック
2. タスク一覧が表示されます（グループ別）
3. タスクをクリックするか、再生ボタンを押して実行

### コマンド

| コマンド                             | 説明                                |
| ------------------------------------ | ----------------------------------- |
| `TaskExecutor: Refresh Tasks`        | タスク一覧を更新                    |
| `TaskExecutor: Run Task from List`   | QuickPickでタスクを選択して実行     |
| `TaskExecutor: Toggle Group View`    | グループ表示/フラット表示を切り替え |
| `TaskExecutor: Toggle Favorite`      | お気に入りに追加/削除               |
| `TaskExecutor: Clear Recent Tasks`   | 直近タスク履歴をクリア              |
| `TaskExecutor: Reset Group Order`    | グループ順序をデフォルトにリセット  |
| `TaskExecutor: Restore tasks.json`   | バックアップからtasks.jsonを復元    |
| `TaskExecutor: Open Task Definition` | tasks.jsonのタスク定義にジャンプ    |

### ツールバーボタン

- 🔄 **Refresh**: タスク一覧を更新
- 📁 **Toggle Group**: 表示モードの切り替え
- ▶️ **Run from List**: QuickPickからタスク実行

## 開発・デバッグ

詳細なビルド手順は [CONTRIBUTING.ja.md](CONTRIBUTING.ja.md) を参照してください。

### Dev Container / GitHub Codespaces

このプロジェクトには Dev Container 設定が含まれています：

- **VS Code**: 「コンテナーで再度開く」をクリック
- **GitHub Codespaces**: 「Code」 → 「Codespaces」 → 「Create codespace」

### ローカル開発

```bash
# 依存関係のインストール
pnpm install

# コンパイル
pnpm run compile

# ウォッチモード
pnpm run watch
```

デバッグするには、VS Codeで **F5** を押して拡張機能開発ホストを起動してください。

## ライセンス

MIT
