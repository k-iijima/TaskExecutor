import * as vscode from "vscode";
import { COMMANDS } from "../constants.js";
import type { ITaskTreeProvider, IDebouncedRefresh } from "../types.js";
import { log, showInfo } from "../services/index.js";

/**
 * Create the refresh command handler
 */
export function createRefreshCommand(
  taskTreeProvider: ITaskTreeProvider,
): vscode.Disposable {
  return vscode.commands.registerCommand(COMMANDS.REFRESH, () => {
    taskTreeProvider.refresh();
    log(vscode.l10n.t("log.taskListManuallyRefreshed"));
    showInfo(vscode.l10n.t("message.taskListRefreshed"));
  });
}

/**
 * Create the toggle group view command handler
 */
export function createToggleGroupCommand(
  taskTreeProvider: ITaskTreeProvider,
): vscode.Disposable {
  return vscode.commands.registerCommand(COMMANDS.TOGGLE_GROUP, () => {
    taskTreeProvider.toggleGroupedView();
    const isGrouped = taskTreeProvider.isGroupedView();
    const message = isGrouped
      ? vscode.l10n.t("message.viewModeGrouped")
      : vscode.l10n.t("message.viewModeFlat");
    const modeLabel = isGrouped
      ? vscode.l10n.t("viewMode.grouped")
      : vscode.l10n.t("viewMode.flat");
    log(vscode.l10n.t("log.viewModeChanged", modeLabel));
    showInfo(message);
  });
}

/**
 * Create debounced refresh handler for auto-refresh functionality
 * Includes error handling to prevent unhandled promise rejections
 */
export function createDebouncedRefresh(
  taskTreeProvider: ITaskTreeProvider,
  debounceMs: number,
): IDebouncedRefresh {
  let refreshTimeout: ReturnType<typeof setTimeout> | undefined;

  const debouncedRefresh = (): void => {
    if (refreshTimeout) {
      clearTimeout(refreshTimeout);
    }
    refreshTimeout = setTimeout(() => {
      try {
        taskTreeProvider.refresh();
        log(vscode.l10n.t("log.taskListAutoRefreshed"));
      } catch (error) {
        // Log error but don't show notification to avoid spamming user
        log(
          `${vscode.l10n.t("log.autoRefreshFailed")}: ${error instanceof Error ? error.message : String(error)}`,
          "error",
        );
      }
    }, debounceMs);
  };

  const cancel = (): void => {
    if (refreshTimeout) {
      clearTimeout(refreshTimeout);
      refreshTimeout = undefined;
    }
  };

  return { debouncedRefresh, cancel };
}
