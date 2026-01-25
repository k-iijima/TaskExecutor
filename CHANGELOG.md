# Change Log

All notable changes to the "taskexecutor" extension will be documented in this file.

Check [Keep a Changelog](http://keepachangelog.com/) for recommendations on how to structure this file.

## [1.0.3] - 2026-01-25

### Fixed

- Tasks now sorted alphabetically when no custom order is defined in tasks.json
- ESLint strict-boolean-expressions warning resolved

### CI

- Fixed test job to properly build extension and compile tests before running
- Tests now execute correctly (377 passing)

## [1.0.2] - 2026-01-25

### Fixed

- Drag & drop positioning: tasks now placed **above** target when dragging (more intuitive)
- Group drop behavior: tasks dropped on group name are now placed at the **top** of the group

## [1.0.1] - 2026-01-24

### Fixed

- Drag and drop between groups now reflects changes in real-time without window reload
- Flexible task name matching for tasks.json operations (handles prefixed labels like `debug: Task Name`)
- Support for npm tasks without explicit labels (matches by script name)

### Improved

- Task group override mechanism reads directly from tasks.json for immediate UI updates
- Removed unnecessary debug console.log statements

## [1.0.0] - 2026-01-24

### Added

- Drag and drop for task reordering and group movement
- Automatic backup when editing tasks.json
- Restore tasks.json command (`taskexecutor.restoreTasksJson`)
- View now reflects tasks.json order
- Favorite tasks feature (★ mark, displayed at top)
- Recent tasks feature (up to 10 tasks in ⏱ group)
- Drag and drop for group reordering
- Reset group order command
- Jump to task definition file (tasks.json)

### Fixed

- Recent tasks not recorded when running from active terminal
- Suppressed error logs on task cancellation

## [0.0.1] - 2026-01-16

### Added

- Task list tree view display
- Grouped view (Build, Test, Clean, Rebuild) and flat view toggle
- Execute tasks in new terminal
- Execute tasks in active terminal
- Select and run tasks from QuickPick
- Auto-refresh on task start/end
