# TaskExecutor Extension

## プロジェクト概要
VS Codeタスクの一覧表示、実行、グループ化表示を行う拡張機能です。

## 技術スタック
- TypeScript
- VS Code Extension API
- esbuild (バンドラー)

## プロジェクト構成
- `src/extension.ts` - 拡張機能のエントリーポイント
- `src/taskTreeProvider.ts` - タスクツリービューのデータプロバイダー

## 開発コマンド
- `npm run compile` - ビルド
- `npm run watch` - ウォッチモード
- `npm run lint` - ESLintの実行
- `npm run test` - テストの実行

## デバッグ
F5キーを押して拡張機能開発ホストを起動
