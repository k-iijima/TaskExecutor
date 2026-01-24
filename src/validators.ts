import * as vscode from "vscode";
import type { TaskScopeResult, ErrorWithCode } from "./types.js";
import { TASK_TREE_ITEM_BRAND } from "./types.js";
import type { TaskTreeItem } from "./taskTreeProvider.js";

/**
 * Type guard for WorkspaceFolder
 * Checks for required properties without using 'as' assertion
 */
function isWorkspaceFolder(
  scope: vscode.TaskScope | vscode.WorkspaceFolder | undefined,
): scope is vscode.WorkspaceFolder {
  if (scope === undefined || typeof scope !== "object") {
    return false;
  }
  return (
    "uri" in scope &&
    "name" in scope &&
    "index" in scope &&
    scope.uri instanceof vscode.Uri
  );
}

/**
 * Validates and extracts WorkspaceFolder from task scope
 * @param scope - The task scope to validate
 * @returns TaskScopeResult with either valid workspace folder or error reason
 */
export function validateTaskScope(
  scope: vscode.TaskScope | vscode.WorkspaceFolder | undefined,
): TaskScopeResult {
  // TaskScope.Global = 1, TaskScope.Workspace = 2
  if (
    scope === vscode.TaskScope.Global ||
    scope === vscode.TaskScope.Workspace ||
    scope === undefined
  ) {
    return {
      isValid: false,
      reason: vscode.l10n.t("message.cannotLocateTaskDefinition"),
    };
  }

  // Use type guard instead of 'as' assertion
  if (isWorkspaceFolder(scope)) {
    return {
      isValid: true,
      workspaceFolder: scope,
    };
  }

  return {
    isValid: false,
    reason: vscode.l10n.t("message.cannotLocateTaskDefinitionGeneric"),
  };
}

/**
 * Type guard for checking if an error has a code property
 * Note: This checks for FileSystemError-like structure, not the actual class
 * @param error - The error to check
 * @returns True if the error has a string code property
 */
export function hasErrorCode(error: unknown): error is ErrorWithCode {
  return (
    error !== null &&
    typeof error === "object" &&
    "code" in error &&
    typeof (error as Record<string, unknown>)["code"] === "string"
  );
}

/**
 * Type guard for TaskTreeItem - uses brand symbol for type identification
 *
 * Design note: We use Symbol.for() in TASK_TREE_ITEM_BRAND which creates a global
 * symbol registry entry. This ensures the same symbol is used across module boundaries,
 * making the brand check reliable even if the code is bundled separately.
 *
 * @param obj - The object to check
 * @returns True if the object is a TaskTreeItem
 */
export function isTaskTreeItem(obj: unknown): obj is TaskTreeItem {
  if (obj === null || typeof obj !== "object") {
    return false;
  }
  return (
    Object.prototype.hasOwnProperty.call(obj, TASK_TREE_ITEM_BRAND) &&
    Reflect.get(obj, TASK_TREE_ITEM_BRAND) === true
  );
}

/**
 * Type guard for vscode.Task
 *
 * Uses structural check (duck typing) for reliability across different
 * VS Code versions and bundling scenarios. Checks for essential Task properties.
 *
 * @param obj - The object to check
 * @returns True if the object has Task-like structure
 */
export function isVscodeTask(obj: unknown): obj is vscode.Task {
  if (obj === null || typeof obj !== "object") {
    return false;
  }
  const record = obj as Record<string, unknown>;
  return (
    "name" in record &&
    typeof record["name"] === "string" &&
    "source" in record &&
    typeof record["source"] === "string" &&
    "definition" in record &&
    typeof record["definition"] === "object" &&
    record["definition"] !== null
  );
}

/**
 * Helper function to get task from argument (type-safe)
 * @param taskOrItem - The task or tree item argument
 * @returns Task if valid, undefined otherwise
 */
export function getTaskFromArg(taskOrItem: unknown): vscode.Task | undefined {
  if (isTaskTreeItem(taskOrItem) && taskOrItem.task) {
    return taskOrItem.task;
  }
  if (isVscodeTask(taskOrItem)) {
    return taskOrItem;
  }
  return undefined;
}

/**
 * Logger function type for dependency injection
 */
export type LogFunction = (message: string, level?: "warn" | "error") => void;

/**
 * Get task from argument with optional warning logging
 * Centralized helper to avoid code duplication across command handlers
 * @param taskOrItem - The task or tree item argument
 * @param options - Options for warning behavior
 * @param options.showWarningOnInvalid - Whether to log warning on invalid input
 * @param options.log - Optional log function for dependency injection
 * @returns Task if valid, undefined otherwise
 */
export function getTaskFromArgWithWarning(
  taskOrItem: unknown,
  options: {
    showWarningOnInvalid?: boolean;
    log?: LogFunction;
  } = {},
): vscode.Task | undefined {
  const { showWarningOnInvalid = false, log } = options;
  const task = getTaskFromArg(taskOrItem);
  if (task === undefined && showWarningOnInvalid && taskOrItem !== undefined) {
    log?.(vscode.l10n.t("log.invalidTaskArgument", typeof taskOrItem), "warn");
  }
  return task;
}
