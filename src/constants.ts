import * as vscode from "vscode";

/**
 * Command ID type - ensures type safety for command strings
 */
export type CommandId =
  | "taskexecutor.refresh"
  | "taskexecutor.runTaskNewTerminal"
  | "taskexecutor.runTaskActiveTerminal"
  | "taskexecutor.openTaskDefinition"
  | "taskexecutor.runTaskFromList"
  | "taskexecutor.toggleGroup"
  | "taskexecutor.toggleFavorite"
  | "taskexecutor.clearRecentTasks"
  | "taskexecutor.resetGroupOrder"
  | "taskexecutor.restoreTasksJson";

/**
 * Command IDs - single source of truth
 * These must match the commands defined in package.json
 */
export const COMMANDS: Readonly<{
  REFRESH: "taskexecutor.refresh";
  RUN_NEW_TERMINAL: "taskexecutor.runTaskNewTerminal";
  RUN_ACTIVE_TERMINAL: "taskexecutor.runTaskActiveTerminal";
  OPEN_DEFINITION: "taskexecutor.openTaskDefinition";
  RUN_FROM_LIST: "taskexecutor.runTaskFromList";
  TOGGLE_GROUP: "taskexecutor.toggleGroup";
  TOGGLE_FAVORITE: "taskexecutor.toggleFavorite";
  CLEAR_RECENT: "taskexecutor.clearRecentTasks";
  RESET_GROUP_ORDER: "taskexecutor.resetGroupOrder";
  RESTORE_TASKS_JSON: "taskexecutor.restoreTasksJson";
}> = {
  REFRESH: "taskexecutor.refresh",
  RUN_NEW_TERMINAL: "taskexecutor.runTaskNewTerminal",
  RUN_ACTIVE_TERMINAL: "taskexecutor.runTaskActiveTerminal",
  OPEN_DEFINITION: "taskexecutor.openTaskDefinition",
  RUN_FROM_LIST: "taskexecutor.runTaskFromList",
  TOGGLE_GROUP: "taskexecutor.toggleGroup",
  TOGGLE_FAVORITE: "taskexecutor.toggleFavorite",
  CLEAR_RECENT: "taskexecutor.clearRecentTasks",
  RESET_GROUP_ORDER: "taskexecutor.resetGroupOrder",
  RESTORE_TASKS_JSON: "taskexecutor.restoreTasksJson",
};

/**
 * Terminal constants
 */
export const TERMINAL_NAME = "Task Executor";

/**
 * Context value type for tree items
 */
export type ContextValue =
  | "task"
  | "taskGroup"
  | "favoriteTask"
  | "favoritesGroup"
  | "recentGroup";

/**
 * Tree item context values for view/item/context menus
 */
export const CONTEXT_VALUES: Readonly<{
  TASK: "task";
  TASK_GROUP: "taskGroup";
  FAVORITE_TASK: "favoriteTask";
  FAVORITES_GROUP: "favoritesGroup";
  RECENT_GROUP: "recentGroup";
}> = {
  TASK: "task",
  TASK_GROUP: "taskGroup",
  FAVORITE_TASK: "favoriteTask",
  FAVORITES_GROUP: "favoritesGroup",
  RECENT_GROUP: "recentGroup",
};

/**
 * Output channel name
 */
export const OUTPUT_CHANNEL_NAME = "TaskExecutor";

/**
 * File system error code type
 */
export type FsErrorCode = "FileNotFound" | "ENOENT";

/**
 * File system error codes
 */
export const FS_ERROR_CODES: Readonly<{
  FILE_NOT_FOUND: "FileNotFound";
  ENOENT: "ENOENT";
}> = {
  FILE_NOT_FOUND: "FileNotFound",
  ENOENT: "ENOENT",
};

/**
 * Task group name type
 */
export type TaskGroupName =
  | "Build"
  | "Test"
  | "Clean"
  | "Rebuild"
  | "None"
  | "Other";

/**
 * Task group names for display
 */
export const TASK_GROUPS: Readonly<{
  BUILD: "Build";
  TEST: "Test";
  CLEAN: "Clean";
  REBUILD: "Rebuild";
  NONE: "None";
  OTHER: "Other";
}> = {
  BUILD: "Build",
  TEST: "Test",
  CLEAN: "Clean",
  REBUILD: "Rebuild",
  NONE: "None",
  OTHER: "Other",
};

/**
 * Map from VS Code TaskGroup to display name
 * Single source of truth for task group name resolution
 */
export function getTaskGroupDisplayName(group: vscode.TaskGroup): string {
  switch (group) {
    case vscode.TaskGroup.Build:
      return TASK_GROUPS.BUILD;
    case vscode.TaskGroup.Test:
      return TASK_GROUPS.TEST;
    case vscode.TaskGroup.Clean:
      return TASK_GROUPS.CLEAN;
    case vscode.TaskGroup.Rebuild:
      return TASK_GROUPS.REBUILD;
    default:
      return TASK_GROUPS.OTHER;
  }
}

/**
 * Group display order (standard groups first)
 */
export const GROUP_ORDER: readonly TaskGroupName[] = [
  TASK_GROUPS.BUILD,
  TASK_GROUPS.TEST,
  TASK_GROUPS.CLEAN,
  TASK_GROUPS.REBUILD,
  TASK_GROUPS.NONE,
  TASK_GROUPS.OTHER,
];

/**
 * Default order for unknown groups
 */
export const DEFAULT_GROUP_ORDER = GROUP_ORDER.length;

/**
 * Log level prefix padding (for alignment: "INFO " / "WARN " / "ERROR")
 */
export const LOG_PREFIX_PAD = 5;

/**
 * Task fetch configuration
 */
export interface TaskFetchConfig {
  /** Maximum retry attempts for task fetching */
  readonly maxRetries: number;
  /**
   * Maximum allowed task name length for regex safety (ReDoS prevention).
   *
   * Rationale for 500 characters:
   * - VS Code task names are typically under 100 characters
   * - 500 provides generous headroom for unusual cases
   * - Prevents regex engines from catastrophic backtracking on malicious input
   * - Aligns with common security practices (OWASP recommends limiting input sizes)
   */
  readonly maxTaskNameLength: number;
}

/**
 * Task fetching constants
 */
export const TASK_FETCH: TaskFetchConfig = {
  maxRetries: 3,
  maxTaskNameLength: 500,
};

/**
 * JSON pattern configuration
 */
export interface JsonPatternConfig {
  /** Pattern template for finding task labels in JSON */
  readonly taskLabelTemplate: string;
}

/**
 * JSON parsing patterns for task definition lookup
 */
export const JSON_PATTERNS: JsonPatternConfig = {
  taskLabelTemplate: '"label"\\s*:\\s*"',
};
