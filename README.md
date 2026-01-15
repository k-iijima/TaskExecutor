# TaskExecutor

VS Codeのタスクを一覧表示・実行・グループ化できる拡張機能です。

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

## 使い方

1. アクティビティバーの **Task Executor** アイコンをクリック
2. タスク一覧が表示されます（グループ別）
3. タスクをクリックするか、再生ボタンを押して実行

### コマンド

| コマンド | 説明 |
|---------|------|
| `TaskExecutor: Refresh Tasks` | タスク一覧を更新 |
| `TaskExecutor: Run Task from List` | QuickPickでタスクを選択して実行 |
| `TaskExecutor: Toggle Group View` | グループ表示/フラット表示を切り替え |

### ツールバーボタン

- 🔄 **Refresh**: タスク一覧を更新
- 📁 **Toggle Group**: 表示モードの切り替え
- ▶️ **Run from List**: QuickPickからタスク実行

## 開発・デバッグ

```bash
# 依存関係のインストール
npm install

# コンパイル
npm run compile

# ウォッチモード
npm run watch
```

デバッグするには、VS Codeで **F5** を押して拡張機能開発ホストを起動してください。

## ライセンス

MIT
