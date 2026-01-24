# Change Log

All notable changes to the "taskexecutor" extension will be documented in this file.

Check [Keep a Changelog](http://keepachangelog.com/) for recommendations on how to structure this file.

## [0.0.2] - 2026-01-24

### Added

- お気に入りタスク機能（★マークで先頭に表示）
- 直近タスク機能（最大10件を⏱グループで表示）
- グループのドラッグ＆ドロップによる並び替え
- グループ順序リセットコマンド

### Fixed

- アクティブターミナルからの実行時に直近タスクに記録されない問題を修正
- タスクキャンセル時のエラーログを抑制

## [0.0.1] - 2026-01-16

### Added

- タスク一覧のツリービュー表示
- グループ別表示（Build, Test, Clean, Rebuild）とフラット表示の切り替え
- 新規ターミナルでのタスク実行
- アクティブターミナルでのタスク実行
- QuickPickからのタスク選択・実行
- タスク定義ファイル（tasks.json）へのジャンプ機能
- タスク開始・終了時の自動リフレッシュ
