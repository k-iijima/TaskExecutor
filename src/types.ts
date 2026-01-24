import type * as vscode from "vscode";

/**
 * Brand symbol for TaskTreeItem type guard
 * This symbol ensures accurate type identification across extension contexts
 */
export const TASK_TREE_ITEM_BRAND = Symbol.for("taskexecutor.TaskTreeItem");

/**
 * Generic disposable interface for services
 */
export interface IDisposable {
  dispose(): void;
}

/**
 * Notification level options
 */
export type NotificationLevel = "all" | "errors" | "none";

/**
 * Interface for task data access - single responsibility for task fetching
 */
export interface ITaskDataProvider {
  /**
   * Refresh the task cache
   */
  refresh(): void;

  /**
   * Get cached tasks or fetch if not cached
   * @returns Promise resolving to array of tasks
   */
  getTasks(): Promise<vscode.Task[]>;
}

/**
 * Interface for view mode control - single responsibility for view state
 */
export interface IViewModeController {
  /**
   * Toggle between grouped and flat view
   */
  toggleGroupedView(): void;

  /**
   * Check if currently in grouped view mode
   * @returns True if in grouped view mode
   */
  isGroupedView(): boolean;
}

/**
 * Interface for TaskTreeProvider - combines data access and view control
 * This is the full interface used by components that need both capabilities
 */
export interface ITaskTreeProvider
  extends ITaskDataProvider, IViewModeController {}

/**
 * Interface for debounced refresh result
 */
export interface IDebouncedRefresh {
  debouncedRefresh: () => void;
  cancel: () => void;
}

/**
 * Interface for task fetcher - enables testing with mock tasks
 */
export interface ITaskFetcher {
  fetchTasks(): Thenable<vscode.Task[]>;
}

/**
 * Type guard result for workspace folder scope
 */
export interface WorkspaceFolderScopeResult {
  isValid: true;
  workspaceFolder: vscode.WorkspaceFolder;
}

export interface InvalidScopeResult {
  isValid: false;
  reason: string;
}

export type TaskScopeResult = WorkspaceFolderScopeResult | InvalidScopeResult;

/**
 * Error type with code property (compatible with FileSystemError)
 * Uses intersection with Partial<Error> to ensure compatibility with error handling patterns
 */
export interface ErrorWithCode extends Partial<Error> {
  code: string;
}

/**
 * Log levels supported by the logging service
 * Unified type for all logging operations
 */
export type LogLevel = "info" | "warn" | "error" | "debug";
